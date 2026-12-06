#!/usr/bin/env node
// Rebuilds the Notion "Personal Life OS" template in an AFFiNE workspace
// through the workspace MCP server (needs the database tools added on
// branch claude/amazing-archimedes-i260ko of mhbu50/AFFiNE).
//
// Usage:
//   AFFINE_URL=https://todo.makeenerp.com \
//   AFFINE_WORKSPACE_ID=c7fb1ea8-de2e-4632-a9f1-6eb1bd5dc8ec \
//   AFFINE_MCP_TOKEN=<read-write MCP token> \
//   node migrate.mjs [--dry-run]
//
// --dry-run prints every tool call instead of sending it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import { DATABASES, LINKS, MAIN_DOC, SUBPAGES } from './plan.mjs';

// progress is kept here so a rerun continues instead of duplicating pages
const STATE_FILE = new URL('./state.json', import.meta.url);
const state = existsSync(STATE_FILE)
  ? JSON.parse(readFileSync(STATE_FILE, 'utf8'))
  : { docs: {}, linked: [], databases: {} };
const save = () => {
  if (!dryRun) writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
};

const dryRun = process.argv.includes('--dry-run');
const base = (process.env.AFFINE_URL ?? '').replace(/\/+$/, '');
const workspaceId = process.env.AFFINE_WORKSPACE_ID ?? '';
const token = process.env.AFFINE_MCP_TOKEN ?? '';

if (!dryRun && (!base || !workspaceId || !token)) {
  console.error(
    'Set AFFINE_URL, AFFINE_WORKSPACE_ID and AFFINE_MCP_TOKEN (or pass --dry-run).'
  );
  process.exit(1);
}

let nextId = 1;
let fakeId = 1;

async function call(name, args) {
  if (dryRun) {
    console.log(`→ ${name}`, JSON.stringify(args).slice(0, 300));
    const id = `dry-${fakeId++}`;
    return { docId: args.docId ?? id, databaseId: id, rowIds: [] };
  }
  const response = await fetch(`${base}/api/workspaces/${workspaceId}/mcp`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: nextId++,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || body.error) {
    throw new Error(
      `${name}: HTTP ${response.status} ${JSON.stringify(body?.error ?? body)}`
    );
  }
  const text = body.result?.content?.[0]?.text ?? '';
  if (body.result?.isError) throw new Error(`${name}: ${text}`);
  try {
    return JSON.parse(text);
  } catch {
    return { text };
  }
}

async function main() {
  let names = new Set([
    'create_document',
    'create_database',
    'append_doc_links',
  ]);
  if (!dryRun) {
    const res = await fetch(`${base}/api/workspaces/${workspaceId}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 0, method: 'tools/list' }),
    });
    const { tools = [] } = (await res.json()).result ?? {};
    names = new Set(tools.map(t => t.name));
    if (!names.has('create_document')) {
      throw new Error('The token has no write access (create_document missing).');
    }
  }

  const docs = state.docs;
  for (const page of [{ key: 'main', ...MAIN_DOC }, ...SUBPAGES]) {
    if (docs[page.key]) {
      console.log(`= ${page.title} already created → ${docs[page.key]}`);
      continue;
    }
    const created = await call('create_document', {
      title: page.title,
      content: page.markdown,
    });
    docs[page.key] = created.docId;
    save();
    console.log(`✓ ${page.title} → ${created.docId}`);
  }

  const missing = ['append_doc_links', 'create_database'].filter(
    n => !names.has(n)
  );
  if (missing.length) {
    console.log(
      `\n! Server lacks ${missing.join(', ')}: deploy the MCP database tools, then rerun this script to add links and databases.`
    );
  } else {
    for (const [from, targets] of Object.entries(LINKS)) {
      if (state.linked.includes(from)) continue;
      await call('append_doc_links', {
        docId: docs[from],
        links: targets.map(key => ({ docId: docs[key], label: '•' })),
      });
      state.linked.push(from);
      save();
    }
    console.log('✓ links between pages');

    for (const db of DATABASES) {
      if (state.databases[db.key]) continue;
      const { key, ...input } = db;
      const created = await call('create_database', {
        docId: docs.main,
        ...input,
      });
      state.databases[key] = created.databaseId;
      save();
      console.log(
        `✓ database ${db.title} → ${created.databaseId} (${created.rowIds?.length ?? 0} rows)`
      );
    }
  }

  console.log('\nPages:');
  for (const [key, id] of Object.entries(docs)) {
    console.log(`  ${key}: ${base}/workspace/${workspaceId}/${id}`);
  }
}

main().catch(error => {
  console.error(`✗ ${error.message}`);
  process.exit(1);
});
