/** Tamanhos máximos do leiaute NFS-e Nacional (XSD 1.01). */
export const FIELD_LIMITS = {
  cpfCnpjFormatado: 18,
  nome: 300,
  cep: 9,
  logradouro: 255,
  numero: 60,
  bairro: 60,
  serie: 5,
  descricaoServico: 2000,
  descricaoItem: 2000,
} as const;
