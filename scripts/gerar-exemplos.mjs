// Gera as peças de exemplo (originais, feitas com formas simples) em exemplos/.
// Uso: node scripts/gerar-exemplos.mjs   (precisa do Chrome instalado; variável CHROME para o caminho)
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startServer } from '../server/index.js';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'exemplos');
mkdirSync(out, { recursive: true });
const srv = await startServer({ dataDir: mkdtempSync(join(tmpdir(), 'mesa-ex-')), port: 0, quiet: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.goto(srv.url);

const files = await page.evaluate(`(async () => {
  const THREE = await import('three');
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const { STLExporter } = await import('three/addons/exporters/STLExporter.js');
  const b64 = (buf) => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
  const mat = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...extra });
  const mesh = (geo, c, x = 0, y = 0, z = 0, rot = [0, 0, 0]) => { const m = new THREE.Mesh(geo, typeof c === 'string' ? mat(c) : c); m.position.set(x, y, z); m.rotation.set(...rot); return m; };

  // Corpo básico: pernas, tronco, braços e cabeça.
  function corpo({ pele, roupa, calca, cabeca = 0.32, largura = 0.55, altura = 1 }) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(0.18, 0.7 * altura, 0.2), calca, -0.12, 0.35 * altura, 0));
    g.add(mesh(new THREE.BoxGeometry(0.18, 0.7 * altura, 0.2), calca, 0.12, 0.35 * altura, 0));
    g.add(mesh(new THREE.BoxGeometry(largura, 0.65 * altura, 0.32), roupa, 0, 1.02 * altura, 0));
    g.add(mesh(new THREE.BoxGeometry(0.14, 0.6 * altura, 0.16), roupa, -largura / 2 - 0.08, 1.0 * altura, 0));
    g.add(mesh(new THREE.BoxGeometry(0.14, 0.6 * altura, 0.16), roupa, largura / 2 + 0.08, 1.0 * altura, 0));
    g.add(mesh(new THREE.SphereGeometry(cabeca, 16, 12), pele, 0, 1.35 * altura + cabeca * 0.9, 0));
    return g;
  }
  const modelos = {};
  {
    const g = corpo({ pele: '#e8b894', roupa: '#8a8f99', calca: '#4a3b2c' });
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.33, 0.25, 16), '#9aa3ad', 0, 1.78, 0));         // elmo
    g.add(mesh(new THREE.BoxGeometry(0.06, 0.9, 0.04), mat('#d9dde2', { metalness: 0.8 }), 0.45, 1.25, 0.18)); // espada
    g.add(mesh(new THREE.BoxGeometry(0.22, 0.05, 0.08), '#5a3a1a', 0.45, 0.82, 0.18));
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 20), '#7a2222', -0.42, 1.0, 0.12, [Math.PI / 2, 0, 0])); // escudo
    modelos.guerreiro = g;
  }
  {
    const g = new THREE.Group();
    g.add(mesh(new THREE.ConeGeometry(0.42, 1.35, 16), '#3b4fa8', 0, 0.68, 0));               // manto
    g.add(mesh(new THREE.SphereGeometry(0.28, 16, 12), '#efc9a4', 0, 1.48, 0));
    g.add(mesh(new THREE.ConeGeometry(0.34, 0.7, 16), '#2c3a80', 0, 1.95, 0));                // chapéu
    g.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 20), '#2c3a80', 0, 1.62, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 8), '#6b4a2a', 0.45, 0.95, 0.1));  // cajado
    g.add(mesh(new THREE.SphereGeometry(0.1, 12, 10), mat('#7fe3ff', { emissive: '#2aa7d0' }), 0.45, 1.95, 0.1));
    g.add(mesh(new THREE.ConeGeometry(0.18, 0.45, 10), '#dddddd', 0, 1.2, 0.2, [Math.PI, 0, 0])); // barba
    modelos.mago = g;
  }
  {
    const g = corpo({ pele: '#6ea545', roupa: '#5b4a2e', calca: '#3c3122', cabeca: 0.3, largura: 0.45, altura: 0.75 });
    g.add(mesh(new THREE.ConeGeometry(0.09, 0.35, 8), '#6ea545', -0.32, 1.32, 0, [0, 0, Math.PI / 2]));  // orelhas
    g.add(mesh(new THREE.ConeGeometry(0.09, 0.35, 8), '#6ea545', 0.32, 1.32, 0, [0, 0, -Math.PI / 2]));
    g.add(mesh(new THREE.BoxGeometry(0.05, 0.4, 0.03), mat('#c9ccd0', { metalness: 0.7 }), 0.38, 0.75, 0.12)); // adaga
    modelos.goblin = g;
  }
  {
    const osso = '#e9e4d4';
    const g = new THREE.Group();
    for (const x of [-0.12, 0.12]) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 8), osso, x, 0.38, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), osso, 0, 1.05, 0));               // coluna
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.TorusGeometry(0.2 - i * 0.02, 0.025, 6, 16), osso, 0, 0.9 + i * 0.12, 0, [Math.PI / 2, 0, 0])); // costelas
    for (const x of [-0.3, 0.3]) g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 8), osso, x, 1.0, 0));
    g.add(mesh(new THREE.SphereGeometry(0.24, 14, 10), osso, 0, 1.6, 0));
    for (const x of [-0.08, 0.08]) g.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), '#222', x, 1.62, 0.2));
    g.add(mesh(new THREE.BoxGeometry(0.05, 0.8, 0.04), mat('#8d7f6a', { metalness: 0.4 }), 0.42, 1.0, 0.1)); // espada enferrujada
    modelos.esqueleto = g;
  }
  {
    const g = corpo({ pele: '#b98a5e', roupa: '#6a4b2b', calca: '#4b3520', cabeca: 0.36, largura: 0.9, altura: 1.15 });
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.06, 1.1, 10), '#5b3b1c', 0.72, 1.0, 0.15, [0.3, 0, 0])); // clava
    g.add(mesh(new THREE.ConeGeometry(0.05, 0.14, 6), '#f3eedd', -0.1, 1.86, 0.3));                         // presas
    g.add(mesh(new THREE.ConeGeometry(0.05, 0.14, 6), '#f3eedd', 0.1, 1.86, 0.3));
    modelos.ogro = g;
  }
  const res = {};
  const exp = new GLTFExporter();
  for (const [nome, obj] of Object.entries(modelos)) res[nome + '.glb'] = b64(await exp.parseAsync(obj, { binary: true }));

  // Barril em STL (sem cor).
  const pts = []; for (let i = 0; i <= 10; i++) { const y = i / 10; pts.push(new THREE.Vector2(0.35 + Math.sin(y * Math.PI) * 0.07, y * 1.0)); }
  const barril = new THREE.Mesh(new THREE.LatheGeometry(pts, 24));
  res['barril.stl'] = b64(new STLExporter().parse(barril, { binary: true }).buffer);

  // Fichas de imagem (retratos simples).
  const png = async (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const b = await new Promise((r) => c.toBlob(r, 'image/png')); return b64(await b.arrayBuffer()); };
  const fundo = (g, a, b) => { const gr = g.createRadialGradient(256, 200, 40, 256, 256, 360); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); };
  res['elfa.png'] = await png(512, 512, (g) => {
    fundo(g, '#7fc48a', '#1f4a2a');
    g.fillStyle = '#f0d9a0'; g.beginPath(); g.ellipse(256, 300, 150, 190, 0, 0, Math.PI * 2); g.fill(); // cabelo
    g.fillStyle = '#f2cfae'; g.beginPath(); g.moveTo(120, 250); g.lineTo(60, 170); g.lineTo(150, 230); g.fill(); g.beginPath(); g.moveTo(392, 250); g.lineTo(452, 170); g.lineTo(362, 230); g.fill();
    g.beginPath(); g.ellipse(256, 260, 105, 130, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2f6b3a'; for (const x of [215, 297]) { g.beginPath(); g.ellipse(x, 245, 14, 9, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#a45a4a'; g.lineWidth = 5; g.beginPath(); g.arc(256, 300, 30, 0.2, Math.PI - 0.2); g.stroke();
  });
  res['anao.png'] = await png(512, 512, (g) => {
    fundo(g, '#d79a5a', '#4a2a14');
    g.fillStyle = '#e2b08a'; g.beginPath(); g.ellipse(256, 230, 115, 120, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#8b3c1e'; g.beginPath(); g.moveTo(140, 250); g.quadraticCurveTo(256, 520, 372, 250); g.quadraticCurveTo(256, 330, 140, 250); g.fill(); // barba
    g.fillStyle = '#7d858f'; g.beginPath(); g.arc(256, 190, 120, Math.PI, 0); g.fill(); // elmo
    g.fillStyle = '#222'; for (const x of [215, 297]) { g.beginPath(); g.arc(x, 235, 10, 0, Math.PI * 2); g.fill(); }
  });
  res['lobo.png'] = await png(512, 512, (g) => {
    fundo(g, '#8fa3b8', '#20303f');
    g.fillStyle = '#6d6f73';
    g.beginPath(); g.moveTo(150, 120); g.lineTo(200, 230); g.lineTo(130, 260); g.fill();
    g.beginPath(); g.moveTo(362, 120); g.lineTo(312, 230); g.lineTo(382, 260); g.fill();
    g.beginPath(); g.moveTo(130, 230); g.quadraticCurveTo(256, 150, 382, 230); g.lineTo(300, 420); g.lineTo(212, 420); g.closePath(); g.fill();
    g.fillStyle = '#e8e2d6'; g.beginPath(); g.moveTo(205, 330); g.lineTo(256, 440); g.lineTo(307, 330); g.fill();
    g.fillStyle = '#ffd34d'; for (const x of [205, 307]) { g.beginPath(); g.ellipse(x, 260, 16, 10, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#111'; g.beginPath(); g.ellipse(256, 430, 20, 14, 0, 0, Math.PI * 2); g.fill();
  });

  // Mapa de teste: 1200×840 px, quadrados de 60 px (20×14).
  res['mapa-teste.png'] = await png(1200, 840, (g, w, h) => {
    g.fillStyle = '#5b8a3c'; g.fillRect(0, 0, w, h);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2500; i++) { g.fillStyle = rnd() > 0.5 ? '#6a9a48' : '#4e7a33'; g.fillRect(rnd() * w, rnd() * h, 3, 3); }
    g.strokeStyle = '#b89a68'; g.lineWidth = 90; g.lineCap = 'round'; g.beginPath(); g.moveTo(-20, 600); g.bezierCurveTo(300, 520, 500, 700, 1220, 480); g.stroke(); // estrada
    g.strokeStyle = '#3f7fb8'; g.lineWidth = 70; g.beginPath(); g.moveTo(760, -20); g.bezierCurveTo(700, 250, 880, 350, 820, 860); g.stroke(); // rio
    g.fillStyle = '#7b6a55'; g.fillRect(745, 440, 150, 70); // ponte
    for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * 380; if (Math.abs(x - 770) < 90) continue; g.fillStyle = '#2f5a24'; g.beginPath(); g.arc(x, y, 28 + rnd() * 18, 0, Math.PI * 2); g.fill(); g.fillStyle = '#3d7030'; g.beginPath(); g.arc(x - 6, y - 6, 18, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 8; i++) { g.fillStyle = '#8a8d8f'; g.beginPath(); g.arc(80 + rnd() * 600, 680 + rnd() * 140, 14 + rnd() * 14, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5;
    for (let x = 0; x <= w; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
  return res;
})()`);

for (const [name, data] of Object.entries(files)) writeFileSync(join(out, name), Buffer.from(data, 'base64'));
console.log('Gerados:', Object.keys(files).join(', '));
await browser.close();
await srv.close();
