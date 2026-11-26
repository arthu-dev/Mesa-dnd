import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as pjoin } from 'node:path';
import { io } from 'socket.io-client';
import { startServer } from '../server/index.js';

export const tmpDir = () => mkdtempSync(pjoin(tmpdir(), 'mesa-'));
export const start = (dataDir = tmpDir()) => startServer({ dataDir, port: 0, quiet: true });

// Conecta e espera o primeiro "estado" (ou o erro de conexão).
export function join(url, token, name) {
  return new Promise((resolve, reject) => {
    const s = io(url, { auth: { token, name }, transports: ['websocket'], reconnection: false, forceNew: true });
    s.on('sessao', (v) => { s.sessao = v; });
    s.on('estado', (st) => { s.lastState = st; if (!s.ready) { s.ready = true; resolve(s); } });
    s.on('connect_error', (e) => { s.close(); reject(e); });
  });
}
export const act = (s, action) => new Promise((r) => s.emit('acao', action, r));
export const nextState = (s) => new Promise((r) => s.once('estado', r));
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
