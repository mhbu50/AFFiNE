import { propertyType, t } from '@blocksuite/data-view';
import zod from 'zod';

import { rollupSettings } from './settings.js';

export const rollupPropertyType = propertyType('rollup');

import type { RollupFunction } from './functions.js';

export type RollupPropertyData = {
  /** relation column of this database to follow */
  relation: string | null;
  /**
   * Instead of following a relation of this database, collect the rows of
   * another database whose relation column links back to this row.
   */
  backlink?: { database: string; column: string } | null;
  /** column of the linked database to aggregate ('title' for the name) */
  property: string | null;
  fn: RollupFunction;
};

export const rollupPropertyModelConfig = rollupPropertyType.modelConfig<
  RollupPropertyData,
  number | string | null,
  number | string | null
>({
  name: 'Rollup',
  settings: property => rollupSettings(property),
  propertyData: {
    schema: zod.object({
      relation: zod.string().nullable(),
      backlink: zod
        .object({ database: zod.string(), column: zod.string() })
        .nullable()
        .optional(),
      property: zod.string().nullable(),
      fn: zod.string() as unknown as zod.ZodType<RollupFunction>,
    }),
    default: () => ({ relation: null, property: null, fn: 'count' }),
  },
  jsonValue: {
    schema: zod.union([zod.number(), zod.string()]).nullable(),
    isEmpty: ({ value }) => value == null || value === '',
    type: () => t.unknown.instance(),
  },
  rawValue: {
    schema: zod.union([zod.number(), zod.string()]).nullable(),
    default: () => null,
    toString: ({ value }) => (value == null ? '' : String(value)),
    fromString: () => ({ value: null }),
    toJson: ({ value }) => value ?? null,
    setValue: () => {},
  },
});
