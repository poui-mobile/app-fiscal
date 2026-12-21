import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export type NfseEnvironmentName = 'homologacao' | 'producao';
export type DocumentStatus = 'rascunho' | 'emitida' | 'cancelada';

export interface NfseEnvironment {
  name: NfseEnvironmentName;
  label: string;
  isProduction: boolean;
  sefinBaseUrl: string;
  adnBaseUrl: string;
}

export interface CertificadoStatus {
  configurado: boolean;
  origem: 'env' | 'banco' | 'nenhum';
  nomeArquivo: string | null;
  atualizadoEm: string | null;
}

export interface ApiConfigResponse {
  ambienteAtivo: NfseEnvironment;
  ambientes: NfseEnvironment[];
  storageMode: 'supabase' | 'local';
  certificadoConfigurado: boolean;
  certificado?: CertificadoStatus;
  municipioPadrao?: string;
}

export interface FiscalItem {
  description: string;
  quantity: number;
  unitPriceCents: number;
}

export interface Cliente {
  cnpj: string;
  nome: string;
  createdAt: string;
  updatedAt: string;
}

export interface FiscalDocument {
  id: string;
  number: number;
  serie?: string;
  environment: NfseEnvironmentName;
  customerName: string;
  customerTaxId: string;
  clienteCnpj: string | null;
  municipalityCode: string;
  serviceCode: string;
  serviceDescription?: string | null;
  customerPostalCode?: string | null;
  customerStreet?: string | null;
  customerNumber?: string | null;
  customerDistrict?: string | null;
  customerMunicipalityCode?: string | null;
  issueDate: string;
  items: FiscalItem[];
  taxRatePercent: number;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  status: DocumentStatus;
  chaveAcesso: string | null;
  protocolo: string | null;
  modoSimulado: boolean;
  motivoCancelamento: string | null;
  xmlTransmissao: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CodigoTributacaoNacional {
  codigo: string;
  item: string;
  subitem: string;
  desdobro: string;
  descricao: string;
}

export interface CreateDocumentPayload {
  number?: number;
  serie?: string;
  customerName: string;
  customerTaxId: string;
  municipalityCode: string;
  serviceCode: string;
  serviceDescription?: string;
  customerPostalCode?: string;
  customerStreet?: string;
  customerNumber?: string;
  customerDistrict?: string;
  customerMunicipalityCode?: string;
  issueDate: string;
  taxRatePercent: number;
  items: { description: string; quantity: number; unitPrice: number }[];
}

@Injectable({ providedIn: 'root' })
export class FiscalApiService {
  private readonly http = inject(HttpClient);

  getConfig(): Observable<ApiConfigResponse> {
    return this.http.get<ApiConfigResponse>('/api/config');
  }

  setEnvironment(
    ambiente: NfseEnvironmentName,
    confirmarProducao: boolean,
  ): Observable<{ ok: boolean; ambienteAtivo: NfseEnvironment }> {
    return this.http.put<{ ok: boolean; ambienteAtivo: NfseEnvironment }>(
      '/api/config/ambiente',
      { ambiente, confirmarProducao },
    );
  }

  salvarCertificado(payload: {
    pfxBase64: string;
    senha: string;
    nomeArquivo?: string;
  }): Observable<{ ok: boolean } & CertificadoStatus> {
    return this.http.post<{ ok: boolean } & CertificadoStatus>(
      '/api/config/certificado',
      payload,
    );
  }

  removerCertificado(): Observable<{ ok: boolean } & CertificadoStatus> {
    return this.http.delete<{ ok: boolean } & CertificadoStatus>(
      '/api/config/certificado',
    );
  }

  setMunicipioPadrao(
    codigoMunicipio: string,
  ): Observable<{ ok: boolean; municipioPadrao: string }> {
    return this.http.put<{ ok: boolean; municipioPadrao: string }>(
      '/api/config/municipio',
      { codigoMunicipio },
    );
  }

  listNotas(status?: string, search?: string): Observable<{ items: FiscalDocument[]; total: number }> {
    const params: Record<string, string> = {};
    if (status && status !== 'todas') params['status'] = status;
    if (search?.trim()) params['search'] = search.trim();
    return this.http.get<{ items: FiscalDocument[]; total: number }>('/api/notas', { params });
  }

  createNota(payload: CreateDocumentPayload): Observable<{ ok: boolean; item: FiscalDocument }> {
    return this.http.post<{ ok: boolean; item: FiscalDocument }>('/api/notas', payload);
  }

  emitirNota(id: string): Observable<{ ok: boolean; item: FiscalDocument }> {
    return this.http.post<{ ok: boolean; item: FiscalDocument }>(`/api/notas/${id}/emitir`, {});
  }

  cancelarNota(
    id: string,
    justificativa: string,
  ): Observable<{ ok: boolean; item: FiscalDocument }> {
    return this.http.post<{ ok: boolean; item: FiscalDocument }>(
      `/api/notas/${id}/cancelar`,
      { justificativa },
    );
  }

  excluirNota(id: string): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`/api/notas/${id}`);
  }

  listCodigosTributacao(
    search?: string,
  ): Observable<{ items: CodigoTributacaoNacional[]; total: number }> {
    const params: Record<string, string> = {};
    if (search?.trim()) params['search'] = search.trim();
    return this.http.get<{ items: CodigoTributacaoNacional[]; total: number }>(
      '/api/nfse/codigos-tributacao',
      { params },
    );
  }

  getCodigoTributacao(
    codigo: string,
  ): Observable<{ ok: boolean; item: CodigoTributacaoNacional }> {
    return this.http.get<{ ok: boolean; item: CodigoTributacaoNacional }>(
      `/api/nfse/codigos-tributacao/${codigo}`,
    );
  }

  consultarParametrosMunicipais(codigoMunicipio: string): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`/api/nfse/parametros/${codigoMunicipio}`);
  }

  listClientes(search?: string): Observable<{ items: Cliente[]; total: number }> {
    const params: Record<string, string> = {};
    if (search?.trim()) params['search'] = search.trim();
    return this.http.get<{ items: Cliente[]; total: number }>('/api/clientes', { params });
  }

  getCliente(cnpj: string): Observable<{ item: Cliente }> {
    return this.http.get<{ item: Cliente }>(`/api/clientes/${cnpj}`);
  }

  createCliente(payload: { cnpj: string; nome: string }): Observable<{ ok: boolean; item: Cliente }> {
    return this.http.post<{ ok: boolean; item: Cliente }>('/api/clientes', payload);
  }

  updateCliente(cnpj: string, nome: string): Observable<{ ok: boolean; item: Cliente }> {
    return this.http.put<{ ok: boolean; item: Cliente }>(`/api/clientes/${cnpj}`, { nome });
  }

  deleteCliente(cnpj: string): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`/api/clientes/${cnpj}`);
  }
}
