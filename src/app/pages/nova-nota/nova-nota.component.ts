import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  PoButtonModule,
  PoContainerModule,
  PoDividerModule,
  PoFieldModule,
  PoNotificationService,
  PoPageModule,
  PoSelectOption,
} from '@po-ui/ng-components';

import { Cliente, FiscalApiService } from '../../services/fiscal-api.service';

interface ItemDraft {
  description: string;
  quantity: number;
  unitPrice: number;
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
  ],
  template: `
    <po-page-default
      p-title="Nova Nota Fiscal"
      p-subtitle="Preencha os dados do tomador e os serviços. A nota será salva como rascunho."
    >
      <po-container class="po-mb-3">
        <po-divider p-label="Dados do Tomador" />
        @if (clienteOptions().length > 0) {
          <div class="po-row po-mb-2">
            <po-select
              class="po-md-6"
              name="clienteSelecionado"
              p-label="Selecionar cliente cadastrado (opcional)"
              p-placeholder="Escolha um cliente pelo CNPJ"
              [p-options]="clienteOptions()"
              [(ngModel)]="selectedClienteCnpj"
              (p-change)="onClienteSelect($event)"
            />
          </div>
        }
        <div class="po-row">
          <po-input
            class="po-md-6"
            name="customerName"
            p-label="Nome ou Razão Social"
            p-placeholder="Ex.: Maria Silva ME"
            [p-required]="true"
            [(ngModel)]="customerName"
          />
          <po-input
            class="po-md-3"
            name="customerTaxId"
            p-label="CPF ou CNPJ"
            p-placeholder="000.000.000-00"
            [p-required]="true"
            [(ngModel)]="customerTaxId"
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
            class="po-md-3"
            name="municipalityCode"
            p-label="Código IBGE Município"
            p-placeholder="3550308"
            [(ngModel)]="municipalityCode"
          />
          <po-input
            class="po-md-3"
            name="serviceCode"
            p-label="Código Tributação Nacional"
            p-placeholder="010101"
            [(ngModel)]="serviceCode"
          />
          <po-number
            class="po-md-3"
            name="taxRatePercent"
            p-label="Alíquota ISS (%)"
            [(ngModel)]="taxRatePercent"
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
              p-label="Descrição"
              [p-required]="true"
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

  readonly saving = signal(false);
  readonly clienteOptions = signal<PoSelectOption[]>([]);
  private clientesMap = new Map<string, Cliente>();
  selectedClienteCnpj = '';

  customerName = '';
  customerTaxId = '';
  municipalityCode = '3550308';
  serviceCode = '010101';
  issueDate = new Date().toISOString().slice(0, 10);
  taxRatePercent = 5;
  items: ItemDraft[] = [{ description: '', quantity: 1, unitPrice: 0 }];

  ngOnInit(): void {
    this.api.listClientes().subscribe({
      next: (res) => {
        this.clientesMap.clear();
        for (const c of res.items) {
          this.clientesMap.set(c.cnpj, c);
        }
        this.clienteOptions.set(
          res.items.map((c) => ({
            label: `${c.nome} (${c.cnpj.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')})`,
            value: c.cnpj,
          })),
        );
      },
      error: () => undefined,
    });
  }

  onClienteSelect(cnpj: string): void {
    const cliente = this.clientesMap.get(cnpj);
    if (cliente) {
      this.customerName = cliente.nome;
      this.customerTaxId = cliente.cnpj;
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
    this.saving.set(true);
    const normalizedDate = String(this.issueDate).slice(0, 10);

    this.api
      .createNota({
        customerName: this.customerName,
        customerTaxId: this.customerTaxId,
        municipalityCode: this.municipalityCode,
        serviceCode: this.serviceCode,
        issueDate: normalizedDate,
        taxRatePercent: Number(this.taxRatePercent) || 0,
        items: this.items.map((item) => ({
          description: item.description,
          quantity: Number(item.quantity) || 0,
          unitPrice: Number(item.unitPrice) || 0,
        })),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.notification.success('Rascunho criado com sucesso.');
          this.router.navigate(['/']);
        },
        error: (err) => {
          this.saving.set(false);
          this.notification.error(err?.error?.error ?? 'Erro ao salvar rascunho.');
        },
      });
  }

  voltar(): void {
    this.router.navigate(['/']);
  }

  formatCurrency(cents: number): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(cents / 100);
  }
}
