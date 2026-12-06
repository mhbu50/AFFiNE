/**
 * Structured edits on AFFiNE (BlockSuite) documents through the Yjs API:
 * database blocks (columns, views, rows, cells) and linked-doc references.
 *
 * The markdown pipeline used by `create_document` / `update_document` cannot
 * express these, so the workspace MCP server uses this module for them.
 *
 * Storage layout (mirrors `@blocksuite/affine-model` DatabaseBlockSchema):
 * - `doc.getMap('blocks')` holds every block as a Y.Map keyed by block id
 * - a database block keeps `prop:columns` (Y.Array<Y.Map>), `prop:views`
 *   (Y.Array<Y.Map>), `prop:cells` (Y.Map rowId -> Y.Map columnId -> Y.Map)
 *   and `prop:title` (Y.Text)
 * - every row is an `affine:paragraph` child whose `prop:text` is the title
 */
import { nanoid } from 'nanoid';
import {
  Array as YArray,
  type Doc as YDoc,
  Map as YMap,
  Text as YText,
} from 'yjs';

export const DATABASE_COLUMN_TYPES = [
  'rich-text',
  'number',
  'select',
  'multi-select',
  'date',
  'checkbox',
  'progress',
  'link',
  'relation',
  'rollup',
  'formula',
] as const;

export const ROLLUP_FUNCTIONS = [
  'count',
  'count-values',
  'sum',
  'avg',
  'min',
  'max',
  'percent-checked',
  'percent-not-empty',
  'show',
] as const;
export type DatabaseColumnType = (typeof DATABASE_COLUMN_TYPES)[number];

export const DATABASE_VIEW_TYPES = ['table', 'kanban', 'calendar'] as const;
export type DatabaseViewType = (typeof DATABASE_VIEW_TYPES)[number];

export const SELECT_OPTION_COLORS = [
  'red',
  'magenta',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'grey',
  'white',
] as const;
export type SelectOptionColor = (typeof SELECT_OPTION_COLORS)[number];

const COLOR_ALIASES: Record<string, SelectOptionColor> = {
  pink: 'magenta',
  gray: 'grey',
  default: 'grey',
  brown: 'orange',
};

export interface SelectOptionInput {
  value: string;
  color?: string;
}

export interface DatabaseColumnInput {
  name: string;
  type: DatabaseColumnType;
  /** select / multi-select options, either labels or `{ value, color }` */
  options?: Array<string | SelectOptionInput>;
  /** relation: id or title of the database whose rows can be linked */
  target?: string;
  /** rollup: name of a relation column of this database */
  relation?: string;
  /** rollup: column of the linked database to aggregate, default its title */
  property?: string;
  /** rollup: count, sum, avg, min, max, percent-checked, ... */
  fn?: (typeof ROLLUP_FUNCTIONS)[number];
  /** formula: e.g. prop("Price") * prop("Qty") */
  expression?: string;
  /**
   * rollup: instead of "relation", collect the rows of another database
   * whose relation column points back at each row of this one.
   */
  backlink?: { database: string; column: string };
}

export interface DatabaseViewInput {
  type: DatabaseViewType;
  name?: string;
  /** kanban: name or id of a select / multi-select / checkbox column */
  groupBy?: string;
  /** calendar: name or id of the date column used as start */
  startDate?: string;
  /** calendar: name or id of the date column used as end */
  endDate?: string;
}

export type CellInput = string | number | boolean | string[] | null;

export interface DatabaseRowInput {
  title?: string;
  /** keyed by column name or column id */
  values?: Record<string, CellInput>;
}

export interface CreateDatabaseInput {
  title: string;
  /** title column header, default `Title` */
  titleColumnName?: string;
  columns: DatabaseColumnInput[];
  views?: DatabaseViewInput[];
  rows?: DatabaseRowInput[];
}

export interface DatabaseOptionInfo {
  id: string;
  value: string;
  color: string;
}

export interface DatabaseColumnInfo {
  id: string;
  name: string;
  type: string;
  options?: DatabaseOptionInfo[];
}

export interface DatabaseViewInfo {
  id: string;
  name: string;
  mode: string;
}

export interface DatabaseRowInfo {
  rowId: string;
  title: string;
  values: Record<string, unknown>;
}

export interface DatabaseInfo {
  databaseId: string;
  title: string;
  columns: DatabaseColumnInfo[];
  views: DatabaseViewInfo[];
  rowCount: number;
}

export interface DatabaseContent extends DatabaseInfo {
  rows: DatabaseRowInfo[];
}

export class DatabaseDocError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseDocError';
  }
}

const SYS_ID = 'sys:id';
const SYS_FLAVOUR = 'sys:flavour';
const SYS_VERSION = 'sys:version';
const SYS_CHILDREN = 'sys:children';

const DATABASE_FLAVOUR = 'affine:database';
const DATABASE_VERSION = 3;
const PARAGRAPH_FLAVOUR = 'affine:paragraph';
const NOTE_FLAVOUR = 'affine:note';
const PAGE_FLAVOUR = 'affine:page';

const REFERENCE_NODE = ' ';
const DEFAULT_COLUMN_WIDTH = 180;
const TITLE_COLUMN_WIDTH = 260;

const colorVar = (color: SelectOptionColor) =>
  `var(--affine-v2-chip-label-${color})`;

const normalizeColor = (
  color: string | undefined,
  fallbackIndex: number
): string => {
  if (color) {
    if (color.startsWith('var(')) return color;
    const key = color.trim().toLowerCase();
    const named =
      COLOR_ALIASES[key] ??
      (SELECT_OPTION_COLORS as readonly string[]).find(c => c === key);
    if (named) return colorVar(named as SelectOptionColor);
  }
  // skip `white` when cycling, it is hard to read
  const palette = SELECT_OPTION_COLORS.slice(0, -1);
  return colorVar(palette[fallbackIndex % palette.length]);
};

function blocksOf(doc: YDoc) {
  return doc.getMap<YMap<unknown>>('blocks');
}

function getBlock(doc: YDoc, blockId: string) {
  const block = blocksOf(doc).get(blockId);
  return block instanceof YMap ? block : undefined;
}

function childrenOf(block: YMap<unknown>): YArray<string> {
  let children = block.get(SYS_CHILDREN);
  if (!(children instanceof YArray)) {
    children = new YArray<string>();
    block.set(SYS_CHILDREN, children);
  }
  return children as YArray<string>;
}

function textOf(value: unknown): string {
  if (value instanceof YText) return value.toString();
  if (typeof value === 'string') return value;
  return '';
}

function newBlock(
  doc: YDoc,
  flavour: string,
  version: number,
  props: Record<string, unknown> = {}
) {
  const id = nanoid();
  const block = new YMap<unknown>();
  blocksOf(doc).set(id, block);
  block.set(SYS_ID, id);
  block.set(SYS_FLAVOUR, flavour);
  block.set(SYS_VERSION, version);
  block.set(SYS_CHILDREN, new YArray<string>());
  for (const [key, value] of Object.entries(props)) {
    block.set(`prop:${key}`, value);
  }
  return { id, block };
}

function newText(content = '') {
  const text = new YText();
  if (content) text.insert(0, content);
  return text;
}

/** Recursively converts plain JSON into Y types (BlockSuite `native2Y`). */
function toY(value: unknown): unknown {
  if (Array.isArray(value)) {
    const array = new YArray<unknown>();
    array.push(value.map(toY));
    return array;
  }
  if (value && typeof value === 'object' && !(value instanceof YText)) {
    const map = new YMap<unknown>();
    for (const [key, item] of Object.entries(value)) {
      if (item !== undefined) map.set(key, toY(item));
    }
    return map;
  }
  return value;
}

/** Recursively converts Y types into plain JSON. */
function fromY(value: unknown): unknown {
  if (value instanceof YText) return value.toString();
  if (value instanceof YArray) return value.toArray().map(fromY);
  if (value instanceof YMap) {
    const result: Record<string, unknown> = {};
    for (const [key, item] of value.entries()) result[key] = fromY(item);
    return result;
  }
  return value;
}

/** The note block new content is appended to (first page-mode note). */
function findContentNote(doc: YDoc): YMap<unknown> {
  const blocks = blocksOf(doc);
  let page: YMap<unknown> | undefined;
  for (const block of blocks.values()) {
    if (block instanceof YMap && block.get(SYS_FLAVOUR) === PAGE_FLAVOUR) {
      page = block;
      break;
    }
  }
  if (!page) throw new DatabaseDocError('Document has no root page block.');

  const notes = childrenOf(page)
    .toArray()
    .map(id => blocks.get(id))
    .filter(
      (block): block is YMap<unknown> =>
        block instanceof YMap && block.get(SYS_FLAVOUR) === NOTE_FLAVOUR
    );
  const note =
    notes.find(n => {
      const mode = n.get('prop:displayMode');
      return mode === undefined || mode !== 'edgeless';
    }) ?? notes[0];
  if (note) return note;

  const created = newBlock(doc, NOTE_FLAVOUR, 1, {
    xywh: '[0,0,800,95]',
    background: { dark: '#252525', light: '#ffffff' },
    index: 'a0',
    hidden: false,
    displayMode: 'both',
  });
  childrenOf(page).push([created.id]);
  return created.block;
}

function getDatabaseBlock(doc: YDoc, databaseId: string) {
  const block = getBlock(doc, databaseId);
  if (!block || block.get(SYS_FLAVOUR) !== DATABASE_FLAVOUR) {
    throw new DatabaseDocError(`Database ${databaseId} not found.`);
  }
  return block;
}

function columnsOf(database: YMap<unknown>) {
  let columns = database.get('prop:columns');
  if (!(columns instanceof YArray)) {
    columns = new YArray<YMap<unknown>>();
    database.set('prop:columns', columns);
  }
  return columns as YArray<YMap<unknown>>;
}

function viewsOf(database: YMap<unknown>) {
  let views = database.get('prop:views');
  if (!(views instanceof YArray)) {
    views = new YArray<YMap<unknown>>();
    database.set('prop:views', views);
  }
  return views as YArray<YMap<unknown>>;
}

function cellsOf(database: YMap<unknown>) {
  let cells = database.get('prop:cells');
  if (!(cells instanceof YMap)) {
    cells = new YMap<YMap<unknown>>();
    database.set('prop:cells', cells);
  }
  return cells as YMap<YMap<unknown>>;
}

function columnOptions(column: YMap<unknown>): YArray<YMap<unknown>> | null {
  const data = column.get('data');
  if (!(data instanceof YMap)) return null;
  const options = data.get('options');
  return options instanceof YArray ? (options as YArray<YMap<unknown>>) : null;
}

function describeColumn(column: YMap<unknown>): DatabaseColumnInfo {
  const info: DatabaseColumnInfo = {
    id: String(column.get('id') ?? ''),
    name: String(column.get('name') ?? ''),
    type: String(column.get('type') ?? ''),
  };
  const options = columnOptions(column);
  if (options) {
    info.options = options.toArray().map(option => ({
      id: String(option.get('id') ?? ''),
      value: String(option.get('value') ?? ''),
      color: String(option.get('color') ?? ''),
    }));
  }
  return info;
}

function findColumn(database: YMap<unknown>, key: string) {
  const columns = columnsOf(database).toArray();
  return (
    columns.find(c => c.get('id') === key) ??
    columns.find(c => c.get('name') === key) ??
    columns.find(
      c =>
        String(c.get('name') ?? '')
          .trim()
          .toLowerCase() === key.trim().toLowerCase()
    )
  );
}

function titleColumnOf(database: YMap<unknown>) {
  return columnsOf(database)
    .toArray()
    .find(c => c.get('type') === 'title');
}

interface ColumnContext {
  doc: YDoc;
  /** id of the database the column is added to */
  selfId: string;
  /** columns of the database being built, already converted to plain objects */
  siblings: Array<Record<string, unknown>>;
}

function findDatabaseByKey(doc: YDoc, key: string): string {
  const wanted = key.trim();
  const matches: string[] = [];
  for (const [id, block] of blocksOf(doc).entries()) {
    if (!(block instanceof YMap) || block.get(SYS_FLAVOUR) !== DATABASE_FLAVOUR)
      continue;
    if (id === wanted || textOf(block.get('prop:title')).trim() === wanted) {
      matches.push(id);
    }
  }
  if (matches.length !== 1) {
    throw new DatabaseDocError(
      matches.length
        ? `More than one database is called "${key}", use its id.`
        : `Database "${key}" not found in this document.`
    );
  }
  return matches[0];
}

function buildColumn(
  input: DatabaseColumnInput,
  ctx?: ColumnContext
): Record<string, unknown> {
  if (!(DATABASE_COLUMN_TYPES as readonly string[]).includes(input.type)) {
    throw new DatabaseDocError(
      `Unsupported column type "${input.type}" for column "${input.name}".`
    );
  }
  const data: Record<string, unknown> = {};
  if (input.type === 'select' || input.type === 'multi-select') {
    const seen = new Set<string>();
    data.options = (input.options ?? [])
      .map(option => (typeof option === 'string' ? { value: option } : option))
      .filter(option => {
        const value = option.value?.trim();
        if (!value || seen.has(value)) return false;
        seen.add(value);
        return true;
      })
      .map((option, index) => ({
        id: nanoid(),
        value: option.value.trim(),
        color: normalizeColor(option.color, index),
      }));
  }
  if (input.type === 'relation') {
    if (!input.target || !ctx) {
      throw new DatabaseDocError(
        `Relation column "${input.name}" needs "target" (a database id or title).`
      );
    }
    data.target = findDatabaseByKey(ctx.doc, input.target);
  }
  if (input.type === 'rollup') {
    if ((!input.relation && !input.backlink) || !ctx) {
      throw new DatabaseDocError(
        `Rollup column "${input.name}" needs "relation" (a relation column of this database) or "backlink" (a relation column of another database that links here).`
      );
    }
    const fn = input.fn ?? 'count';
    if (!(ROLLUP_FUNCTIONS as readonly string[]).includes(fn)) {
      throw new DatabaseDocError(
        `Rollup "${input.name}": unknown fn "${fn}", use ${ROLLUP_FUNCTIONS.join(', ')}.`
      );
    }
    let targetId: string;
    if (input.backlink) {
      targetId = findDatabaseByKey(ctx.doc, input.backlink.database);
      const other = getDatabaseBlock(ctx.doc, targetId);
      const column = findColumn(other, input.backlink.column);
      const linked = column
        ? (fromY(column.get('data')) as Record<string, unknown>)?.target
        : undefined;
      if (!column || column.get('type') !== 'relation') {
        throw new DatabaseDocError(
          `Rollup "${input.name}": "${input.backlink.column}" is not a relation column of "${input.backlink.database}".`
        );
      }
      if (linked !== ctx.selfId) {
        throw new DatabaseDocError(
          `Rollup "${input.name}": "${input.backlink.column}" does not link to this database.`
        );
      }
      data.relation = null;
      data.backlink = { database: targetId, column: String(column.get('id')) };
    } else {
      const relation = ctx.siblings.find(
        c =>
          c.type === 'relation' &&
          (c.name === input.relation || c.id === input.relation)
      );
      if (!relation) {
        throw new DatabaseDocError(
          `Rollup "${input.name}": relation column "${input.relation}" not found (it must come first).`
        );
      }
      targetId = String((relation.data as Record<string, unknown>).target);
      data.relation = relation.id;
    }
    let property = 'title';
    if (input.property && input.property !== 'title') {
      const column = findColumn(
        getDatabaseBlock(ctx.doc, targetId),
        input.property
      );
      if (!column) {
        throw new DatabaseDocError(
          `Rollup "${input.name}": column "${input.property}" not found in the linked database.`
        );
      }
      property = String(column.get('id'));
    }
    data.property = property;
    data.fn = fn;
  }
  if (input.type === 'formula') {
    data.expression = input.expression ?? '';
  }
  return { id: nanoid(), type: input.type, name: input.name, data };
}

function resolveOptionId(column: YMap<unknown>, label: string): string {
  const value = label.trim();
  let options = columnOptions(column);
  if (!options) {
    let data = column.get('data');
    if (!(data instanceof YMap)) {
      data = new YMap<unknown>();
      column.set('data', data);
    }
    options = new YArray<YMap<unknown>>();
    (data as YMap<unknown>).set('options', options);
  }
  const existing = options
    .toArray()
    .find(o => o.get('id') === value || o.get('value') === value);
  if (existing) return String(existing.get('id'));

  const id = nanoid();
  options.push([
    toY({
      id,
      value,
      color: normalizeColor(undefined, options.length),
    }) as YMap<unknown>,
  ]);
  return id;
}

function toTimestamp(value: string | number, column: string): number {
  if (typeof value === 'number') return value;
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    throw new DatabaseDocError(
      `Invalid date "${value}" for column "${column}", use ISO 8601.`
    );
  }
  return parsed;
}

function toCellValue(
  column: YMap<unknown>,
  input: CellInput,
  doc: YDoc
): unknown {
  const type = String(column.get('type'));
  const name = String(column.get('name'));
  if (input === null) return undefined;
  switch (type) {
    case 'rich-text':
      return newText(Array.isArray(input) ? input.join(', ') : String(input));
    case 'link':
      return String(input);
    case 'number': {
      const number = Number(input);
      if (Number.isNaN(number)) {
        throw new DatabaseDocError(`Column "${name}" expects a number.`);
      }
      return number;
    }
    case 'progress': {
      const number = Number(input);
      if (Number.isNaN(number)) {
        throw new DatabaseDocError(`Column "${name}" expects 0-100.`);
      }
      return Math.max(0, Math.min(100, Math.round(number)));
    }
    case 'checkbox':
      return typeof input === 'string'
        ? ['true', 'yes', '1', 'x', '✓', '✅'].includes(
            input.trim().toLowerCase()
          )
        : Boolean(input);
    case 'date':
      if (Array.isArray(input) || typeof input === 'boolean') {
        throw new DatabaseDocError(`Column "${name}" expects a date.`);
      }
      return toTimestamp(input, name);
    case 'select': {
      const label = Array.isArray(input) ? input[0] : String(input);
      return label ? resolveOptionId(column, label) : undefined;
    }
    case 'multi-select': {
      const labels = Array.isArray(input) ? input : [String(input)];
      return labels
        .map(label => String(label).trim())
        .filter(Boolean)
        .map(label => resolveOptionId(column, label));
    }
    case 'relation': {
      const targetId = String(
        (fromY(column.get('data')) as Record<string, unknown>)?.target ?? ''
      );
      const target = getBlock(doc, targetId);
      if (!target) {
        throw new DatabaseDocError(`Column "${name}" has no linked database.`);
      }
      const rows = childrenOf(target)
        .toArray()
        .map(id => ({
          id,
          title: textOf(getBlock(doc, id)?.get('prop:text')),
        }));
      const labels = Array.isArray(input) ? input : [String(input)];
      return labels
        .map(label => String(label).trim())
        .filter(Boolean)
        .map(label => {
          const row =
            rows.find(r => r.id === label) ??
            rows.find(r => r.title.trim() === label);
          if (!row) {
            throw new DatabaseDocError(
              `Column "${name}": no row "${label}" in the linked database.`
            );
          }
          return row.id;
        });
    }
    case 'rollup':
    case 'formula':
      throw new DatabaseDocError(
        `Column "${name}" is computed (${type}) and cannot be written.`
      );
    default:
      throw new DatabaseDocError(
        `Column "${name}" of type "${type}" cannot be written.`
      );
  }
}

function fromCellValue(
  column: YMap<unknown>,
  value: unknown,
  doc: YDoc
): unknown {
  const type = String(column.get('type'));
  if (value === undefined || value === null) return null;
  const optionLabel = (id: unknown) =>
    columnOptions(column)
      ?.toArray()
      .find(o => o.get('id') === id)
      ?.get('value') ?? null;
  switch (type) {
    case 'select':
      return optionLabel(value);
    case 'multi-select':
      return (fromY(value) as unknown[]).map(optionLabel).filter(Boolean);
    case 'date':
      return typeof value === 'number'
        ? new Date(value).toISOString().slice(0, 10)
        : value;
    case 'rich-text':
      return textOf(value);
    case 'relation':
      return ((fromY(value) as string[]) ?? []).map(id =>
        textOf(getBlock(doc, id)?.get('prop:text'))
      );
    case 'rollup':
    case 'formula':
      // computed by the editor from live data, nothing is stored
      return null;
    default:
      return fromY(value);
  }
}

function setRowValues(
  doc: YDoc,
  database: YMap<unknown>,
  rowId: string,
  values: Record<string, CellInput>
) {
  const cells = cellsOf(database);
  let row = cells.get(rowId);
  if (!(row instanceof YMap)) {
    row = new YMap<unknown>();
    cells.set(rowId, row);
  }
  for (const [key, input] of Object.entries(values)) {
    const column = findColumn(database, key);
    if (!column) {
      throw new DatabaseDocError(`Column "${key}" not found.`);
    }
    if (column.get('type') === 'title') {
      throw new DatabaseDocError(
        `Column "${key}" is the title column, set the row "title" instead.`
      );
    }
    const columnId = String(column.get('id'));
    const value = toCellValue(column, input, doc);
    if (value === undefined) {
      (row as YMap<unknown>).delete(columnId);
      continue;
    }
    const cell = new YMap<unknown>();
    cell.set('columnId', columnId);
    cell.set('value', value);
    (row as YMap<unknown>).set(columnId, cell);
  }
}

function buildView(
  database: YMap<unknown>,
  input: DatabaseViewInput,
  titleColumnId: string
): Record<string, unknown> {
  const columns = columnsOf(database).toArray().map(describeColumn);
  const filter = { type: 'group', op: 'and', conditions: [] };
  const id = nanoid();
  const resolve = (key: string | undefined, types: string[], what: string) => {
    if (!key) {
      return columns.find(c => types.includes(c.type));
    }
    const column = findColumn(database, key);
    const info = column ? describeColumn(column) : undefined;
    if (!info || !types.includes(info.type)) {
      throw new DatabaseDocError(
        `${what} "${key}" must be a column of type ${types.join(' / ')}.`
      );
    }
    return info;
  };

  switch (input.type) {
    case 'table':
      return {
        id,
        name: input.name ?? 'Table View',
        mode: 'table',
        columns: columns.map(c => ({
          id: c.id,
          width: c.type === 'title' ? TITLE_COLUMN_WIDTH : DEFAULT_COLUMN_WIDTH,
        })),
        filter,
        header: { titleColumn: titleColumnId, iconColumn: 'type' },
      };
    case 'kanban': {
      const group = resolve(
        input.groupBy,
        ['select', 'multi-select', 'checkbox'],
        'Kanban groupBy'
      );
      if (!group) {
        throw new DatabaseDocError(
          'A kanban view needs a select, multi-select or checkbox column.'
        );
      }
      return {
        id,
        name: input.name ?? 'Kanban View',
        mode: 'kanban',
        columns: columns.map(c => ({ id: c.id })),
        filter,
        groupBy: {
          type: 'groupBy',
          columnId: group.id,
          name: group.type === 'checkbox' ? 'boolean' : group.type,
          hideEmpty: group.type === 'checkbox',
        },
        header: { titleColumn: titleColumnId, iconColumn: 'type' },
        groupProperties: [],
      };
    }
    case 'calendar': {
      const start = resolve(input.startDate, ['date'], 'Calendar startDate');
      if (!start) {
        throw new DatabaseDocError('A calendar view needs a date column.');
      }
      const end = input.endDate
        ? resolve(input.endDate, ['date'], 'Calendar endDate')
        : undefined;
      return {
        id,
        name: input.name ?? 'Calendar View',
        mode: 'calendar',
        filter,
        date: { startColumnId: start.id, endColumnId: end?.id },
        card: { titleColumnId: titleColumnId, visiblePropertyIds: [] },
        sources: { workspaceCalendar: { enabled: true } },
        ui: {},
      };
    }
    default:
      throw new DatabaseDocError(
        `Unsupported view type "${(input as DatabaseViewInput).type}".`
      );
  }
}

function addRowBlocks(
  doc: YDoc,
  database: YMap<unknown>,
  rows: DatabaseRowInput[]
): string[] {
  const ids: string[] = [];
  for (const row of rows) {
    const { id } = newBlock(doc, PARAGRAPH_FLAVOUR, 1, {
      type: 'text',
      text: newText(row.title ?? ''),
    });
    childrenOf(database).push([id]);
    if (row.values) setRowValues(doc, database, id, row.values);
    ids.push(id);
  }
  return ids;
}

function describeDatabase(
  doc: YDoc,
  databaseId: string,
  database: YMap<unknown>
): DatabaseInfo {
  return {
    databaseId,
    title: textOf(database.get('prop:title')),
    columns: columnsOf(database).toArray().map(describeColumn),
    views: viewsOf(database)
      .toArray()
      .map(view => ({
        id: String(view.get('id') ?? ''),
        name: String(view.get('name') ?? ''),
        mode: String(view.get('mode') ?? ''),
      })),
    rowCount: childrenOf(database)
      .toArray()
      .filter(id => getBlock(doc, id)).length,
  };
}

// ---------------------------------------------------------------------------
// public API
// ---------------------------------------------------------------------------

export function createDatabase(
  doc: YDoc,
  input: CreateDatabaseInput
): DatabaseInfo & { rowIds: string[] } {
  const names = new Set<string>();
  for (const column of input.columns) {
    const key = column.name.trim();
    if (!key) throw new DatabaseDocError('Column names cannot be empty.');
    if (names.has(key)) {
      throw new DatabaseDocError(`Duplicate column name "${key}".`);
    }
    names.add(key);
  }

  const note = findContentNote(doc);
  const titleColumn = {
    id: nanoid(),
    type: 'title',
    name: input.titleColumnName?.trim() || 'Title',
    data: {},
  };
  const { id: databaseId, block: database } = newBlock(
    doc,
    DATABASE_FLAVOUR,
    DATABASE_VERSION,
    {
      title: newText(input.title),
      columns: new YArray<YMap<unknown>>(),
      views: new YArray<YMap<unknown>>(),
      cells: new YMap<YMap<unknown>>(),
    }
  );
  childrenOf(note).push([databaseId]);

  const built: Array<Record<string, unknown>> = [];
  for (const c of input.columns) {
    built.push(buildColumn(c, { doc, selfId: databaseId, siblings: built }));
  }
  columnsOf(database).push([
    toY(titleColumn) as YMap<unknown>,
    ...built.map(c => toY(c) as YMap<unknown>),
  ]);

  const views = input.views?.length
    ? input.views
    : [{ type: 'table' as const }];
  for (const view of views) {
    viewsOf(database).push([
      toY(buildView(database, view, titleColumn.id)) as YMap<unknown>,
    ]);
  }

  const rowIds = addRowBlocks(doc, database, input.rows ?? []);
  return { ...describeDatabase(doc, databaseId, database), rowIds };
}

export function listDatabases(doc: YDoc): DatabaseInfo[] {
  const result: DatabaseInfo[] = [];
  for (const [id, block] of blocksOf(doc).entries()) {
    if (block instanceof YMap && block.get(SYS_FLAVOUR) === DATABASE_FLAVOUR) {
      result.push(describeDatabase(doc, id, block));
    }
  }
  return result;
}

export function readDatabase(
  doc: YDoc,
  databaseId: string,
  options: { offset?: number; limit?: number } = {}
): DatabaseContent & { offset: number; hasMore: boolean } {
  const database = getDatabaseBlock(doc, databaseId);
  const info = describeDatabase(doc, databaseId, database);
  const columns = columnsOf(database).toArray();
  const cells = cellsOf(database);
  const rowIds = childrenOf(database)
    .toArray()
    .filter(id => getBlock(doc, id));
  const offset = Math.max(0, options.offset ?? 0);
  const limit = Math.max(1, options.limit ?? 200);
  const page = rowIds.slice(offset, offset + limit);

  const rows = page.map(rowId => {
    const block = getBlock(doc, rowId);
    const rowCells = cells.get(rowId);
    const values: Record<string, unknown> = {};
    for (const column of columns) {
      if (column.get('type') === 'title') continue;
      const cell =
        rowCells instanceof YMap
          ? rowCells.get(String(column.get('id')))
          : null;
      const raw = cell instanceof YMap ? cell.get('value') : undefined;
      values[String(column.get('name'))] = fromCellValue(column, raw, doc);
    }
    return { rowId, title: textOf(block?.get('prop:text')), values };
  });

  return {
    ...info,
    rows,
    offset,
    hasMore: offset + limit < rowIds.length,
  };
}

export function addDatabaseRows(
  doc: YDoc,
  databaseId: string,
  rows: DatabaseRowInput[]
): string[] {
  const database = getDatabaseBlock(doc, databaseId);
  return addRowBlocks(doc, database, rows);
}

export function updateDatabaseRow(
  doc: YDoc,
  databaseId: string,
  rowId: string,
  update: DatabaseRowInput
) {
  const database = getDatabaseBlock(doc, databaseId);
  if (!childrenOf(database).toArray().includes(rowId)) {
    throw new DatabaseDocError(`Row ${rowId} not found in ${databaseId}.`);
  }
  const row = getBlock(doc, rowId);
  if (!row) throw new DatabaseDocError(`Row ${rowId} not found.`);
  if (update.title !== undefined) {
    const text = row.get('prop:text');
    if (text instanceof YText) {
      text.delete(0, text.length);
      text.insert(0, update.title);
    } else {
      row.set('prop:text', newText(update.title));
    }
  }
  if (update.values) setRowValues(doc, database, rowId, update.values);
}

export function deleteDatabaseRows(
  doc: YDoc,
  databaseId: string,
  rowIds: string[]
): number {
  const database = getDatabaseBlock(doc, databaseId);
  const children = childrenOf(database);
  const cells = cellsOf(database);
  let deleted = 0;
  for (const rowId of new Set(rowIds)) {
    const index = children.toArray().indexOf(rowId);
    if (index < 0) continue;
    children.delete(index, 1);
    cells.delete(rowId);
    blocksOf(doc).delete(rowId);
    deleted++;
  }
  return deleted;
}

export function addDatabaseColumns(
  doc: YDoc,
  databaseId: string,
  columns: DatabaseColumnInput[]
): DatabaseColumnInfo[] {
  const database = getDatabaseBlock(doc, databaseId);
  const added: DatabaseColumnInfo[] = [];
  for (const input of columns) {
    if (findColumn(database, input.name)) {
      throw new DatabaseDocError(`Column "${input.name}" already exists.`);
    }
    const siblings = columnsOf(database)
      .toArray()
      .map(c => ({
        id: c.get('id'),
        name: c.get('name'),
        type: c.get('type'),
        data: fromY(c.get('data')) as Record<string, unknown>,
      }));
    const column = toY(
      buildColumn(input, { doc, selfId: databaseId, siblings })
    ) as YMap<unknown>;
    columnsOf(database).push([column]);
    const info = describeColumn(column);
    added.push(info);
    // show the column in existing table / kanban views
    for (const view of viewsOf(database).toArray()) {
      const viewColumns = view.get('columns');
      if (!(viewColumns instanceof YArray)) continue;
      viewColumns.push([
        toY(
          view.get('mode') === 'table'
            ? { id: info.id, width: DEFAULT_COLUMN_WIDTH }
            : { id: info.id }
        ),
      ]);
    }
  }
  return added;
}

export function addDatabaseViews(
  doc: YDoc,
  databaseId: string,
  views: DatabaseViewInput[]
): DatabaseViewInfo[] {
  const database = getDatabaseBlock(doc, databaseId);
  const titleColumnId = String(titleColumnOf(database)?.get('id') ?? '');
  return views.map(input => {
    const view = buildView(database, input, titleColumnId);
    viewsOf(database).push([toY(view) as YMap<unknown>]);
    return {
      id: String(view.id),
      name: String(view.name),
      mode: String(view.mode),
    };
  });
}

export interface DocLinkInput {
  docId: string;
  /** optional text shown before the link on the same line */
  label?: string;
}

/**
 * Appends one paragraph per link, each holding an inline linked-doc
 * reference (the same structure the editor creates for `@` mentions).
 */
export function appendDocLinks(doc: YDoc, links: DocLinkInput[]): string[] {
  const note = findContentNote(doc);
  const ids: string[] = [];
  for (const link of links) {
    const text = new YText();
    const { id } = newBlock(doc, PARAGRAPH_FLAVOUR, 1, {
      type: 'text',
      text,
    });
    const label = link.label?.trim();
    if (label) text.insert(0, `${label} `);
    text.insert(text.length, REFERENCE_NODE, {
      reference: { type: 'LinkedPage', pageId: link.docId },
    });
    childrenOf(note).push([id]);
    ids.push(id);
  }
  return ids;
}

export function deleteDatabaseColumns(
  doc: YDoc,
  databaseId: string,
  names: string[]
): string[] {
  const database = getDatabaseBlock(doc, databaseId);
  const columns = columnsOf(database);
  const cells = cellsOf(database);
  const removed: string[] = [];
  for (const key of names) {
    const column = findColumn(database, key);
    if (!column) {
      throw new DatabaseDocError(`Column "${key}" not found.`);
    }
    if (column.get('type') === 'title') {
      throw new DatabaseDocError('The title column cannot be deleted.');
    }
    const id = String(column.get('id'));
    const name = String(column.get('name'));
    const index = columns.toArray().findIndex(c => c.get('id') === id);
    if (index >= 0) columns.delete(index, 1);
    for (const row of cells.values()) {
      if (row instanceof YMap) row.delete(id);
    }
    for (const view of viewsOf(database).toArray()) {
      const viewColumns = view.get('columns');
      if (viewColumns instanceof YArray) {
        const at = viewColumns
          .toArray()
          .findIndex(c => c instanceof YMap && c.get('id') === id);
        if (at >= 0) viewColumns.delete(at, 1);
      }
      for (const key of ['groupBy', 'groupProperties']) {
        const value = view.get(key);
        if (value instanceof YMap && value.get('columnId') === id) {
          view.delete(key);
        }
      }
    }
    removed.push(name);
  }
  return removed;
}
