import { NotFoundException } from '@nestjs/common';
import { applyUpdate, Doc as YDoc } from 'yjs';
import z from 'zod/v3';

import type { DocReader, DocWriter } from '../../../core/doc';
import type { PermissionAccess } from '../../../core/permission';
import type { Models } from '../../../models';
import {
  addDatabaseColumns,
  addDatabaseRows,
  addDatabaseViews,
  appendDocLinks,
  createDatabase,
  DATABASE_COLUMN_TYPES,
  DATABASE_VIEW_TYPES,
  DatabaseDocError,
  deleteDatabaseColumns,
  deleteDatabaseRows,
  listDatabases,
  readDatabase,
  ROLLUP_FUNCTIONS,
  updateDatabaseRow,
} from './database-doc';
import {
  abortIfNeeded,
  defineTool,
  toolError,
  toolText,
  type WorkspaceMcpToolDefinition,
  type WorkspaceMcpToolResult,
} from './tool-utils';

type DatabaseToolsContext = {
  userId: string;
  workspaceId: string;
  ac: PermissionAccess;
  reader: DocReader;
  writer: DocWriter;
  models: Models;
};

// ---------------------------------------------------------------------------
// shared schemas
// ---------------------------------------------------------------------------

const optionParser = z.union([
  z.string().min(1).max(200),
  z.object({
    value: z.string().min(1).max(200),
    color: z.string().max(100).optional(),
  }),
]);

const columnParser = z.object({
  name: z.string().trim().min(1).max(200),
  type: z.enum(DATABASE_COLUMN_TYPES),
  options: z.array(optionParser).max(200).optional(),
  target: z.string().min(1).optional(),
  relation: z.string().min(1).optional(),
  property: z.string().min(1).optional(),
  fn: z.enum(ROLLUP_FUNCTIONS).optional(),
  expression: z.string().max(2000).optional(),
  backlink: z
    .object({ database: z.string().min(1), column: z.string().min(1) })
    .optional(),
});

const viewParser = z.object({
  type: z.enum(DATABASE_VIEW_TYPES),
  name: z.string().trim().min(1).max(200).optional(),
  groupBy: z.string().min(1).optional(),
  startDate: z.string().min(1).optional(),
  endDate: z.string().min(1).optional(),
});

const cellParser = z.union([
  z.string().max(20000),
  z.number(),
  z.boolean(),
  z.array(z.string().max(200)).max(200),
  z.null(),
]);

const rowParser = z.object({
  title: z.string().max(2000).optional(),
  values: z.record(cellParser).optional(),
});

const optionSchema = {
  oneOf: [
    { type: 'string' },
    {
      type: 'object',
      properties: {
        value: { type: 'string' },
        color: {
          type: 'string',
          description:
            'red, magenta (pink), orange, yellow, green, teal, blue, purple, grey (gray), white',
        },
      },
      required: ['value'],
      additionalProperties: false,
    },
  ],
};

const columnSchema = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    type: {
      type: 'string',
      enum: [...DATABASE_COLUMN_TYPES],
      description:
        'rich-text: text; number; progress: 0-100; select / multi-select: tags; date; checkbox; link: URL; relation: links rows of another database (needs target; cell values are row titles or ids); rollup: read-only aggregate over a relation column; formula: read-only expression such as prop("Price") * prop("Qty")',
    },
    options: {
      type: 'array',
      items: optionSchema,
      description: 'Options for select / multi-select columns',
    },
    target: {
      type: 'string',
      description:
        'relation: id or title of the database to link to (it must already exist in the document)',
    },
    relation: {
      type: 'string',
      description:
        'rollup: name of a relation column of this database (it must come earlier)',
    },
    property: {
      type: 'string',
      description:
        'rollup: column of the linked database to aggregate (default: its title)',
    },
    backlink: {
      type: 'object',
      description:
        "rollup: use instead of 'relation' to aggregate the rows of another database whose relation column links back to each row here (e.g. on Areas: { database: 'Goals', column: 'Area' })",
      properties: {
        database: { type: 'string', description: 'id or title' },
        column: { type: 'string', description: 'relation column name' },
      },
      required: ['database', 'column'],
      additionalProperties: false,
    },
    fn: {
      type: 'string',
      enum: [...ROLLUP_FUNCTIONS],
      description: 'rollup: how to aggregate, default count',
    },
    expression: {
      type: 'string',
      description:
        'formula: expression using prop("Column name"), + - * / comparison, if(), round(), concat(), ...',
    },
  },
  required: ['name', 'type'],
  additionalProperties: false,
};

const viewSchema = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: [...DATABASE_VIEW_TYPES] },
    name: { type: 'string' },
    groupBy: {
      type: 'string',
      description:
        'kanban only: name of the select / multi-select / checkbox column to group by',
    },
    startDate: {
      type: 'string',
      description: 'calendar only: name of the date column for the start',
    },
    endDate: {
      type: 'string',
      description: 'calendar only: name of the date column for the end',
    },
  },
  required: ['type'],
  additionalProperties: false,
};

const rowSchema = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Row title (the title column)' },
    values: {
      type: 'object',
      description:
        'Cell values keyed by column name or id. select: label; multi-select: array of labels (unknown labels become new options); date: ISO 8601; checkbox: boolean; number / progress: number; rich-text / link: string; null clears the cell.',
      additionalProperties: {
        oneOf: [
          { type: 'string' },
          { type: 'number' },
          { type: 'boolean' },
          { type: 'array', items: { type: 'string' } },
          { type: 'null' },
        ],
      },
    },
  },
  additionalProperties: false,
};

// ---------------------------------------------------------------------------

export function buildDatabaseTools(ctx: DatabaseToolsContext): {
  read: WorkspaceMcpToolDefinition[];
  write: WorkspaceMcpToolDefinition[];
} {
  const { userId, workspaceId, ac, reader, writer, models } = ctx;
  const notFound = (docId: string) =>
    toolError(`Doc with id ${docId} not found.`);

  const canDoc = (docId: string, action: 'Doc.Read' | 'Doc.Update') =>
    ac.user(userId).workspace(workspaceId).doc(docId).can(action);

  const loadDoc = async (docId: string): Promise<YDoc | null> => {
    const record = await reader.getDoc(workspaceId, docId);
    if (!record?.bin) return null;
    const doc = new YDoc({ guid: docId });
    applyUpdate(doc, record.bin);
    return doc;
  };

  const readDoc = async <T>(
    docId: string,
    signal: AbortSignal,
    read: (doc: YDoc) => T
  ): Promise<WorkspaceMcpToolResult> => {
    if (!(await canDoc(docId, 'Doc.Read'))) return notFound(docId);
    const aborted = abortIfNeeded(signal);
    if (aborted) return aborted;
    const doc = await loadDoc(docId);
    if (!doc) return notFound(docId);
    try {
      return toolText(JSON.stringify(read(doc)));
    } catch (error) {
      return toError(error);
    } finally {
      doc.destroy();
    }
  };

  const writeDoc = async <T>(
    docId: string,
    signal: AbortSignal,
    mutate: (doc: YDoc) => T
  ): Promise<WorkspaceMcpToolResult> => {
    if (!(await canDoc(docId, 'Doc.Update'))) return notFound(docId);
    const aborted = abortIfNeeded(signal);
    if (aborted) return aborted;
    try {
      const result = await writer.mutateDoc(workspaceId, docId, userId, mutate);
      if (result === null) return notFound(docId);
      return toolText(JSON.stringify({ success: true, docId, ...result }));
    } catch (error) {
      if (error instanceof NotFoundException) return notFound(docId);
      return toError(error);
    }
  };

  // ---- read tools ---------------------------------------------------------

  const listDocuments = defineTool({
    name: 'list_documents',
    title: 'List Documents',
    description:
      'List documents in the workspace (id, title, timestamps), most recently updated first.',
    parser: z.object({
      limit: z.number().int().min(1).max(100).optional(),
      offset: z.number().int().min(0).optional(),
    }),
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'integer', minimum: 1, maximum: 100 },
        offset: { type: 'integer', minimum: 0 },
      },
      additionalProperties: false,
    },
    execute: async ({ limit, offset }, options) => {
      const first = limit ?? 50;
      const [total, rows] = await models.doc.paginateDocInfoByUpdatedAt(
        workspaceId,
        { first, offset: offset ?? 0 } as Parameters<
          Models['doc']['paginateDocInfoByUpdatedAt']
        >[1]
      );
      const aborted = abortIfNeeded(options.signal);
      if (aborted) return aborted;
      const readable = await ac
        .user(userId)
        .workspace(workspaceId)
        .docs(rows, 'Doc.Read');
      return toolText(
        JSON.stringify({
          total,
          offset: offset ?? 0,
          hasMore: (offset ?? 0) + rows.length < total,
          docs: readable.map(row => ({
            docId: row.docId,
            title: row.title ?? '',
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
          })),
        })
      );
    },
  });

  const listDatabasesTool = defineTool({
    name: 'list_databases',
    title: 'List Databases',
    description:
      'List the database blocks in a document with their columns (ids, types, select options), views and row counts.',
    parser: z.object({ docId: z.string().min(1) }),
    inputSchema: {
      type: 'object',
      properties: { docId: { type: 'string' } },
      required: ['docId'],
      additionalProperties: false,
    },
    execute: async ({ docId }, options) =>
      readDoc(docId, options.signal, doc => ({
        docId,
        databases: listDatabases(doc),
      })),
  });

  const readDatabaseTool = defineTool({
    name: 'read_database',
    title: 'Read Database',
    description:
      'Read a database block: columns and rows (rowId, title and cell values keyed by column name). Paginate with offset / limit.',
    parser: z.object({
      docId: z.string().min(1),
      databaseId: z.string().min(1),
      offset: z.number().int().min(0).optional(),
      limit: z.number().int().min(1).max(500).optional(),
    }),
    inputSchema: {
      type: 'object',
      properties: {
        docId: { type: 'string' },
        databaseId: { type: 'string' },
        offset: { type: 'integer', minimum: 0 },
        limit: { type: 'integer', minimum: 1, maximum: 500 },
      },
      required: ['docId', 'databaseId'],
      additionalProperties: false,
    },
    execute: async ({ docId, databaseId, offset, limit }, options) =>
      readDoc(docId, options.signal, doc =>
        readDatabase(doc, databaseId, { offset, limit })
      ),
  });

  // ---- write tools --------------------------------------------------------

  const createDatabaseTool = defineTool({
    name: 'create_database',
    title: 'Create Database',
    description:
      'Append a database block (like a Notion database) to the end of a document. Defines typed columns, views (table, kanban, calendar) and optional initial rows. Every database has a title column; its header defaults to "Title". Returns the database id, column ids and row ids.',
    parser: z.object({
      docId: z.string().min(1),
      title: z.string().trim().min(1).max(500),
      titleColumnName: z.string().trim().min(1).max(200).optional(),
      columns: z.array(columnParser).max(100),
      views: z.array(viewParser).max(20).optional(),
      rows: z.array(rowParser).max(500).optional(),
    }),
    inputSchema: {
      type: 'object',
      properties: {
        docId: {
          type: 'string',
          description: 'Document to append the database to',
        },
        title: { type: 'string', description: 'Database title' },
        titleColumnName: {
          type: 'string',
          description: 'Header of the title column, default "Title"',
        },
        columns: { type: 'array', items: columnSchema },
        views: {
          type: 'array',
          items: viewSchema,
          description: 'Views to create, default one table view',
        },
        rows: { type: 'array', items: rowSchema, maxItems: 500 },
      },
      required: ['docId', 'title', 'columns'],
      additionalProperties: false,
    },
    execute: async ({ docId, ...input }, options) =>
      writeDoc(docId, options.signal, doc => createDatabase(doc, input)),
  });

  const addRows = defineTool({
    name: 'add_database_rows',
    title: 'Add Database Rows',
    description:
      'Append rows to a database. Cell values are keyed by column name or id. Returns the new row ids.',
    parser: z.object({
      docId: z.string().min(1),
      databaseId: z.string().min(1),
      rows: z.array(rowParser).min(1).max(500),
    }),
    inputSchema: {
      type: 'object',
      properties: {
        docId: { type: 'string' },
        databaseId: { type: 'string' },
        rows: { type: 'array', items: rowSchema, minItems: 1, maxItems: 500 },
      },
      required: ['docId', 'databaseId', 'rows'],
      additionalProperties: false,
    },
    execute: async ({ docId, databaseId, rows }, options) =>
      writeDoc(docId, options.signal, doc => ({
        databaseId,
        rowIds: addDatabaseRows(doc, databaseId, rows),
      })),
  });

  const updateRow = defineTool({
    name: 'update_database_row',
    title: 'Update Database Row',
    description:
      'Update the title and / or cell values of one database row. Only the given cells change; null clears a cell.',
    parser: z.object({
      docId: z.string().min(1),
      databaseId: z.string().min(1),
      rowId: z.string().min(1),
      title: z.string().max(2000).optional(),
      values: z.record(cellParser).optional(),
    }),
    inputSchema: {
      type: 'object',
      properties: {
        docId: { type: 'string' },
        databaseId: { type: 'string' },
        rowId: { type: 'string' },
        title: rowSchema.properties.title,
        values: rowSchema.properties.values,
      },
      required: ['docId', 'databaseId', 'rowId'],
      additionalProperties: false,
    },
    execute: async ({ docId, databaseId, rowId, title, values }, options) =>
      writeDoc(docId, options.signal, doc => {
        updateDatabaseRow(doc, databaseId, rowId, { title, values });
        return { databaseId, rowId };
      }),
  });

  const deleteRows = defineTool({
    name: 'delete_database_rows',
    title: 'Delete Database Rows',
    description: 'Delete rows from a database by row id.',
    parser: z.object({
      docId: z.string().min(1),
      databaseId: z.string().min(1),
      rowIds: z.array(z.string().min(1)).min(1).max(500),
    }),
    inputSchema: {
      type: 'object',
      properties: {
        docId: { type: 'string' },
        databaseId: { type: 'string' },
        rowIds: { type: 'array', items: { type: 'string' }, minItems: 1 },
      },
      required: ['docId', 'databaseId', 'rowIds'],
      additionalProperties: false,
    },
    execute: async ({ docId, databaseId, rowIds }, options) =>
      writeDoc(docId, options.signal, doc => ({
        databaseId,
        deleted: deleteDatabaseRows(doc, databaseId, rowIds),
      })),
  });

  const addColumns = defineTool({
    name: 'add_database_columns',
    title: 'Add Database Columns',
    description:
      'Add columns to an existing database; they are shown in its table and kanban views.',
    parser: z.object({
      docId: z.string().min(1),
      databaseId: z.string().min(1),
      columns: z.array(columnParser).min(1).max(100),
    }),
    inputSchema: {
      type: 'object',
      properties: {
        docId: { type: 'string' },
        databaseId: { type: 'string' },
        columns: { type: 'array', items: columnSchema, minItems: 1 },
      },
      required: ['docId', 'databaseId', 'columns'],
      additionalProperties: false,
    },
    execute: async ({ docId, databaseId, columns }, options) =>
      writeDoc(docId, options.signal, doc => ({
        databaseId,
        columns: addDatabaseColumns(doc, databaseId, columns),
      })),
  });

  const deleteColumns = defineTool({
    name: 'delete_database_columns',
    title: 'Delete Database Columns',
    description:
      'Remove columns (by name or id) from a database, with their cell values. The title column cannot be removed.',
    parser: z.object({
      docId: z.string().min(1),
      databaseId: z.string().min(1),
      columns: z.array(z.string().min(1)).min(1).max(100),
    }),
    inputSchema: {
      type: 'object',
      properties: {
        docId: { type: 'string' },
        databaseId: { type: 'string' },
        columns: {
          type: 'array',
          items: { type: 'string' },
          minItems: 1,
          description: 'Column names or ids',
        },
      },
      required: ['docId', 'databaseId', 'columns'],
      additionalProperties: false,
    },
    execute: async ({ docId, databaseId, columns }, options) =>
      writeDoc(docId, options.signal, doc => ({
        databaseId,
        deleted: deleteDatabaseColumns(doc, databaseId, columns),
      })),
  });

  const addViews = defineTool({
    name: 'add_database_views',
    title: 'Add Database Views',
    description:
      'Add table, kanban (grouped by a select / multi-select / checkbox column) or calendar (by a date column) views to a database.',
    parser: z.object({
      docId: z.string().min(1),
      databaseId: z.string().min(1),
      views: z.array(viewParser).min(1).max(20),
    }),
    inputSchema: {
      type: 'object',
      properties: {
        docId: { type: 'string' },
        databaseId: { type: 'string' },
        views: { type: 'array', items: viewSchema, minItems: 1 },
      },
      required: ['docId', 'databaseId', 'views'],
      additionalProperties: false,
    },
    execute: async ({ docId, databaseId, views }, options) =>
      writeDoc(docId, options.signal, doc => ({
        databaseId,
        views: addDatabaseViews(doc, databaseId, views),
      })),
  });

  const appendLinks = defineTool({
    name: 'append_doc_links',
    title: 'Append Document Links',
    description:
      'Append linked-doc references (the same links the editor creates with @) to the end of a document, one per line, with an optional label before each. Use it to build navigation between pages, such as subpages of a dashboard.',
    parser: z.object({
      docId: z.string().min(1),
      links: z
        .array(
          z.object({
            docId: z.string().min(1),
            label: z.string().max(500).optional(),
          })
        )
        .min(1)
        .max(100),
    }),
    inputSchema: {
      type: 'object',
      properties: {
        docId: { type: 'string', description: 'Document to append to' },
        links: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              docId: { type: 'string', description: 'Linked document id' },
              label: { type: 'string' },
            },
            required: ['docId'],
            additionalProperties: false,
          },
        },
      },
      required: ['docId', 'links'],
      additionalProperties: false,
    },
    execute: async ({ docId, links }, options) => {
      const readable = await ac
        .user(userId)
        .workspace(workspaceId)
        .docs(links, 'Doc.Read');
      if (readable.length !== links.length) {
        const missing = links
          .filter(link => !readable.includes(link))
          .map(link => link.docId);
        return toolError(`Linked docs not found: ${missing.join(', ')}`);
      }
      return writeDoc(docId, options.signal, doc => ({
        blockIds: appendDocLinks(doc, links),
      }));
    },
  });

  return {
    read: [listDocuments, listDatabasesTool, readDatabaseTool],
    write: [
      createDatabaseTool,
      addRows,
      updateRow,
      deleteRows,
      addColumns,
      deleteColumns,
      addViews,
      appendLinks,
    ],
  };
}

function toError(error: unknown): WorkspaceMcpToolResult {
  if (error instanceof DatabaseDocError) return toolError(error.message);
  return toolError(
    `Operation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
  );
}
