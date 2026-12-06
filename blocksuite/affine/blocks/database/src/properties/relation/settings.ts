import { menu } from '@blocksuite/affine-components/context-menu';
import type { Property } from '@blocksuite/data-view';

import { postfixText } from '../computed/postfix.js';
import type { RelationPropertyData } from './define.js';

export function relationSettings(property: Property) {
  return [
    menu.subMenu({
      name: 'Linked database',
      postfix: postfixText(
        property.view.manager.dataSource.foreign
          ?.databases()
          .find(
            d => d.id === (property.data$.value as RelationPropertyData).target
          )?.name ?? 'None'
      ),
      options: {
        title: { text: 'Linked database' },
        items: (
          property.view.manager.dataSource.foreign?.databases() ?? []
        ).map(db =>
          menu.action({
            name: db.name,
            isSelected:
              (property.data$.value as RelationPropertyData).target === db.id,
            select: () => {
              property.dataUpdate(() => ({ target: db.id }));
            },
          })
        ),
      },
    }),
  ];
}
