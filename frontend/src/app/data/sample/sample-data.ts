/**
 * ⚠️ DATOS DE EJEMPLO — no proceden de ningún banco ni del backend.
 * Las fechas se calculan a partir de "hoy" para que la interfaz siempre parezca actual.
 */
import { IsoDate, addDays, toIsoDate } from '../../core/clock';
import { eur } from '../../core/money';
import { AccountsOverview, CategoryBreakdown, MonthSummary, Transaction } from '../models';

export function sampleAccounts(today: Date): AccountsOverview {
  const at = (daysAgo: number, hour: number, minute: number) => {
    const d = addDays(today, -daysAgo);
    d.setHours(hour, minute);
    return d.toISOString();
  };
  const minutesAgo = (minutes: number) => new Date(today.getTime() - minutes * 60_000).toISOString();

  return {
    connections: [
      { id: 'cx-caixabank', bankName: 'CaixaBank', logoUrl: null, status: 'expiring', validUntil: toIsoDate(addDays(today, 6)), lastSyncedAt: minutesAgo(14) },
      { id: 'cx-ing', bankName: 'ING', logoUrl: null, status: 'active', validUntil: toIsoDate(addDays(today, 142)), lastSyncedAt: minutesAgo(14) },
      { id: 'cx-revolut', bankName: 'Revolut', logoUrl: null, status: 'error', validUntil: toIsoDate(addDays(today, 60)), lastSyncedAt: at(3, 9, 12) },
    ],
    accounts: [
      { id: 'ac-1', connectionId: 'cx-caixabank', bankName: 'CaixaBank', name: 'Cuenta nómina', lastDigits: '4821', kind: 'current', balance: eur(348_217), shared: false },
      { id: 'ac-2', connectionId: 'cx-caixabank', bankName: 'CaixaBank', name: 'Tarjeta de crédito', lastDigits: '0937', kind: 'card', balance: eur(-41_260), shared: false },
      { id: 'ac-3', connectionId: 'cx-ing', bankName: 'ING', name: 'Cuenta conjunta', lastDigits: '7702', kind: 'current', balance: eur(120_533), shared: true },
      { id: 'ac-4', connectionId: 'cx-ing', bankName: 'ING', name: 'Cuenta Naranja', lastDigits: '1150', kind: 'savings', balance: eur(1_264_000), shared: false },
      { id: 'ac-5', connectionId: 'cx-revolut', bankName: 'Revolut', name: 'Depósito ahorro', lastDigits: '3391', kind: 'savings', balance: null, shared: false },
    ],
  };
}

export function sampleMonthSummary(month: IsoDate): MonthSummary {
  return {
    month,
    current: { income: eur(289_000), expenses: eur(173_485) },
    previous: { income: eur(265_000), expenses: eur(191_240) },
  };
}

export function sampleCategoryBreakdown(month: IsoDate): CategoryBreakdown {
  return {
    month,
    items: [
      { categoryId: 'housing', name: 'Vivienda', amount: eur(85_000) },
      { categoryId: 'groceries', name: 'Supermercado', amount: eur(31_248) },
      { categoryId: 'eating-out', name: 'Restaurantes', amount: eur(14_690) },
      { categoryId: 'transport', name: 'Transporte', amount: eur(9_835) },
      { categoryId: 'subscriptions', name: 'Suscripciones', amount: eur(5_297) },
      { categoryId: null, name: 'Sin categoría', amount: eur(27_415) },
    ],
  };
}

export function sampleTransactions(today: Date): Transaction[] {
  const day = (daysAgo: number) => toIsoDate(addDays(today, -daysAgo));
  const tx = (
    id: string,
    daysAgo: number,
    description: string,
    minor: number,
    categoryName: string | null,
    accountId: string,
    accountName: string,
    status: Transaction['status'] = 'booked',
  ): Transaction => ({
    id,
    accountId,
    accountName,
    bookingDate: day(daysAgo),
    // El banco lo comparte unas horas después de la operación.
    importedAt: new Date(today.getTime() - (daysAgo * 24 + 2) * 3_600_000).toISOString(),
    description,
    amount: eur(minor),
    categoryName,
    status,
  });

  return [
    tx('tx-01', 0, 'Mercadona', -6_432, 'Supermercado', 'ac-3', 'Cuenta conjunta', 'pending'),
    tx('tx-02', 0, 'Bizum recibido', 4_000, 'Ingresos', 'ac-1', 'Cuenta nómina'),
    tx('tx-03', 1, 'Renfe Cercanías', -1_240, 'Transporte', 'ac-2', 'Tarjeta de crédito'),
    tx('tx-04', 1, 'Spotify', -1_099, 'Suscripciones', 'ac-2', 'Tarjeta de crédito'),
    tx('tx-05', 2, 'Bar La Esquina', -2_350, 'Restaurantes', 'ac-2', 'Tarjeta de crédito'),
    tx('tx-10', 2, 'Comisión de mantenimiento', 0, 'Comisiones', 'ac-1', 'Cuenta nómina'),
    tx('tx-06', 2, 'Devolución Amazon', 2_999, null, 'ac-2', 'Tarjeta de crédito'),
    tx('tx-07', 4, 'Alquiler', -85_000, 'Vivienda', 'ac-3', 'Cuenta conjunta'),
    tx('tx-08', 4, 'Traspaso a Cuenta Naranja', -20_000, null, 'ac-1', 'Cuenta nómina'),
    tx('tx-09', 5, 'Nómina', 265_000, 'Ingresos', 'ac-1', 'Cuenta nómina'),
    tx('tx-11', 6, 'Farmacia', -1_845, 'Salud', 'ac-3', 'Cuenta conjunta'),
  ];
}

/** Meses hacia atrás con historial de ejemplo (los bancos comparten un historial limitado). */
export const SAMPLE_HISTORY_MONTHS = 12;

type Template = readonly [day: number, description: string, minor: number, category: string | null, accountId: string, variable?: boolean];

const ACCOUNT_NAMES: Record<string, string> = {
  'ac-1': 'Cuenta nómina',
  'ac-2': 'Tarjeta de crédito',
  'ac-3': 'Cuenta conjunta',
  'ac-4': 'Cuenta Naranja',
};

/** Un mes típico: recibos fijos, compras que varían de un mes a otro, nómina y traspasos entre cuentas propias. */
const MONTH_TEMPLATE: readonly Template[] = [
  [1, 'Alquiler', -85_000, 'Vivienda', 'ac-3'],
  [2, 'Netflix', -1_299, 'Suscripciones', 'ac-2'],
  [3, 'Mercadona', -5_874, 'Supermercado', 'ac-3', true],
  [5, 'Iberdrola', -6_420, 'Vivienda', 'ac-3', true],
  [6, 'Abono transporte Consorcio', -5_460, 'Transporte', 'ac-1'],
  [8, 'Casa Lucio', -4_850, 'Restaurantes', 'ac-2', true],
  [9, 'Lidl', -3_215, 'Supermercado', 'ac-3', true],
  [10, 'Movistar fibra y móvil', -4_990, 'Suscripciones', 'ac-1'],
  [11, 'Farmacia Ortega', -1_265, 'Salud', 'ac-3', true],
  [12, 'Bizum de Laura', 2_500, 'Ingresos', 'ac-1'],
  [14, 'Repsol', -6_012, 'Transporte', 'ac-2', true],
  [15, 'Mercadona', -7_140, 'Supermercado', 'ac-3', true],
  [16, 'Spotify', -1_099, 'Suscripciones', 'ac-2'],
  [17, 'Cafetería El Riojano', -840, 'Restaurantes', 'ac-2', true],
  [18, 'Amazon', -3_999, null, 'ac-2', true],
  [19, 'Renfe Cercanías', -1_240, 'Transporte', 'ac-2'],
  [20, 'Traspaso a Cuenta Naranja', -20_000, null, 'ac-1'],
  [20, 'Traspaso desde Cuenta nómina', 20_000, null, 'ac-4'],
  [22, 'Carrefour', -6_533, 'Supermercado', 'ac-3', true],
  [23, 'Gimnasio Holmes Place', -3_990, 'Salud', 'ac-1'],
  [24, 'Comisión de mantenimiento', 0, 'Comisiones', 'ac-1'],
  [25, 'Bar La Esquina', -2_350, 'Restaurantes', 'ac-2', true],
  [26, 'Devolución Amazon', 2_999, null, 'ac-2'],
  [28, 'Nómina', 265_000, 'Ingresos', 'ac-1'],
  [29, 'Intereses Cuenta Naranja', 1_053, 'Ingresos', 'ac-4', true],
  [30, 'Mercadona', -4_980, 'Supermercado', 'ac-3', true],
];

/**
 * Movimientos de ejemplo de un mes completo, del más reciente al más antiguo.
 * En el mes en curso, la última semana coincide con los movimientos recientes del Resumen.
 */
export function sampleMonthTransactions(month: IsoDate, today: Date): Transaction[] {
  const [year, monthNumber] = month.split('-').map(Number);
  const monthIndex = year * 12 + (monthNumber - 1);
  const todayIndex = today.getFullYear() * 12 + today.getMonth();
  if (monthIndex > todayIndex || monthIndex < todayIndex - SAMPLE_HISTORY_MONTHS) {
    return [];
  }
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const isCurrent = monthIndex === todayIndex;
  // La última semana del mes en curso la aportan los movimientos recientes del Resumen.
  const lastTemplateDay = isCurrent ? today.getDate() - 7 : daysInMonth;

  const generated = MONTH_TEMPLATE.map(([day, description, minor, categoryName, accountId, variable], i): Transaction => {
    const bookingDay = Math.min(day, daysInMonth);
    const bookingDate = toIsoDate(new Date(year, monthNumber - 1, bookingDay));
    // Variación estable de ±5 % por mes en los gastos que no son fijos.
    const factor = variable ? 1 + (((monthIndex * 7 + i * 3) % 11) - 5) / 100 : 1;
    const imported = new Date(year, monthNumber - 1, bookingDay + 1, 7, 30);
    return {
      id: `tx-${month.slice(0, 7)}-${String(i).padStart(2, '0')}`,
      accountId,
      accountName: ACCOUNT_NAMES[accountId],
      bookingDate,
      importedAt: imported.toISOString(),
      description,
      amount: eur(minor * factor),
      categoryName,
      status: 'booked',
    };
  }).filter((tx, i) => Math.min(MONTH_TEMPLATE[i][0], daysInMonth) <= lastTemplateDay);

  const recent = isCurrent ? sampleTransactions(today).filter((tx) => tx.bookingDate.startsWith(month.slice(0, 7))) : [];

  return [...recent, ...generated].sort((a, b) => b.bookingDate.localeCompare(a.bookingDate));
}
