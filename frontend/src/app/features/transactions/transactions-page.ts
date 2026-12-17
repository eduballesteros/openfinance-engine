import { Component, computed, effect, inject, input, resource, signal, untracked } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CLOCK, IsoDate, parseIsoDate } from '../../core/clock';
import { formatDayHeading, formatLongDate, formatMonthYear } from '../../core/dates';
import { toLoadable } from '../../core/loadable';
import { formatMoney } from '../../core/money';
import { FinanceApi } from '../../data/finance-api';
import { Account, Transaction } from '../../data/models';
import { BlockEmptyComponent, BlockErrorComponent, SkeletonComponent } from '../../shared/ui/block-state';
import { IconComponent, IconName, categoryColor } from '../../shared/ui/icon';
import { MoneyComponent } from '../../shared/ui/money';
import { firstOfMonth, groupByDay } from '../summary/summary.logic';
import {
  DEFAULT_DIRECTION,
  DIRECTION_PARAM,
  FLOW_PARAM,
  FlowFilter,
  SORT_PARAM,
  STATUS_PARAM,
  SortDirection,
  SortKey,
  StatusFilter,
  TransactionFilters,
  UNCATEGORIZED,
  activeFilterCount,
  categoryOptions,
  filterTransactions,
  flowTotals,
  formatShortDate,
  paramFor,
  parseMonthParam,
  shiftMonth,
  sortTransactions,
  toMonthParam,
} from './transactions.logic';

interface Row {
  readonly tx: Transaction;
  readonly date: string;
  readonly color: string;
  readonly bankName: string | null;
}

interface DayGroup {
  readonly date: IsoDate;
  readonly heading: string;
  readonly long: string;
  readonly net: ReturnType<typeof flowTotals>['net'];
  readonly rows: readonly Row[];
}

const SORT_LABELS: Record<SortKey, string> = { date: 'fecha', description: 'descripción', amount: 'importe' };

/**
 * Movimientos: la revisión del mes en una tabla ordenable.
 * Todo el estado (mes, filtros y orden) vive en la URL, así que una vista filtrada sobrevive a recargar y a «Atrás».
 */
@Component({
  selector: 'of-transactions-page',
  imports: [NgTemplateOutlet, RouterLink, IconComponent, MoneyComponent, SkeletonComponent, BlockErrorComponent, BlockEmptyComponent],
  templateUrl: './transactions-page.html',
  styleUrl: './transactions-page.css',
})
export class TransactionsPage {
  // Parámetros de la URL (enlazados por `withComponentInputBinding`).
  readonly mes = input<string>();
  readonly buscar = input<string>();
  readonly cuenta = input<string>();
  readonly categoria = input<string>();
  readonly tipo = input<string>();
  readonly estado = input<string>();
  readonly orden = input<string>();
  readonly sentido = input<string>();

  private readonly api = inject(FinanceApi);
  private readonly clock = inject(CLOCK);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly now = signal(this.clock.now());
  protected readonly currentMonth = computed(() => firstOfMonth(this.now()));
  protected readonly month = computed(() => {
    const requested = parseMonthParam(this.mes());
    // Un mes futuro no tiene movimientos: se muestra el actual.
    return requested && requested <= this.currentMonth() ? requested : this.currentMonth();
  });
  protected readonly isCurrentMonth = computed(() => this.month() === this.currentMonth());
  protected readonly monthLabel = computed(() => formatMonthYear(parseIsoDate(this.month())));

  private readonly transactionsRes = resource({
    params: () => this.month(),
    loader: ({ params, abortSignal }) => this.api.getTransactions(params, abortSignal),
  });
  private readonly accountsRes = resource({
    loader: ({ abortSignal }) => this.api.getAccounts(abortSignal),
  });
  protected readonly state = computed(() => toLoadable(this.transactionsRes));
  /** `true` al recargar con datos ya visibles: se atenúan en lugar de vaciarse. */
  protected readonly refreshing = computed(() => {
    const s = this.state();
    return s.status === 'ready' && s.refreshing ? true : null;
  });

  protected readonly flowOptions: readonly { value: FlowFilter; label: string }[] = [
    { value: 'all', label: 'Todo' },
    { value: 'in', label: 'Entradas' },
    { value: 'out', label: 'Salidas' },
  ];
  protected readonly statusOptions: readonly { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'Todos' },
    { value: 'pending', label: 'Pendientes' },
    { value: 'booked', label: 'Contabilizados' },
  ];
  /** Para pantallas estrechas, donde la tabla se apila y no hay cabeceras que pulsar. */
  protected readonly sortOptions: readonly { value: `${SortKey}:${SortDirection}`; label: string }[] = [
    { value: 'date:descending', label: 'Más recientes' },
    { value: 'date:ascending', label: 'Más antiguos' },
    { value: 'amount:ascending', label: 'Mayores salidas' },
    { value: 'amount:descending', label: 'Mayores entradas' },
    { value: 'description:ascending', label: 'Descripción (A–Z)' },
    { value: 'description:descending', label: 'Descripción (Z–A)' },
  ];

  protected readonly filters = computed<TransactionFilters>(() => ({
    query: this.buscar() ?? '',
    accountId: this.cuenta() || null,
    category: this.categoria() || null,
    flow: FLOW_PARAM[this.tipo() ?? ''] ?? 'all',
    status: STATUS_PARAM[this.estado() ?? ''] ?? 'all',
  }));
  protected readonly filterCount = computed(() => activeFilterCount(this.filters()));
  protected readonly sortKey = computed<SortKey>(() => SORT_PARAM[this.orden() ?? ''] ?? 'date');
  protected readonly sortDirection = computed<SortDirection>(
    () => DIRECTION_PARAM[this.sentido() ?? ''] ?? DEFAULT_DIRECTION[this.sortKey()],
  );

  private readonly all = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.value : [];
  });
  private readonly visible = computed(() =>
    sortTransactions(filterTransactions(this.all(), this.filters()), this.sortKey(), this.sortDirection()),
  );
  protected readonly totals = computed(() => flowTotals(filterTransactions(this.all(), this.filters())));
  protected readonly monthCount = computed(() => this.all().length);

  protected readonly accounts = computed(() => {
    const res = this.accountsRes;
    return res.hasValue() ? res.value().accounts : [];
  });
  /** Opciones del filtro de cuenta agrupadas por banco: el nombre de la cuenta cabe sin cortarse. */
  protected readonly accountsByBank = computed(() => {
    const banks = new Map<string, Account[]>();
    for (const account of this.accounts()) {
      banks.set(account.bankName, [...(banks.get(account.bankName) ?? []), account]);
    }
    return [...banks].map(([name, accounts]) => ({ name, accounts }));
  });
  protected readonly categories = computed(() => categoryOptions(this.all()));
  protected readonly uncategorized = UNCATEGORIZED;

  private readonly bankByAccount = computed(() => new Map(this.accounts().map((a) => [a.id, a.bankName])));
  private readonly rows = computed(() =>
    this.visible().map(
      (tx): Row => ({
        tx,
        date: formatShortDate(tx.bookingDate),
        color: categoryColor(tx.categoryName),
        bankName: this.bankByAccount().get(tx.accountId) ?? null,
      }),
    ),
  );
  /** Ordenada por fecha, la tabla se agrupa por días; ordenada por otra columna, es una sola lista. */
  protected readonly grouped = computed(() => this.sortKey() === 'date');
  protected readonly days = computed((): DayGroup[] => {
    if (!this.grouped()) {
      return [];
    }
    const byId = new Map(this.rows().map((r) => [r.tx.id, r]));
    return groupByDay(this.visible()).map((group) => ({
      date: group.date,
      heading: formatDayHeading(group.date, this.now()),
      long: formatLongDate(group.date),
      net: flowTotals(group.items).net,
      rows: group.items.map((tx) => byId.get(tx.id) as Row),
    }));
  });
  protected readonly flatRows = computed(() => (this.grouped() ? [] : this.rows()));

  protected readonly caption = computed(() => {
    const direction = this.sortDirection() === 'ascending' ? 'ascendente' : 'descendente';
    return `Movimientos de ${this.monthLabel().toLocaleLowerCase('es-ES')}, por ${SORT_LABELS[this.sortKey()]} en orden ${direction}`;
  });

  /** Mensaje para lectores de pantalla: resultado de filtrar, ordenar o cambiar de mes. */
  protected readonly announcement = signal('');
  private interacted = false;
  private announceTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // Al filtrar, se anuncia el resultado cuando la persona deja de escribir.
    effect((onCleanup) => {
      const totals = this.totals();
      const total = this.monthCount();
      const ready = this.state().status === 'ready';
      if (!ready || !untracked(() => this.interacted)) {
        return;
      }
      clearTimeout(this.announceTimer);
      this.announceTimer = setTimeout(() => {
        this.announcement.set(
          `${totals.count} de ${total} movimientos. Entradas ${formatMoney(totals.income, 'always')}, salidas ${formatMoney(totals.expenses)}.`,
        );
      }, 600);
      onCleanup(() => clearTimeout(this.announceTimer));
    });
  }

  // ---- Acciones: todas actualizan la URL ----

  protected setQuery(value: string): void {
    this.update({ buscar: value || null });
  }
  protected setAccount(value: string): void {
    this.update({ cuenta: value || null });
  }
  protected setCategory(value: string): void {
    this.update({ categoria: value || null });
  }
  protected setFlow(value: FlowFilter): void {
    this.update({ tipo: paramFor(FLOW_PARAM, value) });
  }
  protected setStatus(value: StatusFilter): void {
    this.update({ estado: paramFor(STATUS_PARAM, value) });
  }
  protected clearFilters(): void {
    this.update({ buscar: null, cuenta: null, categoria: null, tipo: null, estado: null });
  }

  /** La primera pulsación ordena en la dirección más útil de la columna; las siguientes la invierten. */
  protected sortBy(key: SortKey): void {
    const direction =
      key === this.sortKey()
        ? this.sortDirection() === 'ascending'
          ? 'descending'
          : 'ascending'
        : DEFAULT_DIRECTION[key];
    this.applySort(key, direction);
  }
  protected setSortFromSelect(value: string): void {
    const [key, direction] = value.split(':') as [SortKey, SortDirection];
    this.applySort(key, direction);
  }
  private applySort(key: SortKey, direction: SortDirection): void {
    const isDefault = key === 'date' && direction === 'descending';
    this.update({
      orden: isDefault ? null : paramFor(SORT_PARAM, key),
      sentido: isDefault || direction === DEFAULT_DIRECTION[key] ? null : paramFor(DIRECTION_PARAM, direction),
    });
  }
  protected ariaSort(key: SortKey): SortDirection | null {
    return this.sortKey() === key ? this.sortDirection() : null;
  }
  protected sortIcon(key: SortKey): IconName {
    if (this.sortKey() !== key) {
      return 'sort';
    }
    return this.sortDirection() === 'ascending' ? 'sort-asc' : 'sort-desc';
  }

  protected shift(delta: number): void {
    const target = shiftMonth(this.month(), delta);
    if (target > this.currentMonth()) {
      return;
    }
    this.announcement.set('');
    this.update({ mes: target === this.currentMonth() ? null : toMonthParam(target) }, false);
  }
  protected goToCurrentMonth(): void {
    this.update({ mes: null }, false);
  }

  protected retry(): void {
    this.transactionsRes.reload();
  }

  /** Los filtros sustituyen la entrada del historial; cambiar de mes crea una nueva, para que «Atrás» vuelva al anterior. */
  private update(params: Record<string, string | null>, replaceUrl = true): void {
    this.interacted = true;
    void this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge', replaceUrl });
  }

}
