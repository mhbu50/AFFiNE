import { afterEach, expect, test } from 'vitest';
import * as Y from 'yjs';

import { effects } from '../../effects.js';
import { InlineEditor } from '../../inline/index.js';

effects();

afterEach(() => {
  document.body.replaceChildren();
});

async function mountEditor(
  text: string,
  root: HTMLElement = document.createElement('div')
) {
  const yDoc = new Y.Doc();
  const yText = yDoc.getText('text');
  yText.insert(0, text);

  const editor = new InlineEditor(yText);
  document.body.append(root);
  editor.mount(root);
  await editor.waitForUpdate();
  return { editor, root };
}

test('mount sets dir="auto" so each text follows its own content', async () => {
  const { editor, root } = await mountEditor('hello');
  expect(root.getAttribute('dir')).toBe('auto');
  editor.unmount();
});

test('right-to-left text is laid out right-to-left', async () => {
  const { editor: arabic, root: arabicRoot } =
    await mountEditor('مرحبا بالعالم');
  expect(getComputedStyle(arabicRoot).direction).toBe('rtl');
  arabic.unmount();

  const { editor: hebrew, root: hebrewRoot } = await mountEditor('שלום עולם');
  expect(getComputedStyle(hebrewRoot).direction).toBe('rtl');
  hebrew.unmount();
});

test('left-to-right text stays left-to-right', async () => {
  const { editor, root } = await mountEditor('hello مرحبا');
  expect(getComputedStyle(root).direction).toBe('ltr');
  editor.unmount();
});

test('an explicit direction set by the host is kept', async () => {
  const root = document.createElement('div');
  root.setAttribute('dir', 'ltr');
  const { editor } = await mountEditor('مرحبا', root);
  expect(root.getAttribute('dir')).toBe('ltr');
  expect(getComputedStyle(root).direction).toBe('ltr');
  editor.unmount();
  expect(root.getAttribute('dir')).toBe('ltr');
});

test('unmount removes the dir attribute it added', async () => {
  const { editor, root } = await mountEditor('hello');
  editor.unmount();
  expect(root.hasAttribute('dir')).toBe(false);
});
