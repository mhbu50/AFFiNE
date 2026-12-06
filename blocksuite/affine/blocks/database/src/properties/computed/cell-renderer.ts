import {
  BaseCellRenderer,
  createFromBaseCellRenderer,
  createIcon,
} from '@blocksuite/data-view';
import { css } from '@emotion/css';
import { html } from 'lit';

import { formulaPropertyModelConfig } from '../formula/define.js';
import { rollupPropertyModelConfig } from '../rollup/define.js';

const style = css({
  display: 'flex',
  alignItems: 'center',
  width: '100%',
  minHeight: '34px',
  padding: '4px 8px',
  boxSizing: 'border-box',
  fontSize: 'var(--affine-font-sm)',
});

/** Read-only cell that shows a value computed by the data source. */
export class ComputedCell extends BaseCellRenderer<unknown, unknown> {
  override beforeEnterEditMode() {
    return false;
  }

  private format() {
    const v = this.value;
    if (v == null || v === '') return '';
    if (typeof v === 'boolean') return v ? '✓' : '✗';
    if (typeof v === 'number') return String(+v.toFixed(4));
    return String(v);
  }

  override render() {
    return html`<div class="${style}" title="${this.format()}">
      ${this.format()}
    </div>`;
  }
}

export const rollupColumnConfig = rollupPropertyModelConfig.createPropertyMeta({
  icon: createIcon('SummarizeIcon'),
  cellRenderer: { view: createFromBaseCellRenderer(ComputedCell) },
});
export const formulaColumnConfig =
  formulaPropertyModelConfig.createPropertyMeta({
    icon: createIcon('MathPanelIcon'),
    cellRenderer: { view: createFromBaseCellRenderer(ComputedCell) },
  });
