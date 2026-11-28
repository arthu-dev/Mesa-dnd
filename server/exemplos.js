import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join, extname } from 'node:path';
import { applyAction } from './room.js';

// Cena de teste: mapa 20×14 quadrados e peças posicionadas (colunas -10..9, linhas -7..6).
const MAPA = 'mapa-teste.png';
const PECAS = [
  { arquivo: 'guerreiro.glb', nome: 'Guerreiro', col: -6, row: 2 },
  { arquivo: 'mago.glb', nome: 'Mago', col: -7, row: 3 },
  { arquivo: 'elfa.png', nome: 'Elfa', col: -5, row: 3 },
  { arquivo: 'anao.png', nome: 'Anão', col: -6, row: 4 },
  { arquivo: 'barril.stl', nome: 'Barril', col: -2, row: -1, color: '#8b5a2b' },
  { arquivo: 'goblin.glb', nome: 'Goblin', col: 3, row: 1, hidden: true },
  { arquivo: 'esqueleto.glb', nome: 'Esqueleto', col: 5, row: 2 },
  { arquivo: 'lobo.png', nome: 'Lobo', col: 4, row: 4 },
  { arquivo: 'ogro.glb', nome: 'Ogro', col: 6, row: -2, size: 'grande' },
];
const FORMATO = { '.glb': 'glb', '.gltf': 'gltf', '.stl': 'stl', '.png': 'imagem', '.jpg': 'imagem', '.jpeg': 'imagem', '.webp': 'imagem' };

export function loadExamples(room, user, dataDir, exemplosDir) {
  if (user.role !== 'dm') return { ok: false, error: 'sem permissão' };
  const todos = [MAPA, ...PECAS.map((p) => p.arquivo)];
  const faltando = todos.filter((f) => !existsSync(join(exemplosDir, f)));
  if (faltando.length) return { ok: false, error: `faltam arquivos de exemplo: ${faltando.join(', ')}` };

  const destino = join(dataDir, 'arquivos');
  mkdirSync(destino, { recursive: true });
  const copiar = (f) => { const novo = randomUUID() + extname(f); copyFileSync(join(exemplosDir, f), join(destino, novo)); return novo; };

  const dm = { name: user.name, role: 'dm' };
  applyAction(room, dm, { type: 'map.add', name: 'Mapa de teste', file: copiar(MAPA) });
  const mapa = room.maps.at(-1);
  applyAction(room, dm, { type: 'map.activate', id: mapa.id });
  applyAction(room, dm, { type: 'map.grid', id: mapa.id, grid: { cellSize: 1, offsetX: 0, offsetZ: 0, visible: true } });
  for (const p of PECAS) {
    applyAction(room, dm, {
      type: 'mini.add', name: p.nome, file: copiar(p.arquivo), format: FORMATO[extname(p.arquivo)],
      col: p.col, row: p.row, mapId: mapa.id, hidden: p.hidden === true, color: p.color,
    });
    if (p.size) applyAction(room, dm, { type: 'mini.update', id: room.minis.at(-1).id, patch: { size: p.size } });
  }
  return { ok: true };
}
