import test from 'ava';
import {
  applyUpdate,
  Array as YArray,
  Doc as YDoc,
  encodeStateAsUpdate,
  Map as YMap,
  Text as YText,
} from 'yjs';

import {
  addDatabaseColumns,
  addDatabaseRows,
  addDatabaseViews,
  appendDocLinks,
  createDatabase,
  deleteDatabaseColumns,
  deleteDatabaseRows,
  listDatabases,
  readDatabase,
  updateDatabaseRow,
} from '../../plugins/copilot/mcp/database-doc';

function createPageDoc() {
  const doc = new YDoc({ guid: 'doc-1' });
  const blocks = doc.getMap('blocks');
  const block = (
    id: string,
    flavour: string,
    children: string[],
    props: Record<string, unknown> = {}
  ) => {
    const map = new YMap<unknown>();
    blocks.set(id, map);
    map.set('sys:id', id);
    map.set('sys:flavour', flavour);
    map.set('sys:version', 1);
    const array = new YArray<string>();
    array.push(children);
    map.set('sys:children', array);
    for (const [key, value] of Object.entries(props)) {
      map.set(`prop:${key}`, value);
    }
  };
  const title = new YText();
  title.insert(0, 'Life OS');
  block('page', 'affine:page', ['surface', 'note'], { title });
  block('surface', 'affine:surface', []);
  block('note', 'affine:note', [], { displayMode: 'both' });
  return doc;
}

function reload(doc: YDoc) {
  const copy = new YDoc({ guid: doc.guid });
  applyUpdate(copy, encodeStateAsUpdate(doc));
  return copy;
}

const columns = [
  {
    name: 'Status',
    type: 'select' as const,
    options: [{ value: 'Todo', color: 'gray' }, 'Done'],
  },
  { name: 'Project', type: 'multi-select' as const },
  { name: 'Due', type: 'date' as const },
  { name: 'Minutes', type: 'number' as const },
  { name: 'Progress', type: 'progress' as const },
  { name: 'Done?', type: 'checkbox' as const },
  { name: 'Notes', type: 'rich-text' as const },
  { name: 'URL', type: 'link' as const },
];

test('createDatabase writes a BlockSuite database block into the note', t => {
  const doc = createPageDoc();
  const created = createDatabase(doc, {
    title: 'Tasks',
    titleColumnName: 'Task',
    columns,
    views: [
      { type: 'table' },
      { type: 'kanban', groupBy: 'Status' },
      { type: 'calendar', startDate: 'Due' },
    ],
    rows: [
      {
        title: 'Write report',
        values: {
          Status: 'Todo',
          Project: ['Alpha', 'Beta'],
          Due: '2027-01-15',
          Minutes: 30,
          Progress: 140,
          'Done?': false,
          Notes: 'first draft',
          URL: 'https://example.com',
        },
      },
      { title: 'Ship it', values: { Status: 'Blocked' } },
    ],
  });

  const blocks = doc.getMap<YMap<unknown>>('blocks');
  const note = blocks.get('note')!;
  t.deepEqual((note.get('sys:children') as YArray<string>).toArray(), [
    created.databaseId,
  ]);

  const database = blocks.get(created.databaseId)!;
  t.is(database.get('sys:flavour'), 'affine:database');
  t.is(database.get('sys:version'), 3);
  t.true(database.get('prop:title') instanceof YText);
  t.true(database.get('prop:columns') instanceof YArray);
  t.true(database.get('prop:cells') instanceof YMap);

  t.is(created.columns[0].type, 'title');
  t.is(created.columns[0].name, 'Task');
  t.deepEqual(
    created.views.map(view => view.mode),
    ['table', 'kanban', 'calendar']
  );
  t.is(created.rowIds.length, 2);

  const kanban = (database.get('prop:views') as YArray<YMap<unknown>>)
    .get(1)
    .toJSON();
  t.like(kanban, {
    mode: 'kanban',
    groupBy: { type: 'groupBy', name: 'select' },
  });

  const rows = readDatabase(reload(doc), created.databaseId).rows;
  t.like(rows[0], {
    title: 'Write report',
    values: {
      Status: 'Todo',
      Project: ['Alpha', 'Beta'],
      Due: '2027-01-15',
      Minutes: 30,
      Progress: 100,
      'Done?': false,
      Notes: 'first draft',
      URL: 'https://example.com',
    },
  });
  // unknown select labels become new options
  t.is(rows[1].values.Status, 'Blocked');
  const status = created.columns.find(column => column.name === 'Status')!;
  t.is(status.options!.length, 3);
  t.is(status.options![0].color, 'var(--affine-v2-chip-label-grey)');
});

test('rows, columns and views can be changed after creation', t => {
  const doc = createPageDoc();
  const { databaseId, rowIds } = createDatabase(doc, {
    title: 'Habits',
    columns,
    rows: [{ title: 'Read', values: { Minutes: 20 } }],
  });

  updateDatabaseRow(doc, databaseId, rowIds[0], {
    title: 'Read 20 pages',
    values: { Minutes: null, 'Done?': true },
  });
  const added = addDatabaseRows(doc, databaseId, [
    { title: 'Walk' },
    { title: 'Temp' },
  ]);
  t.is(deleteDatabaseRows(doc, databaseId, [added[1], 'missing']), 1);
  const [streak] = addDatabaseColumns(doc, databaseId, [
    { name: 'Streak', type: 'number' },
  ]);
  addDatabaseViews(doc, databaseId, [{ type: 'kanban', groupBy: 'Done?' }]);
  updateDatabaseRow(doc, databaseId, added[0], { values: { Streak: 3 } });

  const content = readDatabase(reload(doc), databaseId);
  t.deepEqual(
    content.rows.map(row => row.title),
    ['Read 20 pages', 'Walk']
  );
  t.is(content.rows[0].values.Minutes, null);
  t.is(content.rows[0].values['Done?'], true);
  t.is(content.rows[1].values[streak.name], 3);
  t.like(content.views[1], { mode: 'kanban' });
  t.is(listDatabases(doc)[0].rowCount, 2);
});

test('invalid input is rejected with a readable error', t => {
  const doc = createPageDoc();
  const { databaseId } = createDatabase(doc, { title: 'X', columns });

  t.throws(() => addDatabaseRows(doc, databaseId, [{ values: { Nope: 1 } }]), {
    message: /Column "Nope" not found/,
  });
  t.throws(() => addDatabaseRows(doc, databaseId, [{ values: { Due: 'x' } }]), {
    message: /Invalid date/,
  });
  t.throws(
    () =>
      addDatabaseViews(doc, databaseId, [{ type: 'kanban', groupBy: 'Notes' }]),
    { message: /must be a column/ }
  );
  t.throws(
    () =>
      createDatabase(doc, {
        title: 'Y',
        columns: [
          { name: 'A', type: 'number' },
          { name: 'A', type: 'number' },
        ],
      }),
    { message: /Duplicate column/ }
  );
  t.throws(() => readDatabase(doc, 'missing'), { message: /not found/ });
});

test('appendDocLinks inserts linked-doc references', t => {
  const doc = createPageDoc();
  const [blockId] = appendDocLinks(doc, [
    { docId: 'target-doc', label: 'Home' },
  ]);
  const block = doc.getMap<YMap<unknown>>('blocks').get(blockId)!;
  const text = block.get('prop:text') as YText;
  t.deepEqual(text.toDelta(), [
    { insert: 'Home ' },
    {
      insert: ' ',
      attributes: { reference: { type: 'LinkedPage', pageId: 'target-doc' } },
    },
  ]);
});

test('relation, rollup and formula columns', t => {
  const doc = createPageDoc();
  const areas = createDatabase(doc, {
    docId: 'doc-1',
    title: 'Areas',
    columns: [],
    rows: [{ title: 'Health' }, { title: 'Career' }],
  } as never);
  const goals = createDatabase(doc, {
    title: 'Goals',
    columns: [
      { name: 'Weight', type: 'number' },
      { name: 'Area', type: 'relation', target: 'Areas' },
    ],
    rows: [
      { title: 'Run', values: { Weight: 3, Area: ['Health'] } },
      { title: 'Lift', values: { Weight: 2, Area: ['Health'] } },
      { title: 'Promotion', values: { Weight: 5, Area: ['Career'] } },
    ],
  });

  // the back-link, a rollup over it and a formula
  addDatabaseColumns(doc, areas.databaseId, [
    { name: 'Goals', type: 'relation', target: goals.databaseId },
    {
      name: 'Total weight',
      type: 'rollup',
      relation: 'Goals',
      property: 'Weight',
      fn: 'sum',
    },
    { name: 'Label', type: 'formula', expression: 'prop("Title") + "!"' },
    {
      name: 'Goal count',
      type: 'rollup',
      backlink: { database: 'Goals', column: 'Area' },
      fn: 'count',
    },
  ]);
  const health = areas.rowIds[0];
  updateDatabaseRow(doc, areas.databaseId, health, {
    values: { Goals: ['Run', 'Lift'] },
  });

  const content = readDatabase(doc, areas.databaseId);
  const row = content.rows.find(r => r.rowId === health);
  t.deepEqual(row?.values.Goals, ['Run', 'Lift']);
  t.is(row?.values['Total weight'], null, 'computed columns are not stored');

  const column = content.columns.find(c => c.name === 'Total weight');
  t.is(column?.type, 'rollup');

  // goals store row ids, not titles
  const goalRows = readDatabase(doc, goals.databaseId).rows;
  t.deepEqual(goalRows[0].values.Area, ['Health']);

  t.throws(
    () =>
      updateDatabaseRow(doc, areas.databaseId, health, {
        values: { 'Total weight': 1 },
      }),
    { message: /computed/ }
  );
  t.throws(
    () =>
      addDatabaseColumns(doc, areas.databaseId, [
        {
          name: 'Bad2',
          type: 'rollup',
          backlink: { database: 'Goals', column: 'Weight' },
        },
      ]),
    { message: /not a relation/ }
  );
  t.throws(
    () =>
      addDatabaseColumns(doc, areas.databaseId, [
        { name: 'Bad', type: 'relation', target: 'Nope' },
      ]),
    { message: /not found/ }
  );
  t.throws(
    () =>
      updateDatabaseRow(doc, goals.databaseId, goals.rowIds[0], {
        values: { Area: ['Missing'] },
      }),
    { message: /no row/ }
  );
});

test('deleteDatabaseColumns removes a column and its cells', t => {
  const doc = createPageDoc();
  const db = createDatabase(doc, {
    title: 'Tasks',
    columns: [
      { name: 'Status', type: 'select', options: ['Open', 'Done'] },
      { name: 'Hours', type: 'number' },
    ],
    views: [{ type: 'kanban', groupBy: 'Status' }],
    rows: [{ title: 'A', values: { Status: 'Open', Hours: 2 } }],
  });
  t.deepEqual(deleteDatabaseColumns(doc, db.databaseId, ['Hours']), ['Hours']);
  const content = readDatabase(doc, db.databaseId);
  t.deepEqual(
    content.columns.map(c => c.name),
    ['Title', 'Status']
  );
  t.false('Hours' in content.rows[0].values);
  t.throws(() => deleteDatabaseColumns(doc, db.databaseId, ['Title']), {
    message: /title column/,
  });
  t.throws(() => deleteDatabaseColumns(doc, db.databaseId, ['Nope']), {
    message: /not found/,
  });
});
