// Guardar coisas no navegador sem quebrar a mesa se ele não deixar
// (modo privado, armazenamento cheio ou bloqueado).
export function ler(chave, padrao = null) {
  try { const v = localStorage.getItem(chave); return v === null ? padrao : v; } catch { return padrao; }
}
export function gravar(chave, valor) {
  try { localStorage.setItem(chave, valor); return true; } catch { return false; }
}
