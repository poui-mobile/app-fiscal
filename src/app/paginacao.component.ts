import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PoButtonModule, PoFieldModule } from '@po-ui/ng-components';

@Component({
  selector: 'app-paginacao',
  standalone: true,
  imports: [FormsModule, PoButtonModule, PoFieldModule],
  template: `
    <div class="po-row po-mt-2">
      <div class="po-md-4 po-sm-12">
        <p class="po-font-text">
          Exibindo de <strong>{{ from }}</strong> até <strong>{{ to }}</strong>
          de <strong>{{ total }}</strong> registros
        </p>
        <p class="po-font-text-small">Página {{ page }} de {{ totalPages }}</p>
      </div>
      <div class="po-md-8 po-sm-12 po-text-right">
        <po-button
          p-label="Primeira"
          p-kind="secondary"
          [p-disabled]="page <= 1 || loading"
          (p-click)="ir(1)"
        />
        <po-button
          class="po-ml-1"
          p-label="Anterior"
          p-kind="secondary"
          [p-disabled]="page <= 1 || loading"
          (p-click)="ir(page - 1)"
        />
        <po-input
          class="pagina-destino"
          name="paginaDestino"
          p-label="Página"
          p-placeholder="Nº"
          [(ngModel)]="paginaDestino"
        />
        <po-button
          class="po-ml-1"
          p-label="Ir até a página"
          p-kind="secondary"
          [p-disabled]="loading || totalPages < 1"
          (p-click)="irDigitada()"
        />
        <po-button
          class="po-ml-1"
          p-label="Próxima"
          p-kind="secondary"
          [p-disabled]="page >= totalPages || loading"
          (p-click)="ir(page + 1)"
        />
        <po-button
          class="po-ml-1"
          p-label="Última"
          p-kind="secondary"
          [p-disabled]="page >= totalPages || loading"
          (p-click)="ir(totalPages)"
        />
      </div>
    </div>
  `,
  styles: [
    `
      .pagina-destino {
        display: inline-block;
        width: 88px;
        margin-left: 8px;
        text-align: left;
        vertical-align: middle;
      }
    `,
  ],
})
export class PaginacaoComponent implements OnChanges {
  @Input() from = 0;
  @Input() to = 0;
  @Input() total = 0;
  @Input() page = 1;
  @Input() totalPages = 1;
  @Input() loading = false;
  @Output() pageChange = new EventEmitter<number>();

  paginaDestino = '1';

  ngOnChanges(): void {
    this.paginaDestino = String(this.page || 1);
  }

  ir(page: number): void {
    if (this.loading) return;
    const destino = Math.min(Math.max(page, 1), this.totalPages || 1);
    if (destino === this.page) return;
    this.pageChange.emit(destino);
  }

  irDigitada(): void {
    const destino = Number(String(this.paginaDestino).replace(/\D/g, ''));
    if (!Number.isInteger(destino) || destino < 1) {
      this.paginaDestino = String(this.page);
      return;
    }
    this.ir(destino);
  }
}
