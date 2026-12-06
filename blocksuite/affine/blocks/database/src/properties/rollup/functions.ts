export const ROLLUP_FUNCTIONS = [
  { id: 'count', label: 'Count all' },
  { id: 'count-values', label: 'Count not empty' },
  { id: 'sum', label: 'Sum' },
  { id: 'avg', label: 'Average' },
  { id: 'min', label: 'Min' },
  { id: 'max', label: 'Max' },
  { id: 'percent-checked', label: 'Percent checked' },
  { id: 'percent-not-empty', label: 'Percent not empty' },
  { id: 'show', label: 'Show values' },
] as const;
export type RollupFunction = (typeof ROLLUP_FUNCTIONS)[number]['id'];
