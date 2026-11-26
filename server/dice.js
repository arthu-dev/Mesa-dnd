const SIDES = new Set([4, 6, 8, 10, 12, 20, 100]);
const RE = /^(\d*)d(\d+)(k[hl]\d+)?([+-]\d+)?$/;

export function rollDice(expr, rng = Math.random) {
  const clean = String(expr ?? '').replace(/\s+/g, '').toLowerCase();
  const m = RE.exec(clean);
  if (!m) throw new Error('rolagem inválida: use algo como 2d6+3');
  const count = m[1] === '' ? 1 : Number(m[1]);
  const sides = Number(m[2]);
  if (count < 1) throw new Error('rolagem inválida: pelo menos 1 dado');
  if (count > 100) throw new Error('máximo de 100 dados por rolagem');
  if (!SIDES.has(sides)) throw new Error(`não existe dado de ${sides} lados`);
  const modifier = m[4] ? Number(m[4]) : 0;
  const rolls = Array.from({ length: count }, () => Math.floor(rng() * sides) + 1);
  let kept = rolls;
  if (m[3]) {
    const n = Number(m[3].slice(2));
    if (n < 1 || n > count) throw new Error('rolagem inválida: quantidade a manter');
    const sorted = [...rolls].sort((a, b) => (m[3][1] === 'h' ? b - a : a - b));
    kept = sorted.slice(0, n);
  }
  const total = kept.reduce((s, v) => s + v, 0) + modifier;
  return { expr: clean, rolls, kept, modifier, total };
}
