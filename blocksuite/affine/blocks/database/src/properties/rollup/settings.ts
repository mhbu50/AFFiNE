import { menu } from '@blocksuite/affine-components/context-menu';
import type { Property } from '@blocksuite/data-view';

import { postfixText } from '../computed/postfix.js';
import type { RelationPropertyData } from '../relation/define.js';
import type { RollupPropertyData } from './define.js';
import { ROLLUP_FUNCTIONS } from './functions.js';

export function rollupSettings(property: Property) {
  const ds = property.view.manager.dataSource;
  const data = () => property.data$.value as RollupPropertyData;
  const relations = () =>
    ds.properties$.value.filter(id => ds.propertyTypeGet(id) === 'relation');
  // relation columns of other databases that point at this one
  const backlinks = () => {
    const self = ds.foreign?.selfId();
    return (ds.foreign?.databases() ?? []).flatMap(db =>
      (ds.foreign?.properties(db.id) ?? [])
        .filter(p => p.type === 'relation')
        .filter(p => ds.foreign?.relationTarget?.(db.id, p.id) === self)
        .map(p => ({ db, column: p }))
    );
  };
  const targetOf = () => {
    const back = data().backlink;
    if (back) return back.database;
    const rel = data().relation;
    return rel
      ? (ds.propertyDataGet(rel) as RelationPropertyData).target
      : null;
  };
  const update = (patch: Partial<RollupPropertyData>) =>
    property.dataUpdate(old => ({ ...old, ...patch }));

  return [
    menu.subMenu({
      name: 'Relation',
      postfix: postfixText(
        data().backlink
          ? `${ds.foreign?.databases().find(d => d.id === data().backlink?.database)?.name ?? ''} ←`
          : data().relation
            ? ds.propertyNameGet(data().relation as string)
            : 'None'
      ),
      options: {
        title: { text: 'Linked rows' },
        items: [
          ...relations().map(id =>
            menu.action({
              name: ds.propertyNameGet(id),
              isSelected: !data().backlink && data().relation === id,
              select: () =>
                update({ relation: id, backlink: null, property: null }),
            })
          ),
          ...backlinks().map(({ db, column }) =>
            menu.action({
              name: `${db.name} ← ${column.name}`,
              isSelected:
                data().backlink?.database === db.id &&
                data().backlink?.column === column.id,
              select: () =>
                update({
                  relation: null,
                  backlink: { database: db.id, column: column.id },
                  property: null,
                }),
            })
          ),
        ],
      },
    }),
    menu.subMenu({
      name: 'Property',
      hide: () => !targetOf(),
      postfix: postfixText(
        ds.foreign
          ?.properties(targetOf() ?? '')
          .find(p => p.id === (data().property ?? 'title'))?.name ?? 'Title'
      ),
      options: {
        title: { text: 'Property of the linked rows' },
        items: (ds.foreign?.properties(targetOf() ?? '') ?? []).map(p =>
          menu.action({
            name: p.name,
            isSelected: (data().property ?? 'title') === p.id,
            select: () => update({ property: p.id }),
          })
        ),
      },
    }),
    menu.subMenu({
      name: 'Calculate',
      postfix: postfixText(
        ROLLUP_FUNCTIONS.find(f => f.id === data().fn)?.label ?? 'Count all'
      ),
      options: {
        title: { text: 'Calculate' },
        items: ROLLUP_FUNCTIONS.map(f =>
          menu.action({
            name: f.label,
            isSelected: data().fn === f.id,
            select: () => update({ fn: f.id }),
          })
        ),
      },
    }),
  ];
}
