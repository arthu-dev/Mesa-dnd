import { describe, it, expect, beforeEach } from 'vitest';
import { createRoom, applyAction, assignColor, DM_COLOR, PALETTE } from '../server/room.js';
import { viewFor, canSeeDoc } from '../server/visibility.js';

const dm = { name: 'Mestre', role: 'dm' };
const ana = { name: 'Ana', role: 'player' };
const beto = { name: 'Beto', role: 'player' };

let room;
const add = (user, extra = {}) => applyAction(room, user, { type: 'mini.add', name: 'm', file: 'f.glb', format: 'glb', col: 0, row: 0, ...extra });
const lastMini = () => room.minis[room.minis.length - 1];

beforeEach(() => {
  room = createRoom();
  applyAction(room, dm, { type: 'map.add', name: 'Vau', file: 'vau.png' });
});

describe('permissões', () => {
  it('primeiro mapa vira o ativo', () => {
    expect(room.activeMapId).toBe(room.maps[0].id);
  });
  it('jogador move a própria miniatura', () => {
    add(ana);
    const r = applyAction(room, ana, { type: 'mini.move', id: lastMini().id, col: 3, row: 4 });
    expect(r.ok).toBe(true);
    expect(lastMini()).toMatchObject({ col: 3, row: 4 });
  });
  it('jogador não move miniatura de outro', () => {
    add(beto);
    const r = applyAction(room, ana, { type: 'mini.move', id: lastMini().id, col: 3, row: 4 });
    expect(r).toEqual({ ok: false, error: 'sem permissão' });
  });
  it('jogador não move miniatura travada', () => {
    add(ana);
    applyAction(room, dm, { type: 'mini.update', id: lastMini().id, patch: { locked: true } });
    expect(applyAction(room, ana, { type: 'mini.move', id: lastMini().id, col: 1, row: 1 }).ok).toBe(false);
  });
  it('mestre move qualquer miniatura', () => {
    add(ana);
    expect(applyAction(room, dm, { type: 'mini.move', id: lastMini().id, col: 9, row: 9 }).ok).toBe(true);
  });
  it('jogador não troca o mapa ativo', () => {
    expect(applyAction(room, ana, { type: 'map.activate', id: room.maps[0].id }).ok).toBe(false);
  });
  it('jogador não altera campos de mestre', () => {
    add(ana);
    expect(applyAction(room, ana, { type: 'mini.update', id: lastMini().id, patch: { hidden: true } }).ok).toBe(false);
  });
  it('mapa travado não muda a grade', () => {
    const id = room.maps[0].id;
    applyAction(room, dm, { type: 'map.lock', id, locked: true });
    expect(applyAction(room, dm, { type: 'map.grid', id, grid: { cellSize: 2 } })).toEqual({ ok: false, error: 'mapa travado' });
  });
  it('grade recusa valores inválidos', () => {
    expect(applyAction(room, dm, { type: 'map.grid', id: room.maps[0].id, grid: { cellSize: -1 } }).ok).toBe(false);
  });
  it('ação desconhecida é recusada', () => {
    expect(applyAction(room, dm, { type: 'hack' }).ok).toBe(false);
  });
  it('miniatura de jogador pertence a ele', () => {
    add(ana);
    expect(lastMini()).toMatchObject({ ownerName: 'Ana', hidden: false, size: 'medio' });
  });
  it('foco só do mestre e devolvido para transmitir', () => {
    expect(applyAction(room, dm, { type: 'focus', x: 1, z: 2 })).toEqual({ ok: true, focus: { x: 1, z: 2 } });
    expect(applyAction(room, ana, { type: 'focus', x: 1, z: 2 }).ok).toBe(false);
  });
});

describe('visibilidade', () => {
  it('miniatura escondida some para jogadores mas não para o mestre', () => {
    add(dm);
    applyAction(room, dm, { type: 'mini.update', id: lastMini().id, patch: { hidden: true } });
    applyAction(room, dm, { type: 'mini.move', id: lastMini().id, col: 5, row: 5 });
    expect(viewFor(room, ana).minis).toHaveLength(0);
    expect(viewFor(room, dm).minis).toHaveLength(1);
  });
  it('rolagem secreta do mestre não aparece para jogador', () => {
    applyAction(room, dm, { type: 'dice.roll', expr: '1d20', secret: true });
    expect(viewFor(room, ana).diceLog).toHaveLength(0);
    expect(viewFor(room, dm).diceLog).toHaveLength(1);
  });
  it('jogador não consegue rolar em segredo', () => {
    applyAction(room, ana, { type: 'dice.roll', expr: '1d20', secret: true });
    expect(viewFor(room, beto).diceLog).toHaveLength(1);
  });
  it('rolagem inválida devolve erro', () => {
    expect(applyAction(room, ana, { type: 'dice.roll', expr: 'xx' }).ok).toBe(false);
  });
  it('documento privado só para o alvo, quem enviou e o mestre', () => {
    applyAction(room, ana, { type: 'doc.add', name: 'Carta', file: 'c.pdf', visibleTo: 'Beto' });
    const doc = room.docs[0];
    expect(canSeeDoc(doc, beto)).toBe(true);
    expect(canSeeDoc(doc, ana)).toBe(true);
    expect(canSeeDoc(doc, dm)).toBe(true);
    expect(canSeeDoc(doc, { name: 'Caio', role: 'player' })).toBe(false);
    expect(viewFor(room, { name: 'Caio', role: 'player' }).docs).toHaveLength(0);
  });
  it('mestre recebe a chave dos jogadores (para copiar o link), nunca a dele', () => {
    const v = viewFor(room, dm);
    expect(v.playerToken).toBe(room.tokens.player);
    expect(JSON.stringify(v)).not.toContain(room.tokens.dm);
  });
  it('chaves nunca vão para o jogador', () => {
    expect(viewFor(room, ana).tokens).toBeUndefined();
    expect(JSON.stringify(viewFor(room, ana))).not.toContain(room.tokens.dm);
  });
});

describe('cores', () => {
  it('mestre é sempre dourado', () => {
    expect(assignColor(room, dm)).toBe('#e0a84f');
    expect(DM_COLOR).toBe('#e0a84f');
  });
  it('jogadores recebem as cores da paleta em ordem e mantêm a sua', () => {
    expect(assignColor(room, ana)).toBe(PALETTE[0]);
    expect(assignColor(room, beto)).toBe(PALETTE[1]);
    expect(assignColor(room, ana)).toBe(PALETTE[0]);
    expect(PALETTE).toEqual(['#4f8fe0', '#5fc27a', '#9b6fe0', '#e0605a', '#4fc7c7', '#e07bb8', '#e0904f', '#a8d24f']);
  });
  it('nono jogador recomeça a paleta', () => {
    for (let i = 0; i < 8; i++) assignColor(room, { name: 'P' + i, role: 'player' });
    expect(assignColor(room, { name: 'Nono', role: 'player' })).toBe(PALETTE[0]);
  });
  it('o estado leva as cores', () => {
    assignColor(room, ana);
    expect(viewFor(room, beto).colors).toEqual({ Ana: PALETTE[0] });
  });
  it('miniatura pode ser uma imagem', () => {
    expect(applyAction(room, ana, { type: 'mini.add', name: 'Retrato', file: 'r.png', format: 'imagem', col: 0, row: 0 }).ok).toBe(true);
  });
});
