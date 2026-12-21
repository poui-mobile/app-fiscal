import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  PoButtonModule,
  PoFieldModule,
  PoInfoModule,
  PoLookupColumn,
  PoModalAction,
  PoModalComponent,
  PoModalModule,
  PoNotificationService,
  PoPageAction,
  PoPageModule,
  PoTableAction,
  PoTableColumn,
  PoTableModule,
} from '@po-ui/ng-components';

import { FIELD_LIMITS } from '../../field-limits';
import { Cliente, FiscalApiService } from '../../services/fiscal-api.service';
import { MunicipioLookupService } from '../../services/municipio-lookup.service';

interface ClienteRow {
  cnpj: string;
  cnpjFormatado: string;
  nome: string;
  cep: string;
  cepFormatado: string;
  logradouro: string;
  numero: string;
  bairro: string;
  municipio: string;
  createdAt: string;
  updatedAt: string;
}

@Component({
  selector: 'app-clientes',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PoPageModule,
    PoTableModule,
    PoModalModule,
    PoFieldModule,
    PoInfoModule,
    PoButtonModule,
  ],
  template: `
    <po-page-list
      p-title="Clientes"
      p-subtitle="Cadastro de clientes com endereço, usados no preenchimento da nota fiscal"
      [p-actions]="pageActions"
      [p-filter]="filterSettings"
    >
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
        #clienteViewModal
        p-title="Detalhes do Cliente"
        p-size="lg"
        [p-primary-action]="closeViewAction"
      >
        @if (selectedCliente(); as cliente) {
          <div class="po-row">
            <po-info class="po-md-5" p-label="CPF / CNPJ" [p-value]="cliente.cnpjFormatado" />
            <po-info class="po-md-7" p-label="Nome / Razão Social" [p-value]="cliente.nome" />
          </div>
          <div class="po-row po-mt-2">
            <po-info class="po-md-3" p-label="CEP" [p-value]="cliente.cepFormatado" />
            <po-info class="po-md-6" p-label="Logradouro" [p-value]="cliente.logradouro || '-'" />
            <po-info class="po-md-3" p-label="Número" [p-value]="cliente.numero || '-'" />
          </div>
          <div class="po-row po-mt-2">
            <po-info class="po-md-4" p-label="Bairro" [p-value]="cliente.bairro || '-'" />
            <po-info class="po-md-8" p-label="Município (IBGE)" [p-value]="cliente.municipio || '-'" />
          </div>
          <div class="po-row po-mt-2">
            <po-info class="po-md-6" p-label="Cadastrado em" [p-value]="formatDateTime(cliente.createdAt)" />
            <po-info class="po-md-6" p-label="Atualizado em" [p-value]="formatDateTime(cliente.updatedAt)" />
          </div>
        }
      </po-modal>

      <po-modal
        #clienteModal
        p-size="lg"
        [p-title]="editingCnpj ? 'Editar Cliente' : 'Novo Cliente'"
        [p-primary-action]="confirmAction"
        [p-secondary-action]="cancelAction"
      >
        <div class="po-row">
          <po-input
            class="po-md-5"
            name="cnpj"
            p-label="CPF / CNPJ"
            p-placeholder="000.000.000-00 ou 00.000.000/0000-00"
            [p-required]="true"
            [p-disabled]="!!editingCnpj"
            [p-maxlength]="limits.cpfCnpjFormatado"
            [(ngModel)]="formCnpj"
          />
          <po-input
            class="po-md-7"
            name="nome"
            p-label="Nome / Razão Social"
            p-placeholder="Ex.: Empresa Exemplo LTDA"
            [p-required]="true"
            [p-maxlength]="limits.nome"
            [(ngModel)]="formNome"
          />
        </div>
        <div class="po-row">
          <po-input
            class="po-md-3"
            name="cep"
            p-label="CEP"
            p-placeholder="00000-000"
            [p-required]="true"
            [p-maxlength]="limits.cep"
            [(ngModel)]="formCep"
          />
          <po-input
            class="po-md-6"
            name="logradouro"
            p-label="Logradouro"
            p-placeholder="Avenida ou rua"
            [p-required]="true"
            [p-maxlength]="limits.logradouro"
            [(ngModel)]="formLogradouro"
          />
          <po-input
            class="po-md-3"
            name="numero"
            p-label="Número"
            [p-required]="true"
            [p-maxlength]="limits.numero"
            [(ngModel)]="formNumero"
          />
        </div>
        <div class="po-row">
          <po-input
            class="po-md-4"
            name="bairro"
            p-label="Bairro"
            [p-required]="true"
            [p-maxlength]="limits.bairro"
            [(ngModel)]="formBairro"
          />
          <po-lookup
            class="po-md-8"
            name="municipio"
            p-label="Município"
            p-placeholder="Pesquise por nome, UF ou código IBGE"
            p-field-label="label"
            p-field-value="codigo"
            [p-columns]="municipioColumns"
            [p-filter-service]="municipioLookupService"
            [p-required]="true"
            [p-literals]="{
              modalTitle: 'Selecionar município',
              modalPlaceholder: 'Buscar por nome, UF ou código IBGE'
            }"
            [(ngModel)]="formMunicipio"
          />
        </div>
      </po-modal>
    </po-page-list>
  `,
})
export class ClientesComponent implements OnInit {
  private readonly api = inject(FiscalApiService);
  private readonly notification = inject(PoNotificationService);
  readonly municipioLookupService = inject(MunicipioLookupService);

  @ViewChild('clienteModal', { static: true }) clienteModal!: PoModalComponent;
  @ViewChild('clienteViewModal', { static: true }) clienteViewModal!: PoModalComponent;

  readonly loading = signal(false);
  readonly rows = signal<ClienteRow[]>([]);
  readonly selectedCliente = signal<ClienteRow | null>(null);
  readonly page = signal(1);
  readonly pageSize = 10;
  readonly total = signal(0);
  readonly totalPages = signal(1);
  readonly from = signal(0);
  readonly to = signal(0);
  readonly limits = FIELD_LIMITS;

  readonly municipioColumns: PoLookupColumn[] = [
    { property: 'codigo', label: 'IBGE', width: '110px' },
    { property: 'nome', label: 'Município' },
    { property: 'uf', label: 'UF', width: '70px' },
  ];

  editingCnpj: string | null = null;
  formCnpj = '';
  formNome = '';
  formCep = '';
  formLogradouro = '';
  formNumero = '';
  formBairro = '';
  formMunicipio = '';
  private currentSearch = '';

  readonly pageActions: PoPageAction[] = [
    {
      label: 'Novo cliente',
      icon: 'an an-plus',
      action: () => this.openCreateModal(),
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
      this.page.set(1);
      this.loadData();
    },
    placeholder: 'Buscar por nome ou CPF/CNPJ',
  };

  readonly columns: PoTableColumn[] = [
    { property: 'cnpjFormatado', label: 'CPF / CNPJ', width: '180px' },
    { property: 'nome', label: 'Nome / Razão Social' },
    { property: 'municipio', label: 'Município', width: '120px' },
    { property: 'createdAt', label: 'Cadastro', type: 'date', width: '130px' },
  ];

  readonly tableActions: PoTableAction[] = [
    {
      label: 'Visualizar',
      icon: 'an an-eye',
      action: (row: ClienteRow) => this.openViewModal(row),
    },
    {
      label: 'Editar',
      icon: 'an an-pencil-simple',
      action: (row: ClienteRow) => this.openEditModal(row),
    },
    {
      label: 'Excluir',
      icon: 'an an-trash',
      type: 'danger',
      action: (row: ClienteRow) => this.excluir(row),
    },
  ];

  readonly closeViewAction: PoModalAction = {
    label: 'Fechar',
    action: () => this.clienteViewModal.close(),
  };

  readonly confirmAction: PoModalAction = {
    label: 'Salvar',
    action: () => this.salvar(),
  };

  readonly cancelAction: PoModalAction = {
    label: 'Cancelar',
    action: () => this.clienteModal.close(),
  };

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.api.listClientes(this.currentSearch, this.page(), this.pageSize).subscribe({
      next: (res) => {
        this.rows.set(res.items.map((c) => this.toRow(c)));
        this.page.set(res.page);
        this.total.set(res.total);
        this.totalPages.set(res.totalPages);
        this.from.set(res.from);
        this.to.set(res.to);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Não foi possível carregar os clientes.');
      },
    });
  }

  irParaPagina(page: number): void {
    if (page < 1 || page > this.totalPages()) return;
    this.page.set(page);
    this.loadData();
  }

  private toRow(cliente: Cliente): ClienteRow {
    return {
      cnpj: cliente.cnpj,
      cnpjFormatado: this.formatCnpj(cliente.cnpj),
      nome: cliente.nome,
      cep: cliente.cep ?? '',
      cepFormatado: this.formatCep(cliente.cep),
      logradouro: cliente.logradouro ?? '',
      numero: cliente.numero ?? '',
      bairro: cliente.bairro ?? '',
      municipio: cliente.municipio ?? '',
      createdAt: cliente.createdAt,
      updatedAt: cliente.updatedAt,
    };
  }

  private formatCnpj(cnpj: string): string {
    const digits = cnpj.replace(/\D/g, '');
    if (digits.length === 11) {
      return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    }
    if (digits.length === 14) {
      return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
    }
    return cnpj;
  }

  private formatCep(cep: string | null): string {
    const digits = (cep ?? '').replace(/\D/g, '');
    if (digits.length === 8) {
      return digits.replace(/(\d{5})(\d{3})/, '$1-$2');
    }
    return cep || '-';
  }

  formatDateTime(iso: string): string {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('pt-BR');
  }

  openViewModal(row: ClienteRow): void {
    this.selectedCliente.set(row);
    this.clienteViewModal.open();
  }

  openCreateModal(): void {
    this.editingCnpj = null;
    this.resetForm();
    this.clienteModal.open();
  }

  openEditModal(row: ClienteRow): void {
    this.editingCnpj = row.cnpj;
    this.formCnpj = row.cnpjFormatado;
    this.formNome = row.nome;
    this.formCep = row.cepFormatado === '-' ? '' : row.cepFormatado;
    this.formLogradouro = row.logradouro;
    this.formNumero = row.numero;
    this.formBairro = row.bairro;
    this.formMunicipio = row.municipio;
    this.clienteModal.open();
  }

  private resetForm(): void {
    this.formCnpj = '';
    this.formNome = '';
    this.formCep = '';
    this.formLogradouro = '';
    this.formNumero = '';
    this.formBairro = '';
    this.formMunicipio = '';
  }

  private payload() {
    return {
      nome: this.formNome,
      cep: this.formCep,
      logradouro: this.formLogradouro,
      numero: this.formNumero,
      bairro: this.formBairro,
      municipio: this.formMunicipio,
    };
  }

  private salvar(): void {
    if (this.editingCnpj) {
      this.api.updateCliente(this.editingCnpj, this.payload()).subscribe({
        next: () => {
          this.notification.success('Cliente atualizado.');
          this.clienteModal.close();
          this.loadData();
        },
        error: (err) => {
          this.notification.error(err?.error?.error ?? 'Erro ao atualizar cliente.');
        },
      });
      return;
    }

    this.api.createCliente({ cnpj: this.formCnpj, ...this.payload() }).subscribe({
      next: () => {
        this.notification.success('Cliente cadastrado com sucesso.');
        this.clienteModal.close();
        this.loadData();
      },
      error: (err) => {
        this.notification.error(err?.error?.error ?? 'Erro ao cadastrar cliente.');
      },
    });
  }

  private excluir(row: ClienteRow): void {
    this.api.deleteCliente(row.cnpj).subscribe({
      next: () => {
        this.notification.information(`Cliente ${row.nome} excluído.`);
        this.loadData();
      },
      error: (err) => {
        this.notification.error(err?.error?.error ?? 'Erro ao excluir cliente.');
      },
    });
  }
}
