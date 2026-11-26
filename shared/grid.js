// Matemática da grade. Sem dependências: usado no servidor e no navegador.
export const SIZE_SQUARES = { pequeno: 1, medio: 1, grande: 2, enorme: 3, imenso: 4 };
export const METERS_PER_SQUARE = 1.5;

export function snapToCell(x, z, grid) {
  return {
    col: Math.floor((x - grid.offsetX) / grid.cellSize),
    row: Math.floor((z - grid.offsetZ) / grid.cellSize),
  };
}

export function cellCenter(col, row, grid, size = 1) {
  return {
    x: grid.offsetX + (col + size / 2) * grid.cellSize,
    z: grid.offsetZ + (row + size / 2) * grid.cellSize,
  };
}

export function distanceMeters(a, b) {
  return Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row)) * METERS_PER_SQUARE;
}
