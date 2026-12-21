export type OrdenacaoNotas = 'emissao_numero' | 'numero';

export const ORDENACAO_OPTIONS = [
  { label: 'Emissão e número da nota', value: 'emissao_numero' },
  { label: 'Número da nota', value: 'numero' },
];

export function toIsoDate(value: unknown): string {
  if (!value) return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  const text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const br = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  return '';
}

export function numeroNota(value: string | number | null | undefined): number {
  const digits = String(value ?? '').replace(/\D/g, '');
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function ordenarPorEmissaoENumero<T>(
  items: T[],
  ordenacao: OrdenacaoNotas,
  data: (item: T) => string,
  numero: (item: T) => string | number,
): T[] {
  return [...items].sort((a, b) => {
    if (ordenacao === 'emissao_numero') {
      const dataA = data(a) || '';
      const dataB = data(b) || '';
      if (dataA !== dataB) return dataB.localeCompare(dataA);
    }
    return numeroNota(numero(b)) - numeroNota(numero(a));
  });
}

export function dentroDoPeriodo(data: string, dataInicial: string, dataFinal: string): boolean {
  if (!dataInicial && !dataFinal) return true;
  if (!data) return false;
  if (dataInicial && data < dataInicial) return false;
  if (dataFinal && data > dataFinal) return false;
  return true;
}
