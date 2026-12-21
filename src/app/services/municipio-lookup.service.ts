import { inject, Injectable } from '@angular/core';
import {
  PoLookupFilter,
  PoLookupFilteredItemsParams,
  PoLookupResponseApi,
} from '@po-ui/ng-components';
import { map, Observable } from 'rxjs';

import { FiscalApiService, MunicipioIbge } from './fiscal-api.service';

export interface MunicipioLookupItem extends MunicipioIbge {
  label: string;
}

@Injectable({ providedIn: 'root' })
export class MunicipioLookupService implements PoLookupFilter {
  private readonly api = inject(FiscalApiService);

  getFilteredItems(params: PoLookupFilteredItemsParams): Observable<PoLookupResponseApi> {
    return this.api.listMunicipios(params.filter, params.page, params.pageSize).pipe(
      map((res) => ({
        items: res.items.map((item) => this.toLookupItem(item)),
        hasNext: res.hasNext,
      })),
    );
  }

  getObjectByValue(value: string): Observable<MunicipioLookupItem> {
    const digits = String(value ?? '').replace(/\D/g, '');
    return this.api.getMunicipio(digits).pipe(map((res) => this.toLookupItem(res.item)));
  }

  private toLookupItem(item: MunicipioIbge): MunicipioLookupItem {
    return {
      ...item,
      label: `${item.nome}/${item.uf} (${item.codigo})`,
    };
  }
}
