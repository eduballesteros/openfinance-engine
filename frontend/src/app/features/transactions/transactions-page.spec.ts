import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import axe from 'axe-core';
import { plain } from '../../../testing/text';
import { CLOCK } from '../../core/clock';
import { FinanceApi } from '../../data/finance-api';
import { SampleFinanceApi, SampleScenario } from '../../data/sample/sample-finance-api';
import { TransactionsPage } from './transactions-page';

const clock = { now: () => new Date(2026, 11, 17, 10, 30) };

@Component({ template: '' })
class Blank {}

async function render(url = '/movimientos', scenario: SampleScenario = 'normal') {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(
        [
          { path: 'movimientos', component: TransactionsPage },
          { path: 'cuentas', component: Blank },
        ],
        withComponentInputBinding(),
      ),
      { provide: CLOCK, useValue: clock },
      { provide: FinanceApi, useValue: new SampleFinanceApi(clock, scenario, 0) },
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  await harness.fixture.whenStable();
  harness.detectChanges();
  const el = harness.routeNativeElement as HTMLElement;
  const router = TestBed.inject(Router);
  const settle = async () => {
    await harness.fixture.whenStable();
    harness.detectChanges();
  };
  return { harness, el, router, settle };
}

const text = (el: HTMLElement) => plain(el.textContent);
const bodyRows = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLTableRowElement>('tr.tx'));
const descriptions = (el: HTMLElement) => bodyRows(el).map((r) => r.querySelector('.desc-text')?.textContent?.trim());

describe('TransactionsPage', () => {
  it('muestra el mes en curso con sus totales y la tabla agrupada por días', async () => {
    const { el } = await render();
    const t = text(el);
    expect(el.querySelector('h1')?.textContent).toContain('Movimientos');
    expect(t).toContain('Diciembre de 2026');
    expect(t).toContain('Totales del mes, de todas tus cuentas.');
    expect(el.querySelector('th[aria-sort="descending"]')?.textContent).toContain('Fecha');
    expect(el.querySelectorAll('th[aria-sort]').length).toBe(1);
    expect(el.querySelector('tr.day')?.textContent).toContain('Hoy');
    expect(descriptions(el)[0]).toBe('Mercadona');
    expect(t).toContain('Pendiente');
    // El cero es un importe real y la cuenta lleva su banco.
    expect(t).toContain('0,00 €');
    expect(t).toContain('Cuenta conjunta · ING');
  });

  it('lee los filtros de la URL y recalcula los totales de la banda', async () => {
    const { el } = await render('/movimientos?mes=2026-11&tipo=entradas');
    const t = text(el);
    expect(t).toContain('Noviembre de 2026');
    expect(t).toContain('Totales de los movimientos filtrados.');
    expect(t).toContain('Coinciden');
    expect(bodyRows(el).every((r) => !r.querySelector('of-money')?.textContent?.includes('−'))).toBe(true);
    expect(plain(el.querySelector('dl')?.textContent)).toContain('Salidas0,00 €'); // salidas de lo filtrado: cero real
  });

  it('buscar actualiza la URL y la tabla', async () => {
    const { el, router, settle } = await render('/movimientos?mes=2026-11');
    const input = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = 'mercadona';
    input.dispatchEvent(new Event('input'));
    await settle();
    expect(router.url).toContain('buscar=mercadona');
    expect(new Set(descriptions(el))).toEqual(new Set(['Mercadona']));
    expect(text(el)).toContain('3 de 26');
  });

  it('ordena por importe al pulsar la cabecera y alterna el sentido', async () => {
    const { el, router, settle } = await render('/movimientos?mes=2026-11');
    const amountButton = () =>
      Array.from(el.querySelectorAll<HTMLButtonElement>('th button')).find((b) => b.textContent?.includes('Importe'))!;

    amountButton().click();
    await settle();
    expect(router.url).toContain('orden=importe');
    expect(el.querySelector('th[aria-sort="ascending"]')?.textContent).toContain('Importe');
    expect(el.querySelectorAll('tr.day').length).toBe(0);
    expect(descriptions(el)[0]).toBe('Alquiler');

    amountButton().click();
    await settle();
    expect(router.url).toContain('sentido=desc');
    expect(descriptions(el)[0]).toBe('Nómina');
  });

  it('explica cuando ningún movimiento coincide y permite quitar los filtros', async () => {
    const { el, router, settle } = await render('/movimientos?mes=2026-11&buscar=zzz');
    expect(text(el)).toContain('Ningún movimiento coincide con los filtros');
    const clear = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Quitar filtros'))!;
    clear.click();
    await settle();
    expect(router.url).not.toContain('buscar');
    expect(bodyRows(el).length).toBe(26);
  });

  it('no deja avanzar más allá del mes en curso y vuelve a él desde meses anteriores', async () => {
    const { el, router, settle } = await render('/movimientos?mes=2026-10');
    const next = Array.from(el.querySelectorAll<HTMLButtonElement>('.step')).find((b) =>
      b.textContent?.includes('Mes siguiente'),
    )!;
    expect(next.disabled).toBe(false);
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Mes actual'))!.click();
    await settle();
    expect(router.url).toBe('/movimientos');
    expect(next.disabled).toBe(true);
  });

  it('distingue un mes sin historial, la ausencia de bancos y un error', async () => {
    const old = await render('/movimientos?mes=2024-01');
    expect(text(old.el)).toContain('No hay movimientos en enero de 2024');
    TestBed.resetTestingModule();

    const empty = await render('/movimientos', 'vacio');
    expect(text(empty.el)).toContain('Todavía no hay movimientos');
    expect(empty.el.querySelector('a[href="/cuentas"]')).not.toBeNull();
    TestBed.resetTestingModule();

    const failed = await render('/movimientos', 'error');
    expect(text(failed.el)).toContain('No hemos podido cargar tus movimientos.');
  });

  for (const [label, url, scenario] of [
    ['normal', '/movimientos', 'normal'],
    ['ordenado por importe', '/movimientos?orden=importe', 'normal'],
    ['sin resultados', '/movimientos?buscar=zzz', 'normal'],
    ['vacío', '/movimientos', 'vacio'],
    ['error', '/movimientos', 'error'],
  ] as const) {
    it(`no tiene infracciones de accesibilidad (axe) en el estado «${label}»`, async () => {
      const { el } = await render(url, scenario);
      const main = document.createElement('main');
      el.replaceWith(main);
      main.appendChild(el);
      const result = await axe.run(main, { rules: { 'color-contrast': { enabled: false } } });
      main.remove();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
});
