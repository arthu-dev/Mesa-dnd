// Partes extras do servidor (uploads, áudio) se registram aqui.
import { installUploads } from './uploads.js';
export async function installPlugins(ctx) {
  installUploads(ctx);
}
