import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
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
} from '@po-ui/ng-components';

import { Cliente, FiscalApiService } from '../../services/fiscal-api.service';

interface ClienteRow {
  cnpj: string;
  cnpjFormatado: string;
  nome: string;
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
  ],
  template: `
    <po-page-list
      p-title="Clientes"
      p-subtitle="Cadastro de clientes (CPF/CNPJ e nome) vinculados às notas fiscais"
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

      <po-modal
        #clienteViewModal
        p-title="Detalhes do Cliente"
        [p-primary-action]="closeViewAction"
      >
        @if (selectedCliente(); as cliente) {
          <div class="po-row">
            <po-info class="po-md-5" p-label="CPF / CNPJ" [p-value]="cliente.cnpjFormatado" />
            <po-info class="po-md-7" p-label="Nome / Razão Social" [p-value]="cliente.nome" />
          </div>
          <div class="po-row po-mt-2">
            <po-info class="po-md-6" p-label="Cadastrado em" [p-value]="formatDateTime(cliente.createdAt)" />
            <po-info class="po-md-6" p-label="Atualizado em" [p-value]="formatDateTime(cliente.updatedAt)" />
          </div>
        }
      </po-modal>

      <po-modal
        #clienteModal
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
            [(ngModel)]="formCnpj"
          />
          <po-input
            class="po-md-7"
            name="nome"
            p-label="Nome / Razão Social"
            p-placeholder="Ex.: Empresa Exemplo LTDA"
            [p-required]="true"
            [(ngModel)]="formNome"
          />
        </div>
      </po-modal>
    </po-page-list>
  `,
})
export class ClientesComponent implements OnInit {
  private readonly api = inject(FiscalApiService);
  private readonly notification = inject(PoNotificationService);

  @ViewChild('clienteModal', { static: true }) clienteModal!: PoModalComponent;
  @ViewChild('clienteViewModal', { static: true }) clienteViewModal!: PoModalComponent;

  readonly loading = signal(false);
  readonly rows = signal<ClienteRow[]>([]);
  readonly selectedCliente = signal<ClienteRow | null>(null);

  editingCnpj: string | null = null;
  formCnpj = '';
  formNome = '';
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
      this.loadData();
    },
    placeholder: 'Buscar por nome ou CPF/CNPJ',
  };

  readonly columns: PoTableColumn[] = [
    { property: 'cnpjFormatado', label: 'CPF / CNPJ', width: '180px' },
    { property: 'nome', label: 'Nome / Razão Social' },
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
    this.api.listClientes(this.currentSearch).subscribe({
      next: (res) => {
        this.rows.set(res.items.map((c) => this.toRow(c)));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Não foi possível carregar os clientes.');
      },
    });
  }

  private toRow(cliente: Cliente): ClienteRow {
    return {
      cnpj: cliente.cnpj,
      cnpjFormatado: this.formatCnpj(cliente.cnpj),
      nome: cliente.nome,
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
    this.formCnpj = '';
    this.formNome = '';
    this.clienteModal.open();
  }

  openEditModal(row: ClienteRow): void {
    this.editingCnpj = row.cnpj;
    this.formCnpj = row.cnpjFormatado;
    this.formNome = row.nome;
    this.clienteModal.open();
  }

  private salvar(): void {
    if (this.editingCnpj) {
      this.api.updateCliente(this.editingCnpj, this.formNome).subscribe({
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

    this.api.createCliente({ cnpj: this.formCnpj, nome: this.formNome }).subscribe({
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
