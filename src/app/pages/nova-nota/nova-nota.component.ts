import { CommonModule } from '@angular/common';
import { Component, inject, Injectable, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  PoButtonModule,
  PoContainerModule,
  PoDividerModule,
  PoFieldModule,
  PoLookupColumn,
  PoLookupFilter,
  PoLookupFilteredItemsParams,
  PoLookupResponseApi,
  PoNotificationService,
  PoPageModule,
  PoTagModule,
  PoTagType,
} from '@po-ui/ng-components';
import { map, Observable } from 'rxjs';

import { FIELD_LIMITS } from '../../field-limits';
import {
  ApiConfigResponse,
  Cliente,
  CodigoTributacaoNacional,
  FiscalApiService,
} from '../../services/fiscal-api.service';
import { MunicipioLookupService } from '../../services/municipio-lookup.service';

interface ItemDraft {
  description: string;
  quantity: number;
  unitPrice: number;
}

interface ClienteLookupItem extends Cliente {
  cnpjFormatted: string;
}

interface CodigoLookupItem extends CodigoTributacaoNacional {
  codigoFormatado: string;
  label: string;
}

function formatCodigoTributacao(codigo: string): string {
  const digits = codigo.replace(/\D/g, '').padStart(6, '0').slice(-6);
  return `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4, 6)}`;
}

function formatCnpj(cnpj: string): string {
  const digits = cnpj.replace(/\D/g, '');
  if (digits.length === 11) {
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  if (digits.length === 14) {
    return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }
  return cnpj;
}

@Injectable({ providedIn: 'root' })
export class CodigoTributacaoLookupService implements PoLookupFilter {
  private readonly api = inject(FiscalApiService);

  getFilteredItems(params: PoLookupFilteredItemsParams): Observable<PoLookupResponseApi> {
    return this.api.listCodigosTributacao(params.filter).pipe(
      map((res) => ({
        items: res.items.map((item) => this.toLookupItem(item)),
        hasNext: false,
      })),
    );
  }

  getObjectByValue(value: string): Observable<CodigoLookupItem> {
    const digits = String(value ?? '').replace(/\D/g, '').padStart(6, '0').slice(-6);
    return this.api.getCodigoTributacao(digits).pipe(map((res) => this.toLookupItem(res.item)));
  }

  private toLookupItem(item: CodigoTributacaoNacional): CodigoLookupItem {
    const codigoFormatado = formatCodigoTributacao(item.codigo);
    return {
      ...item,
      codigoFormatado,
      label: `${item.codigo} — ${item.descricao}`,
    };
  }
}

@Injectable({ providedIn: 'root' })
export class ClienteLookupService implements PoLookupFilter {
  private readonly api = inject(FiscalApiService);

  getFilteredItems(params: PoLookupFilteredItemsParams): Observable<PoLookupResponseApi> {
    return this.api.listClientes(params.filter).pipe(
      map((res) => ({
        items: res.items.map((c) => ({
          ...c,
          cnpjFormatted: formatCnpj(c.cnpj),
        })),
        hasNext: false,
      })),
    );
  }

  getObjectByValue(value: string): Observable<ClienteLookupItem> {
    const digits = String(value ?? '').replace(/\D/g, '');
    return this.api.getCliente(digits).pipe(
      map((res) => ({
        ...res.item,
        cnpjFormatted: formatCnpj(res.item.cnpj),
      })),
    );
  }
}

@Component({
  selector: 'app-nova-nota',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PoPageModule,
    PoFieldModule,
    PoButtonModule,
    PoContainerModule,
    PoDividerModule,
    PoTagModule,
  ],
  template: `
    <po-page-default
      p-title="Nova Nota Fiscal"
      p-subtitle="Selecione o cliente cadastrado e preencha os serviços. A nota será salva como rascunho."
    >
      <po-container class="po-mb-3">
        <div class="po-row po-mb-2">
          <div class="po-md-12">
            <span class="po-font-text-bold po-mr-2">Ambiente de transmissão atual:</span>
            <po-tag
              [p-value]="config()?.ambienteAtivo?.label ?? 'Carregando...'"
              [p-type]="config()?.ambienteAtivo?.isProduction ? tagDanger : tagInfo"
            />
          </div>
        </div>
        <po-divider p-label="Dados do Tomador" />
        <div class="po-row">
          <po-lookup
            class="po-md-6"
            name="cliente"
            p-label="Cliente"
            p-placeholder="Pesquise por nome ou CNPJ"
            p-field-label="nome"
            p-field-value="cnpj"
            [p-columns]="clienteColumns"
            [p-filter-service]="clienteLookupService"
            [p-required]="true"
            [p-literals]="{
              modalTitle: 'Selecionar Cliente',
              modalPlaceholder: 'Buscar por nome ou CNPJ'
            }"
            [(ngModel)]="selectedClienteCnpj"
            (p-selected)="onClienteSelected($event)"
            (p-change)="onClienteChange($event)"
          />
          <po-input
            class="po-md-3"
            name="customerTaxId"
            p-label="CPF / CNPJ"
            p-placeholder="Selecione um cliente"
            [p-readonly]="true"
            [p-maxlength]="limits.cpfCnpjFormatado"
            [(ngModel)]="customerTaxIdFormatted"
          />
          <po-datepicker
            class="po-md-3"
            name="issueDate"
            p-label="Data de Emissão"
            [p-required]="true"
            [(ngModel)]="issueDate"
          />
        </div>
        <div class="po-row">
          <po-input
            class="po-md-2"
            name="customerPostalCode"
            p-label="CEP do tomador"
            p-placeholder="00000-000"
            [p-required]="true"
            [p-maxlength]="limits.cep"
            [(ngModel)]="customerPostalCode"
          />
          <po-input
            class="po-md-5"
            name="customerStreet"
            p-label="Logradouro"
            p-placeholder="Avenida ou rua"
            [p-required]="true"
            [p-maxlength]="limits.logradouro"
            [(ngModel)]="customerStreet"
          />
          <po-input
            class="po-md-2"
            name="customerNumber"
            p-label="Número"
            [p-required]="true"
            [p-maxlength]="limits.numero"
            [(ngModel)]="customerNumber"
          />
          <po-input
            class="po-md-3"
            name="customerDistrict"
            p-label="Bairro"
            [p-required]="true"
            [p-maxlength]="limits.bairro"
            [(ngModel)]="customerDistrict"
          />
        </div>
        <div class="po-row">
          <po-lookup
            class="po-md-6"
            name="customerMunicipalityCode"
            p-label="Município do tomador"
            p-placeholder="Pesquise por nome, UF ou código IBGE"
            p-field-label="label"
            p-field-value="codigo"
            [p-columns]="municipioColumns"
            [p-filter-service]="municipioLookupService"
            [p-required]="true"
            [p-literals]="{
              modalTitle: 'Selecionar município do tomador',
              modalPlaceholder: 'Buscar por nome, UF ou código IBGE'
            }"
            [(ngModel)]="customerMunicipalityCode"
          />
        </div>

        <div class="po-row">
          <po-input
            class="po-md-2"
            name="serie"
            p-label="Série DPS"
            p-placeholder="1"
            [p-maxlength]="limits.serie"
            [(ngModel)]="serie"
          />
          <po-number
            class="po-md-2"
            name="dpsNumber"
            p-label="Número DPS"
            p-placeholder="Automático"
            [(ngModel)]="dpsNumber"
          />
          <po-lookup
            class="po-md-6"
            name="municipalityCode"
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
            [(ngModel)]="municipalityCode"
          />
          <po-number
            class="po-md-2"
            name="taxRatePercent"
            p-label="Alíquota ISS (%)"
            [(ngModel)]="taxRatePercent"
          />
        </div>
        <div class="po-row">
          <po-lookup
            class="po-md-12"
            name="serviceCode"
            p-label="Código Tributação Nacional"
            p-placeholder="Pesquise por código ou descrição do serviço"
            p-field-label="label"
            p-field-value="codigo"
            [p-columns]="codigoColumns"
            [p-filter-service]="codigoLookupService"
            [p-required]="true"
            [p-literals]="{
              modalTitle: 'Selecionar código de tributação nacional',
              modalPlaceholder: 'Buscar por código ou descrição do serviço',
              modalPrimaryActionLabel: 'Selecionar',
              modalSecondaryActionLabel: 'Cancelar'
            }"
            [(ngModel)]="serviceCode"
            (p-selected)="onCodigoSelected($event)"
            (p-change)="onCodigoChange($event)"
          />
        </div>
        @if (serviceCodeDescription) {
          <div class="po-row">
            <div class="po-md-12">
              <p class="po-font-text-small">
                Código nacional: <strong>{{ serviceCode }}</strong> — {{ serviceCodeDescription }}
              </p>
            </div>
          </div>
        }
        <div class="po-row">
          <po-textarea
            class="po-md-12"
            name="serviceDescription"
            p-label="Descrição do serviço (xDescServ)"
            p-placeholder="Descrição que será enviada na DPS"
            [p-rows]="3"
            [p-required]="true"
            [p-maxlength]="limits.descricaoServico"
            [(ngModel)]="serviceDescription"
          />
        </div>
      </po-container>

      <po-container class="po-mb-3">
        <po-divider p-label="Itens de Serviço" />

        @for (item of items; track $index) {
          <div class="po-row po-mb-2">
            <po-input
              class="po-md-6"
              [name]="'desc-' + $index"
              p-label="Descrição do item"
              [p-maxlength]="limits.descricaoItem"
              [(ngModel)]="item.description"
            />
            <po-number
              class="po-md-2"
              [name]="'qty-' + $index"
              p-label="Qtd."
              [(ngModel)]="item.quantity"
            />
            <po-decimal
              class="po-md-2"
              [name]="'price-' + $index"
              p-label="Valor Unitário (R$)"
              [(ngModel)]="item.unitPrice"
            />
            <div class="po-md-2 po-mt-4">
              <po-button
                p-label="Remover"
                p-kind="tertiary"
                [p-disabled]="items.length === 1"
                (p-click)="removeItem($index)"
              />
            </div>
          </div>
        }

        <po-button p-label="Adicionar item" (p-click)="addItem()" />
      </po-container>

      <po-container>
        <div class="po-row po-p-2">
          <div class="po-md-4">
            <strong>Subtotal:</strong> {{ formatCurrency(subtotalCents) }}
          </div>
          <div class="po-md-4">
            <strong>Imposto ({{ taxRatePercent }}%):</strong> {{ formatCurrency(taxCents) }}
          </div>
          <div class="po-md-4">
            <strong>Total:</strong> {{ formatCurrency(subtotalCents + taxCents) }}
          </div>
        </div>

        <div class="po-row po-mt-3">
          <div class="po-md-12">
            <po-button
              p-label="Salvar rascunho"
              p-kind="primary"
              [p-loading]="saving()"
              (p-click)="salvar()"
            />
            <po-button
              class="po-ml-2"
              p-label="Cancelar"
              p-kind="tertiary"
              (p-click)="voltar()"
            />
          </div>
        </div>
      </po-container>
    </po-page-default>
  `,
})
export class NovaNotaComponent implements OnInit {
  private readonly api = inject(FiscalApiService);
  private readonly router = inject(Router);
  private readonly notification = inject(PoNotificationService);
  readonly clienteLookupService = inject(ClienteLookupService);
  readonly codigoLookupService = inject(CodigoTributacaoLookupService);
  readonly municipioLookupService = inject(MunicipioLookupService);
  readonly limits = FIELD_LIMITS;

  readonly tagInfo = PoTagType.Info;
  readonly tagDanger = PoTagType.Danger;

  readonly saving = signal(false);
  readonly config = signal<ApiConfigResponse | null>(null);

  ngOnInit(): void {
    this.api.getConfig().subscribe({
      next: (cfg) => {
        this.config.set(cfg);
        if (cfg.municipioPadrao) {
          this.municipalityCode = cfg.municipioPadrao;
        }
      },
      error: () => undefined,
    });
  }

  readonly clienteColumns: PoLookupColumn[] = [
    { property: 'cnpjFormatted', label: 'CNPJ' },
    { property: 'nome', label: 'Nome / Razão Social' },
  ];

  readonly codigoColumns: PoLookupColumn[] = [
    { property: 'codigo', label: 'Código', width: '110px' },
    { property: 'codigoFormatado', label: 'Item LC 116', width: '120px' },
    { property: 'descricao', label: 'Descrição' },
  ];

  readonly municipioColumns: PoLookupColumn[] = [
    { property: 'codigo', label: 'IBGE', width: '110px' },
    { property: 'nome', label: 'Município' },
    { property: 'uf', label: 'UF', width: '70px' },
  ];

  selectedClienteCnpj = '';
  customerName = '';
  customerTaxId = '';
  customerTaxIdFormatted = '';
  serie = '1';
  dpsNumber: number | null = null;
  municipalityCode = '3547809';
  serviceCode = '010101';
  serviceCodeDescription = 'Análise e desenvolvimento de sistemas.';
  serviceDescription = '';
  customerPostalCode = '';
  customerStreet = '';
  customerNumber = '';
  customerDistrict = '';
  customerMunicipalityCode = '';
  issueDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  taxRatePercent = 0;
  items: ItemDraft[] = [{ description: '', quantity: 1, unitPrice: 0 }];

  onClienteSelected(cliente: ClienteLookupItem | null): void {
    if (!cliente) {
      this.clearCliente();
      return;
    }
    this.customerName = cliente.nome;
    this.customerTaxId = cliente.cnpj;
    this.customerTaxIdFormatted = cliente.cnpjFormatted ?? formatCnpj(cliente.cnpj);
    this.customerPostalCode = this.formatCep(cliente.cep);
    this.customerStreet = cliente.logradouro ?? '';
    this.customerNumber = cliente.numero ?? '';
    this.customerDistrict = cliente.bairro ?? '';
    this.customerMunicipalityCode = cliente.municipio ?? '';
  }

  onClienteChange(cnpj: string): void {
    if (!cnpj) {
      this.clearCliente();
    }
  }

  private clearCliente(): void {
    this.customerName = '';
    this.customerTaxId = '';
    this.customerTaxIdFormatted = '';
    this.customerPostalCode = '';
    this.customerStreet = '';
    this.customerNumber = '';
    this.customerDistrict = '';
    this.customerMunicipalityCode = '';
  }

  private formatCep(cep: string | null | undefined): string {
    const digits = (cep ?? '').replace(/\D/g, '');
    if (digits.length === 8) {
      return digits.replace(/(\d{5})(\d{3})/, '$1-$2');
    }
    return cep ?? '';
  }

  onCodigoSelected(item: CodigoLookupItem | null): void {
    if (!item) {
      this.serviceCode = '';
      this.serviceCodeDescription = '';
      return;
    }
    this.serviceCode = item.codigo;
    this.serviceCodeDescription = item.descricao;
  }

  onCodigoChange(codigo: string): void {
    if (!codigo) {
      this.serviceCodeDescription = '';
    }
  }

  get subtotalCents(): number {
    return this.items.reduce(
      (sum, item) => sum + Math.round((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0) * 100),
      0,
    );
  }

  get taxCents(): number {
    return Math.round((this.subtotalCents * (Number(this.taxRatePercent) || 0)) / 100);
  }

  addItem(): void {
    this.items.push({ description: '', quantity: 1, unitPrice: 0 });
  }

  removeItem(index: number): void {
    if (this.items.length > 1) {
      this.items.splice(index, 1);
    }
  }

  salvar(): void {
    if (!this.customerTaxId || !this.customerName) {
      this.notification.warning('Selecione um cliente cadastrado antes de salvar.');
      return;
    }
    if (!this.serviceCode) {
      this.notification.warning('Selecione um código de tributação nacional da lista oficial.');
      return;
    }
    if (!this.serviceDescription.trim()) {
      this.notification.warning('Informe a descrição do serviço.');
      return;
    }

    this.saving.set(true);
    const normalizedDate = String(this.issueDate).slice(0, 10);

    const parsedNumber = Number(this.dpsNumber);
    this.api
      .createNota({
        ...(Number.isInteger(parsedNumber) && parsedNumber > 0 ? { number: parsedNumber } : {}),
        serie: this.serie?.trim() || '1',
        customerName: this.customerName,
        customerTaxId: this.customerTaxId,
        municipalityCode: this.municipalityCode,
        serviceCode: this.serviceCode,
        serviceDescription: this.serviceDescription,
        customerPostalCode: this.customerPostalCode,
        customerStreet: this.customerStreet,
        customerNumber: this.customerNumber,
        customerDistrict: this.customerDistrict,
        customerMunicipalityCode: this.customerMunicipalityCode,
        issueDate: normalizedDate,
        taxRatePercent: Number(this.taxRatePercent) || 0,
        items: this.items.map((item) => ({
          description: item.description.trim() || this.serviceDescription.trim(),
          quantity: Number(item.quantity) || 0,
          unitPrice: Number(item.unitPrice) || 0,
        })),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.notification.success('Rascunho criado com sucesso.');
          this.router.navigate(['/emitidas']);
        },
        error: (err) => {
          this.saving.set(false);
          this.notification.error(err?.error?.error ?? 'Erro ao salvar rascunho.');
        },
      });
  }

  voltar(): void {
    this.router.navigate(['/emitidas']);
  }

  formatCurrency(cents: number): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(cents / 100);
  }
}
