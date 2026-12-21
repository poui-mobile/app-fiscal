import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PoMenuItem, PoMenuModule, PoToolbarModule } from '@po-ui/ng-components';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, PoToolbarModule, PoMenuModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly menus: PoMenuItem[] = [
    {
      label: 'Notas de Serviço',
      icon: 'an an-file-text',
      shortLabel: 'Notas',
      subItems: [
        { label: 'Emitidas', link: '/emitidas', shortLabel: 'Emitidas' },
        { label: 'Recebidas', link: '/recebidas', shortLabel: 'Recebidas' },
      ],
    },
    { label: 'Nova Nota', link: '/nova', icon: 'an an-plus-circle', shortLabel: 'Nova' },
    { label: 'Clientes', link: '/clientes', icon: 'an an-users', shortLabel: 'Clientes' },
    {
      label: 'Configuração NFS-e',
      link: '/configuracao',
      icon: 'an an-gear',
      shortLabel: 'Config',
    },
  ];
}
