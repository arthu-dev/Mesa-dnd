import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup } from './browser.js';
import { until } from './util.js';
import { makePdf } from './pdf.js';

let t, dm, ana, beto, caio;
const send = async (page, name, para) => {
  await page.selectOption('#visivel-para', para);
  await page.setInputFiles('#enviar-pdf', { name, mimeType: 'application/pdf', buffer: makePdf(3) });
};
const listed = (p, name) => p.locator('#lista-docs li', { hasText: name }).count();

beforeAll(async () => {
  t = await setup();
  dm = await t.open(t.srv.room.tokens.dm, 'Mestre');
  ana = await t.open(t.srv.room.tokens.player, 'Ana');
  beto = await t.open(t.srv.room.tokens.player, 'Beto');
  caio = await t.open(t.srv.room.tokens.player, 'Caio');
  await until(ana, () => [...document.querySelectorAll('#visivel-para option')].some((o) => o.value === 'Beto'));
});
afterAll(async () => { await t.close(); });

describe('documentos', () => {
  it('PDF para todos aparece na lista de todo mundo', async () => {
    await send(ana, 'Ficha da Ana.pdf', 'todos');
    await until(caio, () => document.querySelector('#lista-docs').textContent.includes('Ficha da Ana'));
    expect(await listed(dm, 'Ficha da Ana')).toBe(1);
  });
  it('PDF privado só aparece para quem deve', async () => {
    await send(ana, 'Carta secreta.pdf', 'Beto');
    await until(beto, () => document.querySelector('#lista-docs').textContent.includes('Carta secreta'));
    await until(dm, () => document.querySelector('#lista-docs').textContent.includes('Carta secreta'));
    expect(await listed(caio, 'Carta secreta')).toBe(0);
    expect(await listed(ana, 'Carta secreta')).toBe(1);
  });
  it('abre o PDF numa janela dentro da mesa, com páginas', async () => {
    await caio.click('#lista-docs li:has-text("Ficha da Ana") [data-acao="abrir"]');
    await caio.waitForSelector('.janela canvas');
    await until(caio, () => document.querySelector('.janela .paginas')?.textContent.includes('1 / 3'));
    await caio.click('.janela [data-acao="proxima"]');
    await until(caio, () => document.querySelector('.janela .paginas').textContent.includes('2 / 3'));
    await caio.click('.janela [data-acao="fechar"]');
    expect(await caio.locator('.janela').count()).toBe(0);
  });
  it('só quem enviou (ou o mestre) vê o botão de apagar', async () => {
    expect(await caio.locator('#lista-docs li:has-text("Ficha da Ana") [data-acao="apagar"]').count()).toBe(0);
    await ana.click('#lista-docs li:has-text("Ficha da Ana") [data-acao="apagar"]');
    await until(caio, () => !document.querySelector('#lista-docs').textContent.includes('Ficha da Ana'));
  });
  it('arquivo que não é PDF mostra erro', async () => {
    await ana.selectOption('#visivel-para', 'todos');
    await ana.setInputFiles('#enviar-pdf', { name: 'falso.pdf', mimeType: 'application/pdf', buffer: Buffer.from('nada a ver') });
    await ana.waitForSelector('#erro-docs:not(:empty)');
    expect(await ana.textContent('#erro-docs')).toContain('não parece');
  });
  it('sem erros no console', () => { expect(t.errors.filter((e) => !e.includes('400'))).toEqual([]); });
});
