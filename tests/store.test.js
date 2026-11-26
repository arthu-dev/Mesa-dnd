import { describe, it, expect, beforeEach } from 'vitest';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadRoom, saveRoom, createSaver } from '../server/store.js';

let dir;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'mesa-')); });

describe('salvamento', () => {
  it('cria mesa nova com chaves quando não existe', () => {
    const r = loadRoom(dir);
    expect(r.tokens.dm).toMatch(/^[\w-]{32}$/);
    expect(r.tokens.player).not.toBe(r.tokens.dm);
    expect(existsSync(join(dir, 'mesa.json'))).toBe(true);
  });
  it('ida e volta mantém tudo, inclusive as chaves', async () => {
    const r = loadRoom(dir);
    r.maps.push({ id: 'a', name: 'Vau' });
    await saveRoom(dir, r);
    expect(loadRoom(dir)).toEqual(r);
  });
  it('arquivo temporário com lixo não estraga o carregamento', async () => {
    const r = loadRoom(dir);
    writeFileSync(join(dir, 'mesa.json.tmp'), '{lixo');
    expect(loadRoom(dir).tokens).toEqual(r.tokens);
  });
  it('salva por arquivo temporário + renomear', async () => {
    const r = loadRoom(dir);
    const before = readFileSync(join(dir, 'mesa.json'), 'utf8');
    r.maps.push({ id: 'b' });
    const p = saveRoom(dir, r);
    expect(readFileSync(join(dir, 'mesa.json'), 'utf8')).toBe(before);
    await p;
    expect(JSON.parse(readFileSync(join(dir, 'mesa.json'), 'utf8')).maps).toHaveLength(1);
  });
  it('mesa.json corrompido é guardado à parte e não derruba o servidor', () => {
    writeFileSync(join(dir, 'mesa.json'), '{quebrado');
    expect(() => loadRoom(dir)).toThrow(/mesa.json está corrompido/);
  });
  it('salvamento agrupado grava no flush', async () => {
    const r = loadRoom(dir);
    const s = createSaver(dir, r, 1000);
    r.maps.push({ id: 'c' });
    s.schedule();
    await s.flush();
    expect(loadRoom(dir).maps).toHaveLength(1);
  });
});
