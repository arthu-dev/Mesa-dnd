import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setup } from './browser.js';

let t;
beforeAll(async () => { t = await setup(); });
afterAll(async () => { await t.close(); });

describe('tela inicial', () => {
  it('mestre e jogador entram e se veem na barra de pessoas', async () => {
    const dm = await t.open(t.srv.room.tokens.dm, 'Mestre');
    const ana = await t.open(t.srv.room.tokens.player, 'Ana');
    await dm.waitForFunction(() => document.querySelector('#pessoas').textContent.includes('Ana'));
    expect(await ana.textContent('#pessoas')).toContain('Mestre');
    expect(await dm.textContent('#pessoas')).toMatch(/Mestre.*mestre/i);
  });
  it('link inválido mostra erro em português', async () => {
    const p = await t.open('errado');
    await p.fill('#nome', 'Zé');
    await p.click('#entrar');
    await p.waitForSelector('#erro-entrada:not(:empty)');
    expect(await p.textContent('#erro-entrada')).toContain('link inválido');
  });
  it('lembra o nome digitado', async () => {
    const p = await t.open(t.srv.room.tokens.player);
    await p.fill('#nome', 'Beto');
    await p.click('#entrar');
    await p.waitForSelector('#app:not([hidden])');
    await p.reload();
    expect(await p.inputValue('#nome')).toBe('Beto');
  });
  it('sem erros no console', () => {
    expect(t.errors.filter((e) => !e.includes('link inválido'))).toEqual([]);
  });
});
