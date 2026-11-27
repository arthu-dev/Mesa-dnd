import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup } from './browser.js';
import { until } from './util.js';

let t, ana;
const salvas = () => ana.locator('#rolagens-salvas [data-rolagem]');
beforeAll(async () => {
  t = await setup();
  await t.open(t.srv.room.tokens.dm, 'Mestre');
  ana = await t.open(t.srv.room.tokens.player, 'Ana');
});
afterAll(async () => { await t.close(); });

describe('rolagens salvas', () => {
  it('salva com nome e vira botão', async () => {
    await ana.fill('#expr-dados', '1d20+5');
    await ana.fill('#nome-rolagem', 'Ataque');
    await ana.click('#salvar-rolagem');
    await until(ana, () => document.querySelectorAll('#rolagens-salvas [data-rolagem]').length === 1);
    expect(await salvas().first().textContent()).toContain('Ataque');
  });
  it('continua lá depois de recarregar e rola com um clique', async () => {
    await ana.reload();
    await ana.fill('#nome', 'Ana'); await ana.click('#entrar');
    await ana.waitForSelector('#app:not([hidden])');
    await ana.click('#rolagens-salvas [data-rolagem]');
    await until(ana, () => document.querySelector('#historico-dados li')?.textContent.includes('1d20+5'));
    expect(t.srv.room.diceLog.at(-1).expr).toBe('1d20+5');
  });
  it('sem nome usa a própria fórmula', async () => {
    await ana.fill('#expr-dados', '2d6+3');
    await ana.fill('#nome-rolagem', '');
    await ana.click('#salvar-rolagem');
    await until(ana, () => document.querySelectorAll('#rolagens-salvas [data-rolagem]').length === 2);
    expect(await salvas().nth(1).textContent()).toContain('2d6+3');
  });
  it('fórmula inválida não é salva e mostra erro', async () => {
    await ana.fill('#expr-dados', 'banana');
    await ana.fill('#nome-rolagem', 'Ruim');
    await ana.click('#salvar-rolagem');
    await ana.waitForSelector('#erro-dados:not(:empty)');
    expect(await salvas().count()).toBe(2);
  });
  it('✕ apaga a rolagem salva', async () => {
    await ana.click('#rolagens-salvas [data-apagar]');
    await until(ana, () => document.querySelectorAll('#rolagens-salvas [data-rolagem]').length === 1);
    expect(await ana.evaluate(() => JSON.parse(localStorage.getItem('mesa:rolagens')).length)).toBe(1);
  });
  it('se o navegador não deixar guardar, o painel continua funcionando', async () => {
    const p = await t.open(t.srv.room.tokens.player);
    await p.evaluate(() => {
      Storage.prototype.setItem = () => { throw new Error('cheio'); };
      Storage.prototype.getItem = () => { throw new Error('bloqueado'); };
    });
    await p.fill('#nome', 'Caio'); await p.click('#entrar');
    await p.waitForSelector('#app:not([hidden])');
    await p.fill('#expr-dados', '1d4');
    await p.click('#salvar-rolagem');
    await p.waitForSelector('#erro-dados:not(:empty)');
    expect(await p.textContent('#erro-dados')).toContain('não consegui guardar');
    await p.click('#painel-dados button[data-dado="20"]');
    await until(p, () => document.querySelector('#historico-dados li')?.textContent.includes('Caio'));
  });
  it('sem erros no console', () => { expect(t.errors).toEqual([]); });
});
