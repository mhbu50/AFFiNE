import { propertyType, t } from '@blocksuite/data-view';
import zod from 'zod';

import { formulaSettings } from './settings.js';

export const formulaPropertyType = propertyType('formula');

export type FormulaPropertyData = { expression: string };

export const formulaPropertyModelConfig = formulaPropertyType.modelConfig<
  FormulaPropertyData,
  number | string | boolean | null,
  number | string | boolean | null
>({
  name: 'Formula',
  settings: property => formulaSettings(property),
  propertyData: {
    schema: zod.object({ expression: zod.string() }),
    default: () => ({ expression: '' }),
  },
  jsonValue: {
    schema: zod.union([zod.number(), zod.string(), zod.boolean()]).nullable(),
    isEmpty: ({ value }) => value == null || value === '',
    type: () => t.unknown.instance(),
  },
  rawValue: {
    schema: zod.union([zod.number(), zod.string(), zod.boolean()]).nullable(),
    default: () => null,
    toString: ({ value }) => (value == null ? '' : String(value)),
    fromString: () => ({ value: null }),
    toJson: ({ value }) => value ?? null,
    setValue: () => {},
  },
});
