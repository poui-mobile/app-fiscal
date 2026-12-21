import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  PoButtonModule,
  PoDividerModule,
  PoFieldModule,
  PoInfoModule,
  PoModalAction,
  PoModalComponent,
  PoModalModule,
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
  ORDENACAO_OPTIONS,
  OrdenacaoNotas,
  toIsoDate,
} from '../../nota-list-filters';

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

interface ItemViewRow {
  description: string;
  quantity: number;
  unitPriceReais: number;
  totalReais: number;
}

function formatCpfCnpj(value: string): string {
  const digits = (value ?? '').replace(/\D/g, '');
  if (digits.length === 11) {
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  if (digits.length === 14) {
    return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }
  return value;
}

@Component({
  selector: 'app-notas',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PoPageModule,
    PoTableModule,
    PoWidgetModule,
    PoTagModule,
    PoModalModule,
    PoButtonModule,
    PoFieldModule,
    PoInfoModule,
    PoDividerModule,
  ],
  template: `
    <po-page-list
      p-title="Notas Emitidas (NFS-e Nacional)"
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

      <div class="po-row po-mb-2">
        <div class="po-md-12">
          <po-button
            p-label="Nova Nota"
            p-kind="primary"
            p-icon="an an-plus"
            (p-click)="novaNota()"
          />
          <po-button
            class="po-ml-1"
            p-label="Carregar Api"
            p-kind="secondary"
            p-icon="an an-download-simple"
            [p-loading]="carregandoApi()"
            [p-disabled]="loading() || carregandoApi()"
            (p-click)="carregarApi()"
          />
        </div>
      </div>

      <div class="po-row po-mb-2">
        <po-datepicker
          class="po-md-3 po-sm-6 po-mb-2"
          name="dataInicial"
          p-label="Data inicial"
          p-placeholder="Emissão a partir de"
          [ngModel]="dataInicial()"
          (ngModelChange)="alterarDataInicial($event)"
        />
        <po-datepicker
          class="po-md-3 po-sm-6 po-mb-2"
          name="dataFinal"
          p-label="Data final"
          p-placeholder="Emissão até"
          [ngModel]="dataFinal()"
          (ngModelChange)="alterarDataFinal($event)"
        />
        <po-select
          class="po-md-4 po-sm-12 po-mb-2"
          name="ordenacao"
          p-label="Ordenar por"
          [p-options]="ordenacaoOptions"
          [ngModel]="ordenacao()"
          (ngModelChange)="alterarOrdenacao($event)"
        />
        <div class="po-md-2 po-sm-12 po-mb-2">
          <po-button
            class="po-mt-3"
            p-label="Limpar datas"
            p-kind="secondary"
            [p-disabled]="!dataInicial() && !dataFinal()"
            (p-click)="limparDatas()"
          />
        </div>
      </div>

      <po-table
        [p-columns]="columns"
        [p-items]="rows()"
        [p-actions]="tableActions"
        [p-loading]="loading()"
        [p-striped]="true"
      />

      <div class="po-row po-mt-2">
        <div class="po-md-6 po-sm-12">
          <p class="po-font-text">
            Exibindo de <strong>{{ from() }}</strong> até <strong>{{ to() }}</strong>
            de <strong>{{ total() }}</strong> registros
          </p>
          <p class="po-font-text-small">Página {{ page() }} de {{ totalPages() }}</p>
        </div>
        <div class="po-md-6 po-sm-12 po-text-right">
          <po-button
            p-label="Anterior"
            p-kind="secondary"
            [p-disabled]="page() <= 1 || loading()"
            (p-click)="irParaPagina(page() - 1)"
          />
          <po-button
            class="po-ml-1"
            p-label="Próxima"
            p-kind="secondary"
            [p-disabled]="page() >= totalPages() || loading()"
            (p-click)="irParaPagina(page() + 1)"
          />
        </div>
      </div>

      <po-modal
        #notaViewModal
        p-title="Detalhes da Nota Fiscal"
        p-size="lg"
        [p-primary-action]="closeViewAction"
      >
        @if (selectedDoc(); as doc) {
          <po-divider p-label="Identificação" />
          <div class="po-row">
            <po-info class="po-md-3" p-label="Número" [p-value]="padNumber(doc.number)" />
            <po-info class="po-md-3" p-label="Status" [p-value]="statusLabel(doc.status)" />
            <po-info
              class="po-md-3"
              p-label="Ambiente"
              [p-value]="doc.environment === 'producao' ? 'Produção' : 'Homologação'"
            />
            <po-info class="po-md-3" p-label="Data de Emissão" [p-value]="doc.issueDate" />
          </div>

          <po-divider p-label="Tomador" />
          <div class="po-row">
            <po-info class="po-md-8" p-label="Cliente" [p-value]="doc.customerName" />
            <po-info
              class="po-md-4"
              p-label="CPF / CNPJ"
              [p-value]="formatDocument(doc.customerTaxId)"
            />
          </div>

          <po-divider p-label="Dados Fiscais" />
          <div class="po-row">
            <po-info class="po-md-4" p-label="Código IBGE Município" [p-value]="doc.municipalityCode" />
            <po-info class="po-md-4" p-label="Código Tributação" [p-value]="formatServiceCode(doc.serviceCode)" />
            @if (doc.serviceDescription) {
              <po-info class="po-md-12" p-label="Descrição do serviço" [p-value]="doc.serviceDescription" />
            }
            <po-info class="po-md-4" p-label="Alíquota ISS" [p-value]="doc.taxRatePercent + '%'" />
          </div>
          @if (doc.chaveAcesso || doc.protocolo) {
            <div class="po-row">
              <po-info class="po-md-8" p-label="Chave de Acesso NFS-e" [p-value]="doc.chaveAcesso ?? '-'" />
              <po-info class="po-md-4" p-label="Protocolo" [p-value]="doc.protocolo ?? '-'" />
            </div>
          }
          @if (doc.motivoCancelamento) {
            <div class="po-row">
              <po-info class="po-md-12" p-label="Motivo do Cancelamento" [p-value]="doc.motivoCancelamento" />
            </div>
          }
          @if (doc.erroTransmissao) {
            <po-divider p-label="Erro da Transmissão" />
            <pre
              style="background:#fff5f5;border:1px solid #f0c2c2;border-radius:4px;padding:12px;max-height:180px;overflow:auto;font-size:12px;line-height:1.45;white-space:pre-wrap;word-break:break-word;"
            >{{ doc.erroTransmissao }}</pre>
          }

          <po-divider p-label="Itens de Serviço" />
          <po-table
            [p-columns]="itemColumns"
            [p-items]="selectedItems()"
            [p-striped]="true"
            [p-hide-columns-manager]="true"
          />

          <div class="po-row po-mt-3">
            <po-info class="po-md-4" p-label="Subtotal" [p-value]="formatCurrency(doc.subtotalCents)" />
            <po-info class="po-md-4" p-label="Imposto" [p-value]="formatCurrency(doc.taxCents)" />
            <po-info class="po-md-4" p-label="Total" [p-value]="formatCurrency(doc.totalCents)" />
          </div>

          <po-divider p-label="XML de Transmissão" />
          @if (doc.xmlTransmissao) {
            <pre
              style="background:#f5f7fa;border:1px solid #d9e0e7;border-radius:4px;padding:12px;max-height:260px;overflow:auto;font-size:12px;line-height:1.45;white-space:pre-wrap;word-break:break-all;"
            >{{ doc.xmlTransmissao }}</pre>
          } @else {
            <div class="po-font-text-small">
              Nenhum XML de transmissão armazenado. O XML passa a ficar disponível depois da primeira tentativa de envio.
            </div>
          }

          <po-divider p-label="XML de Retorno" />
          @if (doc.xmlRetorno) {
            <pre
              style="background:#f5f7fa;border:1px solid #d9e0e7;border-radius:4px;padding:12px;max-height:260px;overflow:auto;font-size:12px;line-height:1.45;white-space:pre-wrap;word-break:break-all;"
            >{{ doc.xmlRetorno }}</pre>
          } @else {
            <div class="po-font-text-small">
              Nenhum XML de retorno armazenado. Esse XML é gravado quando a transmissão da NFS-e é autorizada e é usado na impressão da DANFSE.
            </div>
          }
        }
      </po-modal>
    </po-page-list>
  `,
})
export class NotasComponent implements OnInit {
  private readonly api = inject(FiscalApiService);
  private readonly router = inject(Router);
  private readonly notification = inject(PoNotificationService);

  @ViewChild('notaViewModal', { static: true }) notaViewModal!: PoModalComponent;

  readonly tagInfo = PoTagType.Info;
  readonly tagDanger = PoTagType.Danger;

  readonly loading = signal(false);
  readonly carregandoApi = signal(false);
  readonly config = signal<ApiConfigResponse | null>(null);
  readonly rows = signal<NotaRow[]>([]);
  readonly page = signal(1);
  readonly pageSize = 10;
  readonly total = signal(0);
  readonly totalPages = signal(1);
  readonly from = signal(0);
  readonly to = signal(0);
  readonly selectedDoc = signal<FiscalDocument | null>(null);
  readonly selectedItems = signal<ItemViewRow[]>([]);
  readonly emittedCount = signal(0);
  readonly draftCount = signal(0);
  readonly cancelledCount = signal(0);
  readonly emittedTotalCents = signal(0);

  private docsById = new Map<string, FiscalDocument>();
  private currentSearch = '';
  readonly dataInicial = signal('');
  readonly dataFinal = signal('');
  readonly ordenacao = signal<OrdenacaoNotas>('emissao_numero');
  readonly ordenacaoOptions = ORDENACAO_OPTIONS;

  readonly pageActions: PoPageAction[] = [
    {
      label: 'Nova nota',
      icon: 'an an-plus',
      action: () => this.novaNota(),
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

  readonly closeViewAction: PoModalAction = {
    label: 'Fechar',
    action: () => this.notaViewModal.close(),
  };

  readonly filterSettings = {
    action: (search: string) => {
      this.currentSearch = search;
      this.page.set(1);
      this.loadData();
    },
    placeholder: 'Buscar por cliente, CPF/CNPJ, número ou chave',
  };

  readonly columns: PoTableColumn[] = [
    { property: 'numeroFormatado', label: 'Nº', width: '90px' },
    { property: 'issueDate', label: 'Emissão', type: 'date', width: '115px' },
    { property: 'customerName', label: 'Tomador' },
    { property: 'customerTaxId', label: 'CPF/CNPJ', width: '165px' },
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

  readonly itemColumns: PoTableColumn[] = [
    { property: 'description', label: 'Descrição' },
    { property: 'quantity', label: 'Qtd.', type: 'number', width: '90px' },
    { property: 'unitPriceReais', label: 'Valor Unit.', type: 'currency', format: 'BRL', width: '130px' },
    { property: 'totalReais', label: 'Subtotal', type: 'currency', format: 'BRL', width: '130px' },
  ];

  readonly tableActions: PoTableAction[] = [
    {
      label: 'Visualizar',
      icon: 'an an-eye',
      action: (row: NotaRow) => this.visualizar(row),
    },
    {
      label: 'Emitir NFS-e',
      icon: 'an an-paper-plane-tilt',
      disabled: (row: NotaRow) => row.status !== 'rascunho',
      action: (row: NotaRow) => this.emitir(row),
    },
    {
      label: 'Imprimir DANFSE',
      icon: 'an an-printer',
      disabled: (row: NotaRow) => row.status !== 'emitida' && row.status !== 'cancelada',
      action: (row: NotaRow) => this.imprimirDanfse(row),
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

  novaNota(): void {
    this.router.navigate(['/nova']);
  }

  carregarApi(): void {
    this.carregandoApi.set(true);
    this.api.carregarNotasEmitidas().subscribe({
      next: (res) => {
        this.carregandoApi.set(false);
        const truncado = res.truncado ? ' A leitura parou no limite de lotes do ADN.' : '';
        this.notification.success(
          `${res.inseridas} nota(s) inserida(s), ${res.ignoradas} já existente(s), de ${res.lidas} emitida(s) lida(s).${truncado}`,
        );
        this.page.set(1);
        this.loadData();
      },
      error: (err) => {
        this.carregandoApi.set(false);
        this.notification.error(err?.error?.error ?? 'Não foi possível carregar as notas emitidas da API.');
      },
    });
  }

  loadData(): void {
    this.loading.set(true);
    this.api.getConfig().subscribe({
      next: (cfg) => this.config.set(cfg),
      error: () => undefined,
    });

    this.api
      .listNotas(undefined, this.currentSearch, this.page(), this.pageSize, {
        dataInicial: this.dataInicial() || undefined,
        dataFinal: this.dataFinal() || undefined,
        ordenacao: this.ordenacao(),
      })
      .subscribe({
      next: (res) => {
        const docs = res.items;
        this.docsById.clear();
        for (const doc of docs) {
          this.docsById.set(doc.id, doc);
        }
        this.emittedCount.set(res.summary?.emitidas ?? 0);
        this.draftCount.set(res.summary?.rascunhos ?? 0);
        this.cancelledCount.set(res.summary?.canceladas ?? 0);
        this.emittedTotalCents.set(res.summary?.totalEmitidoCents ?? 0);
        this.page.set(res.page);
        this.total.set(res.total);
        this.totalPages.set(res.totalPages);
        this.from.set(res.from);
        this.to.set(res.to);
        this.rows.set(docs.map((d) => this.toRow(d)));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Não foi possível carregar as notas fiscais.');
      },
    });
  }

  irParaPagina(page: number): void {
    if (page < 1 || page > this.totalPages()) return;
    this.page.set(page);
    this.loadData();
  }

  alterarDataInicial(value: unknown): void {
    this.dataInicial.set(toIsoDate(value));
    this.aplicarFiltroDatas();
  }

  alterarDataFinal(value: unknown): void {
    this.dataFinal.set(toIsoDate(value));
    this.aplicarFiltroDatas();
  }

  alterarOrdenacao(value: unknown): void {
    this.ordenacao.set(value === 'emissao_numero' ? 'emissao_numero' : 'numero');
    this.page.set(1);
    this.loadData();
  }

  limparDatas(): void {
    this.dataInicial.set('');
    this.dataFinal.set('');
    this.page.set(1);
    this.loadData();
  }

  private aplicarFiltroDatas(): void {
    const inicial = this.dataInicial();
    const final = this.dataFinal();
    if (inicial && final && inicial > final) {
      this.notification.error('A data inicial não pode ser posterior à data final.');
      return;
    }
    this.page.set(1);
    this.loadData();
  }

  private visualizar(row: NotaRow): void {
    const doc = this.docsById.get(row.id);
    if (!doc) return;
    this.selectedDoc.set(doc);
    this.selectedItems.set(
      (doc.items ?? []).map((item) => ({
        description: item.description,
        quantity: item.quantity,
        unitPriceReais: item.unitPriceCents / 100,
        totalReais: (item.quantity * item.unitPriceCents) / 100,
      })),
    );
    this.notaViewModal.open();
  }

  private toRow(doc: FiscalDocument): NotaRow {
    return {
      id: doc.id,
      numeroFormatado: this.padNumber(doc.number),
      issueDate: doc.issueDate,
      customerName: doc.customerName,
      customerTaxId: formatCpfCnpj(doc.customerTaxId),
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
        this.loadData();
      },
    });
  }

  private imprimirDanfse(row: NotaRow): void {
    const situacao = row.status === 'cancelada' ? 2 : 0;
    const viewer = window.open('', '_blank');
    this.api.imprimirDanfse(row.id, situacao).subscribe({
      next: async (blob) => {
        if (blob.type.includes('json')) {
          viewer?.close();
          this.notification.error(await this.readBlobError(blob));
          return;
        }
        const url = URL.createObjectURL(blob);
        if (viewer) {
          viewer.location.href = url;
        } else {
          window.open(url, '_blank');
        }
      },
      error: async (err) => {
        viewer?.close();
        const message =
          err?.error instanceof Blob
            ? await this.readBlobError(err.error)
            : (err?.error?.error ?? 'Erro ao gerar a DANFSE.');
        this.notification.error(message);
      },
    });
  }

  private async readBlobError(blob: Blob): Promise<string> {
    try {
      const payload = JSON.parse(await blob.text()) as { error?: string };
      return payload.error || 'Erro ao gerar a DANFSE.';
    } catch {
      return 'Erro ao gerar a DANFSE.';
    }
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

  padNumber(num: number): string {
    return String(num).padStart(6, '0');
  }

  statusLabel(status: string): string {
    if (status === 'emitida') return 'Emitida';
    if (status === 'cancelada') return 'Cancelada';
    return 'Rascunho';
  }

  formatDocument(value: string): string {
    return formatCpfCnpj(value);
  }

  formatServiceCode(value: string): string {
    const digits = (value ?? '').replace(/\D/g, '');
    if (digits.length !== 6) return value || '-';
    return `${digits} (${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4, 6)})`;
  }

  formatCurrency(cents: number): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(cents / 100);
  }
}
