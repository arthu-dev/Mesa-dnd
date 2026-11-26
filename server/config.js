import { resolve } from 'node:path';
export const config = {
  port: Number(process.env.PORT ?? 3000),
  dataDir: resolve(process.env.MESA_DADOS ?? 'dados'),
  publicUrl: process.env.MESA_URL ?? null, // ex.: https://mesa.seudominio.com (endereço do túnel)
  maxPeople: 6,
};
