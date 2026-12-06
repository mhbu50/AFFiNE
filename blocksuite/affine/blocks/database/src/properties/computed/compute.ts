import type { RollupFunction } from '../rollup/functions.js';

type Option = { id: string; value: string };

/** Turns a stored cell value into a plain JS value for formulas and rollups. */
export function plainValue(
  type: string,
  raw: unknown,
  data: Record<string, unknown> | undefined
): unknown {
  if (raw == null) return null;
  const options = (data?.options as Option[] | undefined) ?? [];
  switch (type) {
    case 'select':
      return options.find(o => o.id === raw)?.value ?? null;
    case 'multi-select':
      return Array.isArray(raw)
        ? raw.map(id => options.find(o => o.id === id)?.value ?? '')
        : null;
    case 'number':
    case 'progress':
    case 'date':
    case 'created-time':
      return typeof raw === 'number' ? raw : Number(raw);
    case 'checkbox':
      return !!raw;
    default:
      if (typeof raw === 'string' || typeof raw === 'number') return raw;
      if (typeof raw === 'boolean') return raw;
      if (Array.isArray(raw)) return raw.map(String);
      return String(raw);
  }
}

export const isEmptyValue = (v: unknown) =>
  v == null || v === '' || (Array.isArray(v) && v.length === 0);

export function computeRollup(
  values: unknown[],
  fn: RollupFunction
): number | string | null {
  const nums = values.filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v)
  );
  const nonEmpty = values.filter(v => !isEmptyValue(v));
  switch (fn) {
    case 'count':
      return values.length;
    case 'count-values':
      return nonEmpty.length;
    case 'sum':
      return nums.reduce((a, b) => a + b, 0);
    case 'avg':
      return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
    case 'min':
      return nums.length ? Math.min(...nums) : null;
    case 'max':
      return nums.length ? Math.max(...nums) : null;
    case 'percent-checked':
      return values.length
        ? (values.filter(v => v === true).length / values.length) * 100
        : null;
    case 'percent-not-empty':
      return values.length ? (nonEmpty.length / values.length) * 100 : null;
    case 'show':
      return nonEmpty
        .flatMap(v => (Array.isArray(v) ? v : [v]))
        .map(String)
        .join(', ');
    default:
      return null;
  }
}
