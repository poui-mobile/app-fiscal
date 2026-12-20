import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  PoButtonModule,
  PoContainerModule,
  PoDividerModule,
  PoFieldModule,
  PoNotificationService,
  PoPageModule,
  PoRadioGroupOption,
  PoTagModule,
  PoTagType,
} from '@po-ui/ng-components';

import {
  ApiConfigResponse,
  FiscalApiService,
  NfseEnvironmentName,
} from '../../services/fiscal-api.service';

@Component({
  selector: 'app-configuracao',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PoPageModule,
    PoContainerModule,
    PoDividerModule,
    PoFieldModule,
    PoButtonModule,
    PoTagModule,
  ],
  template: `
    <po-page-default
      p-title="Configuração NFS-e Nacional"
      p-subtitle="Alterne entre Homologação (Produção Restrita) e Produção"
    >
      <po-container class="po-mb-3">
        <po-divider p-label="Ambiente da API" />

        <div class="po-row po-mb-3">
          <div class="po-md-6">
            <po-radio-group
              name="ambiente"
              p-label="Selecione o ambiente"
              [p-options]="environmentOptions"
              [(ngModel)]="selectedEnvironment"
            />
          </div>

          <div class="po-md-6">
            <p class="po-font-text-bold">Status atual</p>
            <po-tag
              [p-value]="config()?.ambienteAtivo?.label ?? 'Homologação'"
              [p-type]="config()?.ambienteAtivo?.isProduction ? tagDanger : tagInfo"
            />
            <p class="po-font-text-small po-mt-2">
              <strong>Sefin Nacional:</strong> {{ config()?.ambienteAtivo?.sefinBaseUrl }}
            </p>
            <p class="po-font-text-small">
              <strong>ADN Contribuintes:</strong> {{ config()?.ambienteAtivo?.adnBaseUrl }}
            </p>
            <p class="po-font-text-small">
              <strong>Certificado e-CNPJ (mTLS):</strong>
              {{ config()?.certificadoConfigurado ? 'Configurado' : 'Não configurado (modo simulado)' }}
            </p>
          </div>
        </div>

        @if (selectedEnvironment === 'producao') {
          <div class="po-row po-mb-3">
            <div class="po-md-12">
              <po-checkbox
                name="confirmarProducao"
                p-label="Confirmo que desejo usar o ambiente de PRODUÇÃO (emissões reais)"
                [(ngModel)]="confirmarProducao"
              />
            </div>
          </div>
        }

        <po-button
          p-label="Aplicar ambiente"
          p-kind="primary"
          [p-loading]="saving()"
          (p-click)="salvarAmbiente()"
        />
      </po-container>

      <po-container>
        <po-divider p-label="Testar Consulta de Parâmetros Municipais" />
        <div class="po-row">
          <po-input
            class="po-md-4"
            name="codigoMunicipio"
            p-label="Código IBGE do Município"
            [(ngModel)]="codigoMunicipio"
          />
          <div class="po-md-4 po-mt-4">
            <po-button
              p-label="Consultar convênio"
              [p-loading]="testing()"
              (p-click)="testarMunicipio()"
            />
          </div>
        </div>

        @if (paramResult()) {
          <pre class="po-mt-3 po-p-2" style="background: #f5f5f5; border-radius: 6px; overflow: auto;">{{ paramResult() | json }}</pre>
        }
      </po-container>
    </po-page-default>
  `,
})
export class ConfiguracaoComponent implements OnInit {
  private readonly api = inject(FiscalApiService);
  private readonly notification = inject(PoNotificationService);

  readonly tagInfo = PoTagType.Info;
  readonly tagDanger = PoTagType.Danger;

  readonly config = signal<ApiConfigResponse | null>(null);
  readonly saving = signal(false);
  readonly testing = signal(false);
  readonly paramResult = signal<Record<string, unknown> | null>(null);

  selectedEnvironment: NfseEnvironmentName = 'homologacao';
  confirmarProducao = false;
  codigoMunicipio = '3550308';

  readonly environmentOptions: PoRadioGroupOption[] = [
    { label: 'Homologação (Produção Restrita)', value: 'homologacao' },
    { label: 'Produção', value: 'producao' },
  ];

  ngOnInit(): void {
    this.api.getConfig().subscribe({
      next: (cfg) => {
        this.config.set(cfg);
        this.selectedEnvironment = cfg.ambienteAtivo.name;
      },
    });
  }

  salvarAmbiente(): void {
    this.saving.set(true);
    this.api.setEnvironment(this.selectedEnvironment, this.confirmarProducao).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.notification.success(`Ambiente alterado para ${res.ambienteAtivo.label}.`);
        this.api.getConfig().subscribe((cfg) => this.config.set(cfg));
      },
      error: (err) => {
        this.saving.set(false);
        this.notification.error(err?.error?.error ?? 'Erro ao alterar ambiente.');
      },
    });
  }

  testarMunicipio(): void {
    this.testing.set(true);
    this.api.consultarParametrosMunicipais(this.codigoMunicipio).subscribe({
      next: (res) => {
        this.testing.set(false);
        this.paramResult.set(res);
      },
      error: (err) => {
        this.testing.set(false);
        this.notification.error(err?.error?.error ?? 'Erro ao consultar município.');
      },
    });
  }
}
