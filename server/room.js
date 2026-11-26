import { randomUUID, randomBytes } from 'node:crypto';
import { rollDice } from '../shared/dice.js';
import { SIZE_SQUARES } from '../shared/grid.js';

export const DM_COLOR = '#e0a84f';
export const PALETTE = ['#4f8fe0', '#5fc27a', '#9b6fe0', '#e0605a', '#4fc7c7', '#e07bb8', '#e0904f', '#a8d24f'];

// Cor fixa de cada pessoa (guardada na mesa para não mudar entre sessões).
export function assignColor(room, user) {
  if (user.role === 'dm') return DM_COLOR;
  room.colors ??= {};
  if (!room.colors[user.name]) room.colors[user.name] = PALETTE[Object.keys(room.colors).length % PALETTE.length];
  return room.colors[user.name];
}

export const newToken = () => randomBytes(24).toString('base64url');
const NO = { ok: false, error: 'sem permissão' };
const isInt = (n) => Number.isInteger(n) && Math.abs(n) < 100000;
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const str = (s, max = 200) => typeof s === 'string' && s.length > 0 && s.length <= max;
const DEFAULT_GRID = { cellSize: 1, offsetX: 0, offsetZ: 0, color: '#000000', opacity: 0.5, visible: true };

export function createRoom() {
  return { maps: [], activeMapId: null, minis: [], docs: [], diceLog: [], colors: {}, tokens: { dm: newToken(), player: newToken() } };
}

function validGridPatch(p) {
  if (!p || typeof p !== 'object') return false;
  for (const [k, v] of Object.entries(p)) {
    if (k === 'cellSize' && !(isNum(v) && v > 0.05 && v < 1000)) return false;
    if ((k === 'offsetX' || k === 'offsetZ') && !isNum(v)) return false;
    if (k === 'opacity' && !(isNum(v) && v >= 0 && v <= 1)) return false;
    if (k === 'color' && !/^#[0-9a-f]{6}$/i.test(v)) return false;
    if (k === 'visible' && typeof v !== 'boolean') return false;
    if (!['cellSize', 'offsetX', 'offsetZ', 'opacity', 'color', 'visible'].includes(k)) return false;
  }
  return true;
}

function validMiniPatch(p) {
  if (!p || typeof p !== 'object') return false;
  for (const [k, v] of Object.entries(p)) {
    if ((k === 'hidden' || k === 'locked') && typeof v !== 'boolean') return false;
    if (k === 'ownerName' && !(v === null || str(v, 40))) return false;
    if (k === 'size' && !(v in SIZE_SQUARES)) return false;
    if (k === 'color' && !/^#[0-9a-f]{6}$/i.test(v)) return false;
    if (k === 'name' && !str(v, 60)) return false;
    if (!['hidden', 'locked', 'ownerName', 'size', 'color', 'name'].includes(k)) return false;
  }
  return true;
}

export function applyAction(room, user, a) {
  const isDm = user.role === 'dm';
  if (!a || typeof a.type !== 'string') return { ok: false, error: 'ação inválida' };
  const map = (id) => room.maps.find((m) => m.id === id);
  const mini = (id) => room.minis.find((m) => m.id === id);
  const canHandle = (m) => isDm || (m.ownerName === user.name && !m.locked && !m.hidden);

  switch (a.type) {
    case 'map.add': {
      if (!isDm) return NO;
      if (!str(a.name, 80) || !str(a.file)) return { ok: false, error: 'mapa inválido' };
      const m = { id: randomUUID(), name: a.name, file: a.file, grid: { ...DEFAULT_GRID }, locked: false };
      room.maps.push(m);
      if (!room.activeMapId) room.activeMapId = m.id;
      return { ok: true };
    }
    case 'map.activate': {
      if (!isDm) return NO;
      if (!map(a.id)) return { ok: false, error: 'mapa não existe' };
      room.activeMapId = a.id;
      return { ok: true };
    }
    case 'map.grid': {
      if (!isDm) return NO;
      const m = map(a.id);
      if (!m) return { ok: false, error: 'mapa não existe' };
      if (m.locked) return { ok: false, error: 'mapa travado' };
      if (!validGridPatch(a.grid)) return { ok: false, error: 'grade inválida' };
      Object.assign(m.grid, a.grid);
      return { ok: true };
    }
    case 'map.lock': {
      if (!isDm) return NO;
      const m = map(a.id);
      if (!m || typeof a.locked !== 'boolean') return { ok: false, error: 'mapa inválido' };
      m.locked = a.locked;
      return { ok: true };
    }
    case 'map.remove': {
      if (!isDm) return NO;
      if (!map(a.id)) return { ok: false, error: 'mapa não existe' };
      room.maps = room.maps.filter((m) => m.id !== a.id);
      room.minis = room.minis.filter((m) => m.mapId !== a.id);
      if (room.activeMapId === a.id) room.activeMapId = room.maps[0]?.id ?? null;
      return { ok: true };
    }
    case 'mini.add': {
      if (!str(a.name, 60) || !str(a.file) || !['glb', 'gltf', 'stl', 'imagem'].includes(a.format) || !isInt(a.col) || !isInt(a.row))
        return { ok: false, error: 'miniatura inválida' };
      const mapId = a.mapId ?? room.activeMapId;
      if (!map(mapId)) return { ok: false, error: 'sem mapa ativo' };
      room.minis.push({
        id: randomUUID(), name: a.name, file: a.file, format: a.format,
        color: /^#[0-9a-f]{6}$/i.test(a.color ?? '') ? a.color : '#b0b0b0',
        size: a.size in SIZE_SQUARES ? a.size : 'medio',
        col: a.col, row: a.row, rotation: 0,
        ownerName: isDm ? null : user.name, hidden: isDm ? a.hidden === true : false, locked: false, mapId,
      });
      return { ok: true };
    }
    case 'mini.move': {
      const m = mini(a.id);
      if (!m) return { ok: false, error: 'miniatura não existe' };
      if (!canHandle(m)) return NO;
      if (!isInt(a.col) || !isInt(a.row)) return { ok: false, error: 'posição inválida' };
      m.col = a.col; m.row = a.row;
      return { ok: true };
    }
    case 'mini.rotate': {
      const m = mini(a.id);
      if (!m) return { ok: false, error: 'miniatura não existe' };
      if (!canHandle(m)) return NO;
      if (!isNum(a.rotation)) return { ok: false, error: 'rotação inválida' };
      m.rotation = ((a.rotation % 360) + 360) % 360;
      return { ok: true };
    }
    case 'mini.update': {
      if (!isDm) return NO;
      const m = mini(a.id);
      if (!m) return { ok: false, error: 'miniatura não existe' };
      if (!validMiniPatch(a.patch)) return { ok: false, error: 'alteração inválida' };
      Object.assign(m, a.patch);
      return { ok: true };
    }
    case 'mini.remove': {
      const m = mini(a.id);
      if (!m) return { ok: false, error: 'miniatura não existe' };
      if (!canHandle(m)) return NO;
      room.minis = room.minis.filter((x) => x.id !== a.id);
      return { ok: true };
    }
    case 'doc.add': {
      if (!str(a.name, 120) || !str(a.file) || !str(a.visibleTo, 40)) return { ok: false, error: 'documento inválido' };
      room.docs.push({ id: randomUUID(), name: a.name, file: a.file, uploader: user.name, visibleTo: a.visibleTo });
      return { ok: true };
    }
    case 'doc.remove': {
      const d = room.docs.find((x) => x.id === a.id);
      if (!d) return { ok: false, error: 'documento não existe' };
      if (!isDm && d.uploader !== user.name) return NO;
      room.docs = room.docs.filter((x) => x.id !== a.id);
      return { ok: true };
    }
    case 'dice.roll': {
      let r;
      try { r = rollDice(a.expr); } catch (e) { return { ok: false, error: e.message }; }
      const roll = { id: randomUUID(), who: user.name, ...r, secret: isDm && a.secret === true, at: Date.now() };
      room.diceLog.push(roll);
      if (room.diceLog.length > 200) room.diceLog.splice(0, room.diceLog.length - 200);
      return { ok: true };
    }
    case 'focus': {
      if (!isDm) return NO;
      if (!isNum(a.x) || !isNum(a.z)) return { ok: false, error: 'posição inválida' };
      return { ok: true, focus: { x: a.x, z: a.z } };
    }
    default:
      return { ok: false, error: 'ação desconhecida' };
  }
}
