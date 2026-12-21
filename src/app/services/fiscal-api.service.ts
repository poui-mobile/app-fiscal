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
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  bairro: string | null;
  municipio: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClientePayload {
  cnpj: string;
  nome: string;
  cep: string;
  logradouro: string;
  numero: string;
  bairro: string;
  municipio: string;
}

export interface MunicipioIbge {
  codigo: string;
  nome: string;
  uf: string;
  ufNome: string;
}

export interface NotaRecebida {
  nsu: number;
  chaveAcesso: string;
  numero: string;
  dataEmissao: string;
  prestadorNome: string;
  prestadorDocumento: string;
  valor: number;
  status: 'recebida' | 'cancelada';
  xml: string;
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
  xmlRetorno: string | null;
  erroTransmissao: string | null;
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

  carregarNotasEmitidas(): Observable<{
    ok: boolean;
    ambiente: NfseEnvironmentName;
    documentoCertificado: string;
    lidas: number;
    inseridas: number;
    ignoradas: number;
    ultimoNsu: number;
    truncado: boolean;
  }> {
    return this.http.post<{
      ok: boolean;
      ambiente: NfseEnvironmentName;
      documentoCertificado: string;
      lidas: number;
      inseridas: number;
      ignoradas: number;
      ultimoNsu: number;
      truncado: boolean;
    }>('/api/notas/carregar-api', {});
  }

  listNotasRecebidas(): Observable<{
    ok: boolean;
    documentoCertificado: string;
    ambiente: NfseEnvironmentName;
    ultimoNsu: number;
    truncado: boolean;
    items: NotaRecebida[];
  }> {
    return this.http.get<{
      ok: boolean;
      documentoCertificado: string;
      ambiente: NfseEnvironmentName;
      ultimoNsu: number;
      truncado: boolean;
      items: NotaRecebida[];
    }>('/api/notas/recebidas');
  }

  listNotas(
    status?: string,
    search?: string,
    page?: number,
    pageSize?: number,
    filters?: { dataInicial?: string; dataFinal?: string; ordenacao?: string },
  ): Observable<{
    items: FiscalDocument[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    from: number;
    to: number;
    summary?: {
      emitidas: number;
      rascunhos: number;
      canceladas: number;
      totalEmitidoCents: number;
    };
  }> {
    const params: Record<string, string> = {};
    if (status && status !== 'todas') params['status'] = status;
    if (search?.trim()) params['search'] = search.trim();
    if (page) params['page'] = String(page);
    if (pageSize) params['pageSize'] = String(pageSize);
    if (filters?.dataInicial) params['dataInicial'] = filters.dataInicial;
    if (filters?.dataFinal) params['dataFinal'] = filters.dataFinal;
    if (filters?.ordenacao) params['ordenacao'] = filters.ordenacao;
    return this.http.get<{
      items: FiscalDocument[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
      from: number;
      to: number;
      summary?: {
        emitidas: number;
        rascunhos: number;
        canceladas: number;
        totalEmitidoCents: number;
      };
    }>('/api/notas', { params });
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

  imprimirDanfse(id: string, situacao: 0 | 1 | 2): Observable<Blob> {
    return this.http.get(`/api/notas/${id}/danfse`, {
      params: { situacao: String(situacao) },
      responseType: 'blob',
    });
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

  listMunicipios(
    search?: string,
    page = 1,
    pageSize = 20,
  ): Observable<{ items: MunicipioIbge[]; total: number; hasNext: boolean }> {
    const params: Record<string, string> = {
      page: String(page || 1),
      pageSize: String(pageSize || 20),
    };
    if (search?.trim()) params['search'] = search.trim();
    return this.http.get<{ items: MunicipioIbge[]; total: number; hasNext: boolean }>(
      '/api/nfse/municipios',
      { params },
    );
  }

  getMunicipio(codigo: string): Observable<{ ok: boolean; item: MunicipioIbge }> {
    return this.http.get<{ ok: boolean; item: MunicipioIbge }>(
      `/api/nfse/municipios/${codigo}`,
    );
  }

  consultarParametrosMunicipais(codigoMunicipio: string): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`/api/nfse/parametros/${codigoMunicipio}`);
  }

  listClientes(
    search?: string,
    page?: number,
    pageSize?: number,
  ): Observable<{
    items: Cliente[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    from: number;
    to: number;
  }> {
    const params: Record<string, string> = {};
    if (search?.trim()) params['search'] = search.trim();
    if (page) params['page'] = String(page);
    if (pageSize) params['pageSize'] = String(pageSize);
    return this.http.get<{
      items: Cliente[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
      from: number;
      to: number;
    }>('/api/clientes', { params });
  }

  getCliente(cnpj: string): Observable<{ item: Cliente }> {
    return this.http.get<{ item: Cliente }>(`/api/clientes/${cnpj}`);
  }

  createCliente(payload: ClientePayload): Observable<{ ok: boolean; item: Cliente }> {
    return this.http.post<{ ok: boolean; item: Cliente }>('/api/clientes', payload);
  }

  updateCliente(
    cnpj: string,
    payload: Omit<ClientePayload, 'cnpj'>,
  ): Observable<{ ok: boolean; item: Cliente }> {
    return this.http.put<{ ok: boolean; item: Cliente }>(`/api/clientes/${cnpj}`, payload);
  }

  deleteCliente(cnpj: string): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`/api/clientes/${cnpj}`);
  }
}
