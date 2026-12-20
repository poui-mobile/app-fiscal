import { Routes } from '@angular/router';

import { ConfiguracaoComponent } from './pages/configuracao/configuracao.component';
import { NotasComponent } from './pages/notas/notas.component';
import { NovaNotaComponent } from './pages/nova-nota/nova-nota.component';

export const routes: Routes = [
  { path: '', component: NotasComponent },
  { path: 'nova', component: NovaNotaComponent },
  { path: 'configuracao', component: ConfiguracaoComponent },
  { path: '**', redirectTo: '' },
];
