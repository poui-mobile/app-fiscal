import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  PoButtonModule,
  PoContainerModule,
  PoDividerModule,
  PoFieldModule,
  PoLookupColumn,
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
import { MunicipioLookupService } from '../../services/municipio-lookup.service';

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
      p-subtitle="Configure o ambiente (Homologação/Produção) e o certificado digital e-CNPJ A1"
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

      <po-container class="po-mb-3">
        <po-divider p-label="Certificado Digital (e-CNPJ A1 — .pfx / .p12)" />

        <div class="po-row po-mb-3">
          <div class="po-md-12">
            <po-tag
              [p-value]="config()?.certificadoConfigurado ? 'Certificado configurado' : 'Certificado não configurado'"
              [p-type]="config()?.certificadoConfigurado ? tagSuccess : tagWarning"
            />
            @if (config()?.certificado?.nomeArquivo) {
              <span class="po-ml-2 po-font-text-small">
                Arquivo: <strong>{{ config()?.certificado?.nomeArquivo }}</strong>
              </span>
            }
          </div>
        </div>

        <div class="po-row po-mb-3">
          <div class="po-md-6">
            <label class="po-field-title" for="certFileInput">Arquivo do Certificado (.pfx ou .p12)</label>
            <input
              id="certFileInput"
              type="file"
              accept=".pfx,.p12"
              class="po-mt-1"
              style="display: block; width: 100%;"
              (change)="onCertFileSelected($event)"
            />
            @if (certFileName) {
              <div class="po-font-text-small po-mt-1">Selecionado: {{ certFileName }}</div>
            }
          </div>

          <po-password
            class="po-md-6"
            name="certPassword"
            p-label="Senha do Certificado"
            p-placeholder="Informe a senha do arquivo .pfx/.p12"
            [(ngModel)]="certPassword"
          />
        </div>

        <div class="po-row">
          <div class="po-md-12">
            <po-button
              p-label="Salvar certificado"
              p-kind="primary"
              [p-loading]="savingCert()"
              (p-click)="salvarCertificado()"
            />
            @if (config()?.certificado?.origem === 'banco') {
              <po-button
                class="po-ml-2"
                p-label="Remover certificado"
                p-kind="tertiary"
                [p-danger]="true"
                [p-loading]="removingCert()"
                (p-click)="removerCertificado()"
              />
            }
          </div>
        </div>
      </po-container>

      <po-container>
        <po-divider p-label="Município Padrão e Consulta de Parâmetros Municipais" />
        <div class="po-row">
          <po-lookup
            class="po-md-6"
            name="codigoMunicipio"
            p-label="Município do prestador"
            p-placeholder="Pesquise por nome, UF ou código IBGE"
            p-field-label="label"
            p-field-value="codigo"
            [p-columns]="municipioColumns"
            [p-filter-service]="municipioLookupService"
            [p-required]="true"
            [p-literals]="{
              modalTitle: 'Selecionar município do prestador',
              modalPlaceholder: 'Buscar por nome, UF ou código IBGE'
            }"
            [(ngModel)]="codigoMunicipio"
          />
          <div class="po-md-6 po-mt-4">
            <po-button
              p-label="Salvar município padrão"
              p-kind="primary"
              [p-loading]="savingMunicipio()"
              (p-click)="salvarMunicipio()"
            />
            <po-button
              class="po-ml-2"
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
  readonly municipioLookupService = inject(MunicipioLookupService);

  readonly municipioColumns: PoLookupColumn[] = [
    { property: 'codigo', label: 'IBGE', width: '110px' },
    { property: 'nome', label: 'Município' },
    { property: 'uf', label: 'UF', width: '70px' },
  ];

  readonly tagInfo = PoTagType.Info;
  readonly tagDanger = PoTagType.Danger;
  readonly tagSuccess = PoTagType.Success;
  readonly tagWarning = PoTagType.Warning;

  readonly config = signal<ApiConfigResponse | null>(null);
  readonly saving = signal(false);
  readonly savingCert = signal(false);
  readonly removingCert = signal(false);
  readonly savingMunicipio = signal(false);
  readonly testing = signal(false);
  readonly paramResult = signal<Record<string, unknown> | null>(null);

  selectedEnvironment: NfseEnvironmentName = 'homologacao';
  confirmarProducao = false;
  codigoMunicipio = '3547809';

  certFileName = '';
  certPfxBase64 = '';
  certPassword = '';

  readonly environmentOptions: PoRadioGroupOption[] = [
    { label: 'Homologação (Produção Restrita)', value: 'homologacao' },
    { label: 'Produção', value: 'producao' },
  ];

  ngOnInit(): void {
    this.loadConfig();
  }

  private loadConfig(): void {
    this.api.getConfig().subscribe({
      next: (cfg) => {
        this.config.set(cfg);
        this.selectedEnvironment = cfg.ambienteAtivo.name;
        this.confirmarProducao = cfg.ambienteAtivo.isProduction;
        if (cfg.municipioPadrao) {
          this.codigoMunicipio = cfg.municipioPadrao;
        }
      },
    });
  }

  salvarMunicipio(): void {
    this.savingMunicipio.set(true);
    this.api.setMunicipioPadrao(this.codigoMunicipio).subscribe({
      next: (res) => {
        this.savingMunicipio.set(false);
        this.codigoMunicipio = res.municipioPadrao;
        this.notification.success(`Município padrão salvo: ${res.municipioPadrao}.`);
        this.loadConfig();
      },
      error: (err) => {
        this.savingMunicipio.set(false);
        this.notification.error(err?.error?.error ?? 'Erro ao salvar município.');
      },
    });
  }

  onCertFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      this.certFileName = '';
      this.certPfxBase64 = '';
      return;
    }

    this.certFileName = file.name;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      this.certPfxBase64 = base64;
    };
    reader.readAsDataURL(file);
  }

  salvarCertificado(): void {
    if (!this.certPfxBase64) {
      this.notification.warning('Selecione um arquivo .pfx ou .p12 antes de salvar.');
      return;
    }
    if (!this.certPassword) {
      this.notification.warning('Informe a senha do certificado digital.');
      return;
    }

    this.savingCert.set(true);
    this.api
      .salvarCertificado({
        pfxBase64: this.certPfxBase64,
        senha: this.certPassword,
        nomeArquivo: this.certFileName,
      })
      .subscribe({
        next: () => {
          this.savingCert.set(false);
          this.certPassword = '';
          this.certPfxBase64 = '';
          this.notification.success('Certificado digital salvo com sucesso.');
          this.loadConfig();
        },
        error: (err) => {
          this.savingCert.set(false);
          this.notification.error(err?.error?.error ?? 'Erro ao salvar certificado.');
        },
      });
  }

  removerCertificado(): void {
    this.removingCert.set(true);
    this.api.removerCertificado().subscribe({
      next: () => {
        this.removingCert.set(false);
        this.notification.information('Certificado digital removido.');
        this.loadConfig();
      },
      error: (err) => {
        this.removingCert.set(false);
        this.notification.error(err?.error?.error ?? 'Erro ao remover certificado.');
      },
    });
  }

  salvarAmbiente(): void {
    this.saving.set(true);
    this.api.setEnvironment(this.selectedEnvironment, this.confirmarProducao).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.notification.success(`Ambiente alterado para ${res.ambienteAtivo.label}.`);
        this.loadConfig();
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
