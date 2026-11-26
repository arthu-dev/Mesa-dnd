import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup } from './browser.js';
import { until } from './util.js';

let t, dm, ana;
beforeAll(async () => {
  t = await setup();
  dm = await t.open(t.srv.room.tokens.dm, 'Mestre');
  ana = await t.open(t.srv.room.tokens.player, 'Ana');
});
afterAll(async () => { await t.close(); });
const items = (p) => p.locator('#historico-dados li');

describe('dados', () => {
  it('botão d20 rola e todos veem no histórico', async () => {
    await ana.click('#painel-dados button[data-dado="20"]');
    await until(dm, () => document.querySelectorAll('#historico-dados li').length === 1);
    const txt = await items(dm).first().textContent();
    expect(txt).toContain('Ana');
    expect(txt).toContain('1d20');
  });
  it('campo de texto aceita notação com modificador', async () => {
    await ana.fill('#expr-dados', '2d6+3');
    await ana.press('#expr-dados', 'Enter');
    await until(dm, () => document.querySelectorAll('#historico-dados li').length === 2);
    expect(await items(dm).first().textContent()).toContain('2d6+3');
  });
  it('texto inválido mostra erro e não rola', async () => {
    await ana.fill('#expr-dados', 'banana');
    await ana.press('#expr-dados', 'Enter');
    await ana.waitForSelector('#erro-dados:not(:empty)');
    expect(await ana.textContent('#erro-dados')).toContain('rolagem inválida');
    expect(await items(ana).count()).toBe(2);
  });
  it('vantagem rola 2d20 e fica com o maior', async () => {
    await ana.click('#vantagem');
    await until(ana, () => document.querySelectorAll('#historico-dados li').length === 3);
    expect(await items(ana).first().textContent()).toMatch(/vantagem/i);
    expect(t.srv.room.diceLog.at(-1).expr).toBe('2d20kh1');
  });
  it('rolagem secreta do mestre não aparece para o jogador', async () => {
    await dm.check('#secreta');
    await dm.click('#painel-dados button[data-dado="20"]');
    await until(dm, () => document.querySelectorAll('#historico-dados li').length === 4);
    expect(await items(dm).first().textContent()).toContain('🔒');
    await ana.waitForTimeout(300);
    expect(await items(ana).count()).toBe(3);
  });
  it('jogador não vê a opção secreta', async () => {
    expect(await ana.locator('#secreta').count()).toBe(0);
  });
  it('sem erros no console', () => { expect(t.errors).toEqual([]); });
});
