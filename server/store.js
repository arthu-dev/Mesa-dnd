import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { createRoom } from './room.js';

const file = (dir) => join(dir, 'mesa.json');

export function loadRoom(dir) {
  mkdirSync(dir, { recursive: true });
  if (!existsSync(file(dir))) {
    const room = createRoom();
    writeFileSync(file(dir), JSON.stringify(room, null, 1));
    return room;
  }
  try {
    return JSON.parse(readFileSync(file(dir), 'utf8'));
  } catch {
    throw new Error(`mesa.json está corrompido em ${dir}. Restaure um backup ou apague o arquivo para começar uma mesa nova.`);
  }
}

let chain = Promise.resolve();
export function saveRoom(dir, room) {
  const data = JSON.stringify(room, null, 1);
  chain = chain.then(async () => {
    await writeFile(file(dir) + '.tmp', data);
    await rename(file(dir) + '.tmp', file(dir));
  });
  return chain;
}

export function createSaver(dir, room, delayMs = 300) {
  let timer = null;
  return {
    schedule() {
      clearTimeout(timer);
      timer = setTimeout(() => { timer = null; saveRoom(dir, room).catch((e) => console.error('Erro ao salvar:', e)); }, delayMs);
    },
    async flush() {
      if (timer) { clearTimeout(timer); timer = null; }
      await saveRoom(dir, room);
    },
  };
}
