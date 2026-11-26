// Partes extras do servidor (uploads, áudio) se registram aqui.
import { installUploads } from './uploads.js';
import { installAudio } from './audio.js';
export async function installPlugins(ctx) {
  installUploads(ctx);
  installAudio(ctx);
}
