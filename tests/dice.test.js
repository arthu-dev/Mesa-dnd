import { describe, it, expect } from 'vitest';
import { rollDice } from '../server/dice.js';

// rng that returns values producing the given die faces in order (for dX: face = floor(r*X)+1)
const rngFor = (sides, faces) => { let i = 0; return () => (faces[i++] - 1 + 0.5) / sides; };

describe('rollDice', () => {
  it('soma dados e modificador positivo', () => {
    const r = rollDice('2d6+3', rngFor(6, [4, 5]));
    expect(r.rolls).toEqual([4, 5]);
    expect(r.modifier).toBe(3);
    expect(r.total).toBe(12);
  });
  it('aceita modificador negativo', () => {
    expect(rollDice('1d20-1', rngFor(20, [10])).total).toBe(9);
  });
  it('dX rola um dado', () => {
    const r = rollDice('d8', rngFor(8, [7]));
    expect(r.rolls).toEqual([7]);
    expect(r.total).toBe(7);
  });
  it('2d20kh1 fica com o maior (vantagem)', () => {
    const r = rollDice('2d20kh1', rngFor(20, [3, 17]));
    expect(r.kept).toEqual([17]);
    expect(r.total).toBe(17);
  });
  it('2d20kl1 fica com o menor (desvantagem)', () => {
    const r = rollDice('2d20kl1', rngFor(20, [3, 17]));
    expect(r.kept).toEqual([3]);
    expect(r.total).toBe(3);
  });
  it('rejeita mais de 100 dados', () => {
    expect(() => rollDice('101d6')).toThrow(/máximo de 100 dados/);
  });
  it('rejeita dado que não existe', () => {
    expect(() => rollDice('2d7')).toThrow();
  });
  it('rejeita texto inválido', () => {
    expect(() => rollDice('abc')).toThrow(/rolagem inválida/);
  });
  it('aceita espaços e maiúsculas', () => {
    expect(rollDice(' 2D6 + 1 ', rngFor(6, [1, 1])).total).toBe(3);
  });
  it('todo resultado fica entre 1 e X', () => {
    for (let i = 0; i < 1000; i++) {
      const r = rollDice('1d20');
      expect(r.rolls[0]).toBeGreaterThanOrEqual(1);
      expect(r.rolls[0]).toBeLessThanOrEqual(20);
    }
  });
});
