import { Routes } from '@angular/router';

import { ClientesComponent } from './pages/clientes/clientes.component';
import { ConfiguracaoComponent } from './pages/configuracao/configuracao.component';
import { NotasComponent } from './pages/notas/notas.component';
import { NovaNotaComponent } from './pages/nova-nota/nova-nota.component';
import { RecebidasComponent } from './pages/recebidas/recebidas.component';

export const routes: Routes = [
  { path: '', redirectTo: 'emitidas', pathMatch: 'full' },
  { path: 'emitidas', component: NotasComponent },
  { path: 'recebidas', component: RecebidasComponent },
  { path: 'nova', component: NovaNotaComponent },
  { path: 'clientes', component: ClientesComponent },
  { path: 'configuracao', component: ConfiguracaoComponent },
  { path: '**', redirectTo: 'emitidas' },
];
