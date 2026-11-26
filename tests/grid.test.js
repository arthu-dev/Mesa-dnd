import { describe, it, expect } from 'vitest';
import { snapToCell, cellCenter, distanceMeters, SIZE_SQUARES } from '../shared/grid.js';

const g = { cellSize: 1, offsetX: 0, offsetZ: 0 };

describe('grade', () => {
  it('encaixa ponto dentro de um quadrado', () => {
    expect(snapToCell(2.9, 0.1, g)).toEqual({ col: 2, row: 0 });
  });
  it('funciona com coordenadas negativas', () => {
    expect(snapToCell(-0.2, -1.5, g)).toEqual({ col: -1, row: -2 });
  });
  it('deslocamento move os quadrados', () => {
    expect(snapToCell(0.4, 0.4, { cellSize: 1, offsetX: 0.5, offsetZ: 0.5 })).toEqual({ col: -1, row: -1 });
  });
  it('tamanho de quadrado diferente', () => {
    expect(snapToCell(5, 5, { cellSize: 2, offsetX: 0, offsetZ: 0 })).toEqual({ col: 2, row: 2 });
  });
  it('centro de miniatura média fica no meio do quadrado', () => {
    expect(cellCenter(1, 2, g)).toEqual({ x: 1.5, z: 2.5 });
  });
  it('centro de miniatura grande cai no cruzamento das linhas', () => {
    expect(cellCenter(1, 1, g, 2)).toEqual({ x: 2, z: 2 });
  });
  it('distância conta o maior lado × 1,5 m', () => {
    expect(distanceMeters({ col: 0, row: 0 }, { col: 3, row: 1 })).toBe(4.5);
  });
  it('diagonal também vale 1,5 m', () => {
    expect(distanceMeters({ col: 0, row: 0 }, { col: 2, row: 2 })).toBe(3);
  });
  it('categorias de tamanho', () => {
    expect(SIZE_SQUARES).toEqual({ pequeno: 1, medio: 1, grande: 2, enorme: 3, imenso: 4 });
  });
});
