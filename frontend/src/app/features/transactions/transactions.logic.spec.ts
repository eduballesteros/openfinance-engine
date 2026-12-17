import { eur } from '../../core/money';
import { Transaction } from '../../data/models';
import { sampleMonthTransactions } from '../../data/sample/sample-data';
import {
  NO_FILTERS,
  UNCATEGORIZED,
  activeFilterCount,
  categoryOptions,
  filterTransactions,
  flowTotals,
  formatShortDate,
  normalize,
  parseMonthParam,
  shiftMonth,
  sortTransactions,
} from './transactions.logic';

function tx(id: string, date: string, description: string, minor: number, extra: Partial<Transaction> = {}): Transaction {
  return {
    id,
    accountId: 'ac-1',
    accountName: 'Cuenta nómina',
    bookingDate: date,
    importedAt: `${date}T08:00:00Z`,
    description,
    amount: eur(minor),
    categoryName: 'Supermercado',
    status: 'booked',
    ...extra,
  };
}

const txs = [
  tx('1', '2026-12-17', 'Mercadona', -6_432, { status: 'pending', accountId: 'ac-3' }),
  tx('2', '2026-12-17', 'Bizum recibido', 4_000, { categoryName: 'Ingresos' }),
  tx('3', '2026-12-15', 'Cafetería El Riojano', -840, { categoryName: 'Restaurantes' }),
  tx('4', '2026-12-15', 'Devolución Amazon', 2_999, { categoryName: null }),
  tx('5', '2026-12-14', 'Comisión de mantenimiento', 0, { categoryName: 'Comisiones' }),
];
const ids = (list: readonly Transaction[]) => list.map((t) => t.id);

describe('filterTransactions', () => {
  it('sin filtros devuelve todo en el mismo orden', () => {
    expect(ids(filterTransactions(txs, NO_FILTERS))).toEqual(['1', '2', '3', '4', '5']);
  });

  it('busca sin distinguir mayúsculas ni tildes', () => {
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, query: 'CAFETERIA' }))).toEqual(['3']);
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, query: 'devolucion' }))).toEqual(['4']);
  });

  it('filtra por cuenta, categoría y «Sin categoría»', () => {
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, accountId: 'ac-3' }))).toEqual(['1']);
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, category: 'Ingresos' }))).toEqual(['2']);
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, category: UNCATEGORIZED }))).toEqual(['4']);
  });

  it('separa entradas y salidas; el cero cuenta como salida', () => {
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, flow: 'in' }))).toEqual(['2', '4']);
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, flow: 'out' }))).toEqual(['1', '3', '5']);
  });

  it('filtra por estado y combina filtros', () => {
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, status: 'pending' }))).toEqual(['1']);
    expect(ids(filterTransactions(txs, { ...NO_FILTERS, status: 'booked', flow: 'in', query: 'bizum' }))).toEqual(['2']);
  });

  it('cuenta los filtros activos', () => {
    expect(activeFilterCount(NO_FILTERS)).toBe(0);
    expect(activeFilterCount({ ...NO_FILTERS, query: '  ' })).toBe(0);
    expect(activeFilterCount({ ...NO_FILTERS, query: 'a', flow: 'in', category: UNCATEGORIZED })).toBe(3);
  });
});

describe('sortTransactions', () => {
  it('por fecha, conservando el orden del banco dentro del mismo día', () => {
    expect(ids(sortTransactions(txs, 'date', 'descending'))).toEqual(['1', '2', '3', '4', '5']);
    expect(ids(sortTransactions(txs, 'date', 'ascending'))).toEqual(['5', '3', '4', '1', '2']);
  });

  it('por importe con signo: las mayores salidas al principio en ascendente', () => {
    expect(ids(sortTransactions(txs, 'amount', 'ascending'))).toEqual(['1', '3', '5', '4', '2']);
    expect(ids(sortTransactions(txs, 'amount', 'descending'))).toEqual(['2', '4', '5', '3', '1']);
  });

  it('por descripción con el orden alfabético español', () => {
    expect(ids(sortTransactions(txs, 'description', 'ascending'))).toEqual(['2', '3', '5', '4', '1']);
  });

  it('no modifica la lista original', () => {
    const copy = [...txs];
    sortTransactions(txs, 'amount', 'ascending');
    expect(txs).toEqual(copy);
  });
});

describe('flowTotals', () => {
  it('suma entradas y salidas por separado y calcula el neto', () => {
    const totals = flowTotals(txs);
    expect(totals.income.minor).toBe(6_999);
    expect(totals.expenses.minor).toBe(-7_272);
    expect(totals.net.minor).toBe(-273);
    expect(totals.count).toBe(5);
  });

  it('una lista vacía da ceros reales', () => {
    expect(flowTotals([])).toEqual({ income: eur(0), expenses: eur(0), net: eur(0), count: 0 });
  });
});

describe('categoryOptions', () => {
  it('ordena las categorías y detecta las que no tienen categoría', () => {
    expect(categoryOptions(txs)).toEqual({
      names: ['Comisiones', 'Ingresos', 'Restaurantes', 'Supermercado'],
      hasUncategorized: true,
    });
  });
});

describe('meses y fechas', () => {
  it('interpreta el parámetro de mes de la URL', () => {
    expect(parseMonthParam('2026-12')).toBe('2026-12-01');
    expect(parseMonthParam('2026-13')).toBeNull();
    expect(parseMonthParam('diciembre')).toBeNull();
    expect(parseMonthParam(undefined)).toBeNull();
  });

  it('avanza y retrocede meses cruzando el año', () => {
    expect(shiftMonth('2026-12-01', 1)).toBe('2027-01-01');
    expect(shiftMonth('2026-01-01', -1)).toBe('2025-12-01');
  });

  it('formatea la fecha corta sin punto', () => {
    expect(formatShortDate('2026-12-17')).toBe('17 dic');
  });

  it('normaliza texto para buscar', () => {
    expect(normalize('  Él Ñandú ')).toBe('el nandu');
  });
});

describe('sampleMonthTransactions', () => {
  const today = new Date(2026, 11, 17, 10, 30);

  it('el mes en curso no tiene movimientos futuros y termina con los recientes del Resumen', () => {
    const month = sampleMonthTransactions('2026-12-01', today);
    expect(month.every((t) => t.bookingDate <= '2026-12-17')).toBe(true);
    expect(month[0].description).toBe('Mercadona');
    expect(month[0].status).toBe('pending');
  });

  it('un mes pasado está completo y ordenado del más reciente al más antiguo', () => {
    const month = sampleMonthTransactions('2026-11-01', today);
    expect(month.length).toBe(26);
    const dates = month.map((t) => t.bookingDate);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(month.every((t) => t.bookingDate.startsWith('2026-11'))).toBe(true);
  });

  it('no hay datos de meses futuros ni fuera del historial', () => {
    expect(sampleMonthTransactions('2027-01-01', today)).toEqual([]);
    expect(sampleMonthTransactions('2025-11-01', today)).toEqual([]);
  });
});
