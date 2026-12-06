import { describe, expect, test } from 'vitest';

import { computeRollup, plainValue } from '../properties/computed/compute.js';
import { evaluateFormula } from '../properties/computed/formula-eval.js';

const vars: Record<string, number | string | boolean | null> = {
  Price: 12.5,
  Qty: 4,
  Done: true,
  Name: 'خطة',
};
const ctx = { prop: (name: string) => vars[name] ?? null };
const f = (expr: string) => evaluateFormula(expr, ctx);

describe('formula', () => {
  test('arithmetic and precedence', () => {
    expect(f('prop("Price") * prop("Qty")')).toBe(50);
    expect(f('-2 + 3 * 4')).toBe(10);
    expect(f('(1 + 2) * 3')).toBe(9);
    expect(f('round(10 / 3, 2)')).toBe(3.33);
  });
  test('strings, conditions and Arabic text', () => {
    expect(f('if(prop("Done"), "✓ " + prop("Name"), "…")')).toBe('✓ خطة');
    expect(f('prop("Qty") > 3 && prop("Price") < 20')).toBe(true);
    expect(f('concat("a", 1, true)')).toBe('a1true');
  });
  test('division by zero is empty, errors are reported not thrown', () => {
    expect(f('1 / 0')).toBeNull();
    expect(f('foo(1)')).toMatch(/^⚠ Unknown function/);
    expect(f('(1 +')).toMatch(/^⚠/);
    expect(f('')).toBeNull();
  });
});

describe('rollup', () => {
  test('numeric aggregates', () => {
    expect(computeRollup([1, 2, 6], 'sum')).toBe(9);
    expect(computeRollup([1, 2, 6], 'avg')).toBe(3);
    expect(computeRollup([1, 2, 6], 'min')).toBe(1);
    expect(computeRollup([1, 2, 6], 'max')).toBe(6);
    expect(computeRollup([], 'avg')).toBeNull();
  });
  test('counts and percentages', () => {
    expect(computeRollup(['a', null, ''], 'count')).toBe(3);
    expect(computeRollup(['a', null, ''], 'count-values')).toBe(1);
    expect(computeRollup([true, false, true, true], 'percent-checked')).toBe(
      75
    );
    expect(computeRollup([], 'percent-checked')).toBeNull();
  });
  test('show joins values', () => {
    expect(computeRollup(['x', ['y', 'z'], null], 'show')).toBe('x, y, z');
  });
});

describe('plainValue', () => {
  const data = { options: [{ id: 'o1', value: 'عالية' }] };
  test('maps select ids to their text', () => {
    expect(plainValue('select', 'o1', data)).toBe('عالية');
    expect(plainValue('multi-select', ['o1'], data)).toEqual(['عالية']);
    expect(plainValue('checkbox', 1, undefined)).toBe(true);
    expect(plainValue('number', 5, undefined)).toBe(5);
  });
});
