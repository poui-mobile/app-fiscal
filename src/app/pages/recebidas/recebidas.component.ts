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
  dentroDoPeriodo,
  ORDENACAO_OPTIONS,
  OrdenacaoNotas,
  ordenarPorEmissaoENumero,
  toIsoDate,
} from '../../nota-list-filters';

import {
  ApiConfigResponse,
  FiscalApiService,
  NotaRecebida,
} from '../../services/fiscal-api.service';

interface RecebidaRow {
  chaveAcesso: string;
  numero: string;
  dataEmissao: string;
  prestadorNome: string;
  prestadorDocumento: string;
  valor: number;
  status: string;
}

function formatCpfCnpj(value: string): string {
  const digits = (value ?? '').replace(/\D/g, '');
  if (digits.length === 11) {
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  if (digits.length === 14) {
    return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }
  return value || '-';
}

@Component({
  selector: 'app-recebidas',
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
      p-title="Notas Recebidas (NFS-e Nacional)"
      p-subtitle="Consulta no ADN as notas em que o certificado ativo figura como tomador"
      [p-actions]="pageActions"
      [p-filter]="filterSettings"
    >
      <div class="po-row po-mb-3">
        <div class="po-md-3 po-sm-6 po-mb-2">
          <po-widget p-title="Recebidas">
            <div class="po-font-title po-text-center">{{ recebidasCount() }}</div>
            <div class="po-text-center po-font-text-small">{{ formatCurrency(recebidasTotal()) }}</div>
          </po-widget>
        </div>
        <div class="po-md-3 po-sm-6 po-mb-2">
          <po-widget p-title="Canceladas">
            <div class="po-font-title po-text-center">{{ canceladasCount() }}</div>
            <div class="po-text-center po-font-text-small">Eventos no ADN</div>
          </po-widget>
        </div>
        <div class="po-md-3 po-sm-6 po-mb-2">
          <po-widget p-title="Certificado">
            <div class="po-text-center po-font-text po-mt-1">
              {{ documentoFormatado() || 'Não configurado' }}
            </div>
            <div class="po-text-center po-font-text-small po-mt-1">Titular da consulta</div>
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
              Último NSU: {{ ultimoNsu() }}
            </div>
          </po-widget>
        </div>
      </div>

      @if (erro()) {
        <div class="po-mb-2 po-font-text" style="color:#c64840;">{{ erro() }}</div>
      } @else if (!loading() && totalGeral() === 0) {
        <div class="po-mb-2 po-font-text">
          Nenhuma nota recebida foi localizada para o certificado ativo neste ambiente.
        </div>
      } @else if (!loading() && totalGeral() > 0 && total() === 0) {
        <div class="po-mb-2 po-font-text">
          Nenhuma nota recebida corresponde ao período ou à busca informados.
        </div>
      }

      @if (truncado()) {
        <div class="po-mb-2 po-font-text-small">
          A consulta parou no limite de lotes do ADN. Ainda podem existir documentos posteriores ao NSU {{ ultimoNsu() }}.
        </div>
      }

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
        p-title="Detalhes da Nota Recebida"
        p-size="lg"
        [p-primary-action]="closeViewAction"
      >
        @if (selected(); as nota) {
          <po-divider p-label="Identificação" />
          <div class="po-row">
            <po-info class="po-md-3" p-label="Número" [p-value]="nota.numero || '-'" />
            <po-info class="po-md-3" p-label="Status" [p-value]="nota.status === 'cancelada' ? 'Cancelada' : 'Recebida'" />
            <po-info class="po-md-3" p-label="Emissão" [p-value]="nota.dataEmissao || '-'" />
            <po-info class="po-md-3" p-label="NSU" [p-value]="'' + nota.nsu" />
          </div>

          <po-divider p-label="Prestador" />
          <div class="po-row">
            <po-info class="po-md-8" p-label="Nome" [p-value]="nota.prestadorNome || '-'" />
            <po-info
              class="po-md-4"
              p-label="CPF / CNPJ"
              [p-value]="formatDocument(nota.prestadorDocumento)"
            />
          </div>

          <po-divider p-label="Dados Fiscais" />
          <div class="po-row">
            <po-info class="po-md-8" p-label="Chave de Acesso NFS-e" [p-value]="nota.chaveAcesso" />
            <po-info class="po-md-4" p-label="Valor" [p-value]="formatCurrency(nota.valor)" />
          </div>

          <po-divider p-label="XML da NFS-e" />
          <pre
            style="background:#f5f7fa;border:1px solid #d9e0e7;border-radius:4px;padding:12px;max-height:260px;overflow:auto;font-size:12px;line-height:1.45;white-space:pre-wrap;word-break:break-all;"
          >{{ nota.xml }}</pre>
        }
      </po-modal>
    </po-page-list>
  `,
})
export class RecebidasComponent implements OnInit {
  private readonly api = inject(FiscalApiService);
  private readonly router = inject(Router);
  private readonly notification = inject(PoNotificationService);

  @ViewChild('notaViewModal', { static: true }) notaViewModal!: PoModalComponent;

  readonly tagInfo = PoTagType.Info;
  readonly tagDanger = PoTagType.Danger;

  readonly loading = signal(false);
  readonly config = signal<ApiConfigResponse | null>(null);
  readonly rows = signal<RecebidaRow[]>([]);
  readonly page = signal(1);
  readonly pageSize = 10;
  readonly total = signal(0);
  readonly totalGeral = signal(0);
  readonly totalPages = signal(1);
  readonly from = signal(0);
  readonly to = signal(0);
  readonly selected = signal<NotaRecebida | null>(null);
  readonly erro = signal('');
  readonly truncado = signal(false);
  readonly ultimoNsu = signal(0);
  readonly documentoCertificado = signal('');
  readonly recebidasCount = signal(0);
  readonly canceladasCount = signal(0);
  readonly recebidasTotal = signal(0);

  private notas: NotaRecebida[] = [];
  private currentSearch = '';
  readonly dataInicial = signal('');
  readonly dataFinal = signal('');
  readonly ordenacao = signal<OrdenacaoNotas>('emissao_numero');
  readonly ordenacaoOptions = ORDENACAO_OPTIONS;

  readonly pageActions: PoPageAction[] = [
    {
      label: 'Atualizar consulta',
      icon: 'an an-arrows-clockwise',
      action: () => this.loadData(),
    },
    {
      label: 'Configurar certificado',
      icon: 'an an-gear',
      action: () => this.router.navigate(['/configuracao']),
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
      this.applyPage();
    },
    placeholder: 'Buscar por prestador, CPF/CNPJ, número ou chave',
  };

  readonly columns: PoTableColumn[] = [
    { property: 'numero', label: 'Nº', width: '90px' },
    { property: 'dataEmissao', label: 'Emissão', type: 'date', width: '115px' },
    { property: 'prestadorNome', label: 'Prestador' },
    { property: 'prestadorDocumento', label: 'CPF/CNPJ', width: '165px' },
    {
      property: 'valor',
      label: 'Valor',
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
        { value: 'recebida', color: 'color-11', label: 'Recebida' },
        { value: 'cancelada', color: 'color-07', label: 'Cancelada' },
      ],
    },
  ];

  readonly tableActions: PoTableAction[] = [
    {
      label: 'Visualizar',
      icon: 'an an-eye',
      action: (row: RecebidaRow) => this.visualizar(row),
    },
  ];

  ngOnInit(): void {
    this.loadData();
  }

  documentoFormatado(): string {
    return formatCpfCnpj(this.documentoCertificado());
  }

  formatDocument(value: string): string {
    return formatCpfCnpj(value);
  }

  formatCurrency(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  loadData(): void {
    this.loading.set(true);
    this.erro.set('');
    this.api.getConfig().subscribe({
      next: (cfg) => this.config.set(cfg),
      error: () => undefined,
    });

    this.api.listNotasRecebidas().subscribe({
      next: (res) => {
        this.notas = res.items ?? [];
        this.documentoCertificado.set(res.documentoCertificado ?? '');
        this.ultimoNsu.set(res.ultimoNsu ?? 0);
        this.truncado.set(Boolean(res.truncado));
        this.recebidasCount.set(this.notas.filter((nota) => nota.status === 'recebida').length);
        this.canceladasCount.set(this.notas.filter((nota) => nota.status === 'cancelada').length);
        this.recebidasTotal.set(
          this.notas
            .filter((nota) => nota.status === 'recebida')
            .reduce((sum, nota) => sum + (nota.valor || 0), 0),
        );
        this.totalGeral.set(this.notas.length);
        this.applyPage();
        this.loading.set(false);
      },
      error: (err) => {
        this.notas = [];
        this.totalGeral.set(0);
        this.recebidasCount.set(0);
        this.canceladasCount.set(0);
        this.recebidasTotal.set(0);
        this.truncado.set(false);
        this.applyPage();
        this.loading.set(false);
        const message =
          err?.error?.error ?? 'Não foi possível consultar as notas recebidas no ADN.';
        this.erro.set(message);
        this.notification.error(message);
      },
    });
  }

  irParaPagina(page: number): void {
    if (page < 1 || page > this.totalPages()) return;
    this.page.set(page);
    this.applyPage();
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
    this.ordenacao.set(value === 'numero' ? 'numero' : 'emissao_numero');
    this.page.set(1);
    this.applyPage();
  }

  limparDatas(): void {
    this.dataInicial.set('');
    this.dataFinal.set('');
    this.page.set(1);
    this.applyPage();
  }

  private aplicarFiltroDatas(): void {
    const inicial = this.dataInicial();
    const final = this.dataFinal();
    if (inicial && final && inicial > final) {
      this.notification.error('A data inicial não pode ser posterior à data final.');
      return;
    }
    this.page.set(1);
    this.applyPage();
  }

  private applyPage(): void {
    const search = this.currentSearch.trim().toLowerCase();
    const digits = search.replace(/\D/g, '');
    const filtradas = ordenarPorEmissaoENumero(
      this.notas.filter((nota) => {
        if (!dentroDoPeriodo(nota.dataEmissao, this.dataInicial(), this.dataFinal())) return false;
        if (!search) return true;
        const haystack = [
          nota.prestadorNome,
          nota.prestadorDocumento,
          nota.numero,
          nota.chaveAcesso,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(search) || (digits.length > 0 && haystack.replace(/\D/g, '').includes(digits));
      }),
      this.ordenacao(),
      (nota) => nota.dataEmissao,
      (nota) => nota.numero,
    );

    const total = filtradas.length;
    const totalPages = Math.max(1, Math.ceil(total / this.pageSize));
    const page = Math.min(this.page(), totalPages);
    const start = total === 0 ? 0 : (page - 1) * this.pageSize;
    const slice = filtradas.slice(start, start + this.pageSize);

    this.page.set(page);
    this.total.set(total);
    this.totalPages.set(totalPages);
    this.from.set(total === 0 ? 0 : start + 1);
    this.to.set(start + slice.length);
    this.rows.set(
      slice.map((nota) => ({
        chaveAcesso: nota.chaveAcesso,
        numero: nota.numero || '-',
        dataEmissao: nota.dataEmissao,
        prestadorNome: nota.prestadorNome || '-',
        prestadorDocumento: formatCpfCnpj(nota.prestadorDocumento),
        valor: nota.valor,
        status: nota.status,
      })),
    );
  }

  private visualizar(row: RecebidaRow): void {
    const nota = this.notas.find((item) => item.chaveAcesso === row.chaveAcesso);
    if (!nota) return;
    this.selected.set(nota);
    this.notaViewModal.open();
  }
}
