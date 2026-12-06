import { propertyType, t } from '@blocksuite/data-view';
import zod from 'zod';

import { relationSettings } from './settings.js';

export const relationPropertyType = propertyType('relation');

export type RelationPropertyData = {
  /** id of the database block whose rows can be linked */
  target: string | null;
};

export const relationPropertyModelConfig = relationPropertyType.modelConfig<
  RelationPropertyData,
  string[],
  string[]
>({
  name: 'Relation',
  settings: property => relationSettings(property),
  propertyData: {
    schema: zod.object({ target: zod.string().nullable() }),
    default: () => ({ target: null }),
  },
  jsonValue: {
    schema: zod.array(zod.string()),
    isEmpty: ({ value }) => value.length === 0,
    type: () => t.array.instance(t.string.instance()),
  },
  rawValue: {
    schema: zod.array(zod.string()),
    default: () => [],
    toString: ({ value, data, dataSource }) => {
      if (!data.target) return '';
      const rows = dataSource?.foreign?.rows(data.target) ?? [];
      return value
        .map(id => rows.find(r => r.id === id)?.title)
        .filter(Boolean)
        .join(', ');
    },
    fromString: ({ value, data, dataSource }) => {
      const rows = data.target
        ? (dataSource.foreign?.rows(data.target) ?? [])
        : [];
      const wanted = value
        .split(/[,،]/)
        .map(v => v.trim())
        .filter(Boolean);
      return {
        value: wanted
          .map(title => rows.find(r => r.title === title)?.id)
          .filter(Boolean),
      };
    },
    toJson: ({ value }) => value ?? [],
    fromJson: ({ value }) =>
      Array.isArray(value) && value.every(v => typeof v === 'string')
        ? value
        : undefined,
  },
});
