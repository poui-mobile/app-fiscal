import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  PoNotificationService,
  PoPageAction,
  PoPageModule,
  PoTableAction,
  PoTableColumn,
  PoTableModule,
  PoTagModule,
  PoTagType,
  PoWidgetModule,
} from '@po-ui/ng-components';

import {
  ApiConfigResponse,
  FiscalApiService,
  FiscalDocument,
} from '../../services/fiscal-api.service';

interface NotaRow {
  id: string;
  numeroFormatado: string;
  issueDate: string;
  customerName: string;
  customerTaxId: string;
  environment: string;
  totalReais: number;
  status: string;
  chaveAcesso: string;
}

@Component({
  selector: 'app-notas',
  standalone: true,
  imports: [CommonModule, PoPageModule, PoTableModule, PoWidgetModule, PoTagModule],
  template: `
    <po-page-list
      p-title="Notas Fiscais (NFS-e Nacional)"
      p-subtitle="Crie rascunhos, emita e gerencie cancelamentos"
      [p-actions]="pageActions"
      [p-filter]="filterSettings"
    >
      <div class="po-row po-mb-3">
        <div class="po-md-3 po-sm-6 po-mb-2">
          <po-widget p-title="Emitidas">
            <div class="po-font-title po-text-center">{{ emittedCount() }}</div>
            <div class="po-text-center po-font-text-small">
              {{ formatCurrency(emittedTotalCents()) }}
            </div>
          </po-widget>
        </div>

        <div class="po-md-3 po-sm-6 po-mb-2">
          <po-widget p-title="Rascunhos">
            <div class="po-font-title po-text-center">{{ draftCount() }}</div>
            <div class="po-text-center po-font-text-small">Aguardando emissão</div>
          </po-widget>
        </div>

        <div class="po-md-3 po-sm-6 po-mb-2">
          <po-widget p-title="Canceladas">
            <div class="po-font-title po-text-center">{{ cancelledCount() }}</div>
            <div class="po-text-center po-font-text-small">Eventos registrados</div>
          </po-widget>
        </div>

        <div class="po-md-3 po-sm-6 po-mb-2">
          <po-widget p-title="Ambiente API">
            <div class="po-text-center po-mt-1">
              <po-tag
                [p-value]="config()?.ambienteAtivo?.label ?? 'Homologação'"
                [p-type]="config()?.ambienteAtivo?.isProduction ? tagDanger : tagInfo"
              />
            </div>
            <div class="po-text-center po-font-text-small po-mt-1">
              Banco: {{ config()?.storageMode === 'supabase' ? 'Supabase' : 'Local (fallback)' }}
            </div>
          </po-widget>
        </div>
      </div>

      <po-table
        [p-columns]="columns"
        [p-items]="rows()"
        [p-actions]="tableActions"
        [p-loading]="loading()"
        [p-striped]="true"
      />
    </po-page-list>
  `,
})
export class NotasComponent implements OnInit {
  private readonly api = inject(FiscalApiService);
  private readonly router = inject(Router);
  private readonly notification = inject(PoNotificationService);

  readonly tagInfo = PoTagType.Info;
  readonly tagDanger = PoTagType.Danger;

  readonly loading = signal(false);
  readonly config = signal<ApiConfigResponse | null>(null);
  readonly rows = signal<NotaRow[]>([]);
  readonly emittedCount = signal(0);
  readonly draftCount = signal(0);
  readonly cancelledCount = signal(0);
  readonly emittedTotalCents = signal(0);

  private currentSearch = '';

  readonly pageActions: PoPageAction[] = [
    {
      label: 'Nova nota',
      icon: 'an an-plus',
      action: () => this.router.navigate(['/nova']),
    },
    {
      label: 'Configurar ambiente',
      icon: 'an an-gear',
      action: () => this.router.navigate(['/configuracao']),
    },
    {
      label: 'Atualizar',
      icon: 'an an-arrows-clockwise',
      action: () => this.loadData(),
    },
  ];

  readonly filterSettings = {
    action: (search: string) => {
      this.currentSearch = search;
      this.loadData();
    },
    placeholder: 'Buscar por cliente, CPF/CNPJ, número ou chave',
  };

  readonly columns: PoTableColumn[] = [
    { property: 'numeroFormatado', label: 'Nº', width: '90px' },
    { property: 'issueDate', label: 'Emissão', type: 'date', width: '115px' },
    { property: 'customerName', label: 'Tomador' },
    { property: 'customerTaxId', label: 'CPF/CNPJ', width: '150px' },
    { property: 'environment', label: 'Ambiente', width: '120px' },
    {
      property: 'totalReais',
      label: 'Total',
      type: 'currency',
      format: 'BRL',
      width: '130px',
    },
    {
      property: 'status',
      label: 'Status',
      type: 'label',
      width: '120px',
      labels: [
        { value: 'rascunho', color: 'color-08', label: 'Rascunho' },
        { value: 'emitida', color: 'color-11', label: 'Emitida' },
        { value: 'cancelada', color: 'color-07', label: 'Cancelada' },
      ],
    },
  ];

  readonly tableActions: PoTableAction[] = [
    {
      label: 'Emitir NFS-e',
      icon: 'an an-paper-plane-tilt',
      disabled: (row: NotaRow) => row.status !== 'rascunho',
      action: (row: NotaRow) => this.emitir(row),
    },
    {
      label: 'Cancelar NFS-e',
      icon: 'an an-x-circle',
      disabled: (row: NotaRow) => row.status !== 'emitida',
      action: (row: NotaRow) => this.cancelar(row),
    },
    {
      label: 'Excluir rascunho',
      icon: 'an an-trash',
      type: 'danger',
      disabled: (row: NotaRow) => row.status !== 'rascunho',
      action: (row: NotaRow) => this.excluir(row),
    },
  ];

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.api.getConfig().subscribe({
      next: (cfg) => this.config.set(cfg),
      error: () => undefined,
    });

    this.api.listNotas(undefined, this.currentSearch).subscribe({
      next: (res) => {
        const docs = res.items;
        this.emittedCount.set(docs.filter((d) => d.status === 'emitida').length);
        this.draftCount.set(docs.filter((d) => d.status === 'rascunho').length);
        this.cancelledCount.set(docs.filter((d) => d.status === 'cancelada').length);
        this.emittedTotalCents.set(
          docs
            .filter((d) => d.status === 'emitida')
            .reduce((sum, d) => sum + d.totalCents, 0),
        );
        this.rows.set(docs.map((d) => this.toRow(d)));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Não foi possível carregar as notas fiscais.');
      },
    });
  }

  private toRow(doc: FiscalDocument): NotaRow {
    return {
      id: doc.id,
      numeroFormatado: String(doc.number).padStart(6, '0'),
      issueDate: doc.issueDate,
      customerName: doc.customerName,
      customerTaxId: doc.customerTaxId,
      environment: doc.environment === 'producao' ? 'Produção' : 'Homologação',
      totalReais: doc.totalCents / 100,
      status: doc.status,
      chaveAcesso: doc.chaveAcesso ?? '-',
    };
  }

  private emitir(row: NotaRow): void {
    this.api.emitirNota(row.id).subscribe({
      next: (res) => {
        const modo = res.item.modoSimulado ? ' (modo simulado)' : '';
        this.notification.success(`Nota ${row.numeroFormatado} emitida${modo}.`);
        this.loadData();
      },
      error: (err) => {
        this.notification.error(err?.error?.error ?? 'Erro ao emitir nota.');
      },
    });
  }

  private cancelar(row: NotaRow): void {
    this.api.cancelarNota(row.id, 'Cancelamento solicitado pelo usuário.').subscribe({
      next: () => {
        this.notification.warning(`Nota ${row.numeroFormatado} cancelada.`);
        this.loadData();
      },
      error: (err) => {
        this.notification.error(err?.error?.error ?? 'Erro ao cancelar nota.');
      },
    });
  }

  private excluir(row: NotaRow): void {
    this.api.excluirNota(row.id).subscribe({
      next: () => {
        this.notification.information(`Rascunho ${row.numeroFormatado} excluído.`);
        this.loadData();
      },
      error: (err) => {
        this.notification.error(err?.error?.error ?? 'Erro ao excluir rascunho.');
      },
    });
  }

  formatCurrency(cents: number): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(cents / 100);
  }
}
