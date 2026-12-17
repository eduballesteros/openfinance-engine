import { IsoDate, parseIsoDate, toIsoDate } from '../../core/clock';
import { LOCALE, Money, eur } from '../../core/money';
import { Transaction } from '../../data/models';

/** Lógica pura de la pantalla Movimientos: sin Angular, fácil de probar. */

export type FlowFilter = 'all' | 'in' | 'out';
export type StatusFilter = 'all' | 'pending' | 'booked';
export type SortKey = 'date' | 'description' | 'amount';
export type SortDirection = 'ascending' | 'descending';

/** Valor del filtro de categoría para los movimientos sin categoría. */
export const UNCATEGORIZED = 'sin-categoria';

export interface TransactionFilters {
  readonly query: string;
  readonly accountId: string | null;
  /** Nombre de la categoría, o `UNCATEGORIZED`. */
  readonly category: string | null;
  readonly flow: FlowFilter;
  readonly status: StatusFilter;
}

export const NO_FILTERS: TransactionFilters = { query: '', accountId: null, category: null, flow: 'all', status: 'all' };

/** Minúsculas y sin tildes: «Cafetería» coincide con «cafeteria». */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase(LOCALE).trim();
}

export function filterTransactions(txs: readonly Transaction[], f: TransactionFilters): Transaction[] {
  const query = normalize(f.query);
  return txs.filter(
    (tx) =>
      (query === '' || normalize(tx.description).includes(query)) &&
      (f.accountId === null || tx.accountId === f.accountId) &&
      (f.category === null ||
        (f.category === UNCATEGORIZED ? tx.categoryName === null : tx.categoryName === f.category)) &&
      // Un importe de 0,00 € (p. ej. una comisión no cobrada) cuenta como salida.
      (f.flow === 'all' || (f.flow === 'in' ? tx.amount.minor > 0 : tx.amount.minor <= 0)) &&
      (f.status === 'all' || tx.status === f.status),
  );
}

export function activeFilterCount(f: TransactionFilters): number {
  return [f.query.trim() !== '', f.accountId !== null, f.category !== null, f.flow !== 'all', f.status !== 'all'].filter(
    Boolean,
  ).length;
}

const collator = new Intl.Collator(LOCALE, { numeric: true, sensitivity: 'base' });

/** Ordenación estable: a igualdad, se conserva el orden recibido (el del banco). */
export function sortTransactions(txs: readonly Transaction[], key: SortKey, direction: SortDirection): Transaction[] {
  const factor = direction === 'ascending' ? 1 : -1;
  const compare: Record<SortKey, (a: Transaction, b: Transaction) => number> = {
    date: (a, b) => a.bookingDate.localeCompare(b.bookingDate),
    description: (a, b) => collator.compare(a.description, b.description),
    amount: (a, b) => a.amount.minor - b.amount.minor,
  };
  return txs
    .map((tx, index) => ({ tx, index }))
    .sort((a, b) => factor * compare[key](a.tx, b.tx) || a.index - b.index)
    .map(({ tx }) => tx);
}

/**
 * Dirección con la que empieza cada columna: lo más útil primero en una revisión del mes.
 * Fecha: lo más reciente. Importe: las mayores salidas (importe con signo, ascendente). Descripción: de la A a la Z.
 */
export const DEFAULT_DIRECTION: Record<SortKey, SortDirection> = {
  date: 'descending',
  description: 'ascending',
  amount: 'ascending',
};

export interface FlowTotals {
  /** Entradas, en positivo. */
  readonly income: Money;
  /** Salidas, en negativo. */
  readonly expenses: Money;
  readonly net: Money;
  readonly count: number;
}

export function flowTotals(txs: readonly Transaction[]): FlowTotals {
  let income = 0;
  let expenses = 0;
  for (const tx of txs) {
    if (tx.amount.minor > 0) {
      income += tx.amount.minor;
    } else {
      expenses += tx.amount.minor;
    }
  }
  return { income: eur(income), expenses: eur(expenses), net: eur(income + expenses), count: txs.length };
}

/** Categorías presentes en el mes, por orden alfabético; «Sin categoría» se ofrece aparte. */
export function categoryOptions(txs: readonly Transaction[]): { names: string[]; hasUncategorized: boolean } {
  const names = new Set<string>();
  let hasUncategorized = false;
  for (const tx of txs) {
    if (tx.categoryName === null) {
      hasUncategorized = true;
    } else {
      names.add(tx.categoryName);
    }
  }
  return { names: [...names].sort(collator.compare), hasUncategorized };
}

/** `2026-12` → `2026-12-01`; `null` si no es un mes válido. */
export function parseMonthParam(value: string | null | undefined): IsoDate | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value ?? '');
  return match ? `${match[1]}-${match[2]}-01` : null;
}

/** `2026-12-01` → `2026-12` */
export function toMonthParam(month: IsoDate): string {
  return month.slice(0, 7);
}

export function shiftMonth(month: IsoDate, delta: number): IsoDate {
  const date = parseIsoDate(month);
  return toIsoDate(new Date(date.getFullYear(), date.getMonth() + delta, 1));
}

const shortDate = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' });

/** `17 dic` — fecha compacta para la columna de la tabla. */
export function formatShortDate(iso: IsoDate): string {
  return shortDate.format(parseIsoDate(iso)).replace(/\./g, '');
}

/** Valores de la URL (en español) ↔ valores internos. */
export const FLOW_PARAM: Record<string, FlowFilter> = { entradas: 'in', salidas: 'out' };
export const STATUS_PARAM: Record<string, StatusFilter> = { pendientes: 'pending', contabilizados: 'booked' };
export const SORT_PARAM: Record<string, SortKey> = { fecha: 'date', descripcion: 'description', importe: 'amount' };
export const DIRECTION_PARAM: Record<string, SortDirection> = { asc: 'ascending', desc: 'descending' };

export function paramFor<T extends string>(map: Record<string, T>, value: T): string | null {
  return Object.entries(map).find(([, v]) => v === value)?.[0] ?? null;
}
