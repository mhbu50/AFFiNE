import { menu } from '@blocksuite/affine-components/context-menu';
import type { Property } from '@blocksuite/data-view';

import type { FormulaPropertyData } from './define.js';

export function formulaSettings(property: Property) {
  const save = (expression: string) => {
    if (expression !== (property.data$.value as FormulaPropertyData).expression)
      property.dataUpdate(() => ({ expression }));
  };
  return [
    menu.input({
      initialValue: (property.data$.value as FormulaPropertyData).expression,
      placeholder: 'prop("Price") * prop("Qty")',
      onComplete: save,
      onBlur: save,
    }),
  ];
}
