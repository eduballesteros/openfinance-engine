---
version: 1
slug: "frontend-src-app-features-transactions-transactions-page-ts"
primary_target: "frontend/src/app/features/transactions/transactions-page.ts"
related_targets: ["frontend/src/app/app.routes.ts"]
---

# Movimientos (`/movimientos`)

**Mode:** Operate. **Audience:** the owner (and possibly their partner). **Task:** the monthly review at the computer: go through every movement of a month, find one by text, narrow by account, category, type (income/expense) and status (pending/booked), and see what the filtered set adds up to. **Read-only** (user decision, 17 Dec 2026): recategorising waits for the backend's Transaction and Category, which the owner builds as part of their learning plan. **Constraints:** sample data clearly labeled; nothing absent passed off as a zero; red only for errors and overdrafts; filters reflected in the URL so a filtered view survives reload and back.

## Adaptations after the finish review (17 Dec 2026)

- «Limpiar» became «Quitar filtros» in the band's scope line, next to «Totales de los movimientos filtrados», so applying a filter does not push the table down; with zero matches only the empty state carries it.
- Account filter options are grouped by bank (`optgroup`) so account names never truncate.
- Below 48rem the table stacks (description and amount, then date · category · account) and an «Ordenar por» select replaces the header buttons.

## Direction contract

THESIS: The bank statement, reviewable: one dense, sortable table holding the whole month, and a navy band that answers for exactly what you filtered. It refuses the card-feed and the dashboard-of-widgets; the table is the screen.

OWN-WORLD: The established OpenFinance world unchanged: navy band (#0B2E5F) with white figures, corporate blue for controls and selection, cool paper ground and one white card with soft border holding the table; Public Sans with tabular figures; category colour dots from the `cat-*` tokens; amber chip for pending; green only for income.

STORY: The visitor lands on the current month, reads income, expenses and net on the band, types or picks a filter, watches the band and the «n de N» count follow, sorts by amount to find the big ones, and steps to the previous month.

FIRST VIEWPORT: Navy header and nav. Navy band: «Movimientos» heading with month stepper (‹ diciembre 2026 ›) on the left; Entradas, Salidas, Neto and «Coinciden n de N» on the right. Below on paper: filter bar (search, account select, category select, Tipo segmented, Estado segmented, Limpiar). Then the table card: sticky header (Fecha, Descripción, Categoría, Cuenta, Importe), day-group rows, amounts right-aligned. Signature move: the band's totals and count recompute live from the filter, with a polite live announcement.

FORM: «Tabla de revisión», position 3 on the ordered list (dealt lead). seed:f8de487642167bd1

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
