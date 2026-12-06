import { popupTargetFromElement } from '@blocksuite/affine-components/context-menu';
import {
  BaseCellRenderer,
  consumeTagDraftFromTableCellHost,
  createFromBaseCellRenderer,
  createIcon,
  popTagSelect,
  type SelectTag,
} from '@blocksuite/data-view';
import { css } from '@emotion/css';
import { computed } from '@preact/signals-core';
import { html } from 'lit';

import {
  type RelationPropertyData,
  relationPropertyModelConfig,
} from './define.js';

const relationStyle = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '4px',
  width: '100%',
  minHeight: '34px',
  padding: '4px 8px',
  boxSizing: 'border-box',
});

export class RelationCell extends BaseCellRenderer<
  string[],
  string[],
  RelationPropertyData
> {
  closePopup?: () => void;

  /** the rows of the linked database, as pickable options */
  options$ = computed<SelectTag[]>(() => {
    const target = this.property.data$.value.target;
    const rows = target
      ? (this.view.manager.dataSource.foreign?.rows(target) ?? [])
      : [];
    return rows.map(r => ({
      id: r.id,
      value: r.title || '—',
      color: 'var(--affine-tag-blue)',
    }));
  });

  selected$ = computed(() => {
    const ids = new Set(this.options$.value.map(o => o.id));
    return (this.value ?? []).filter(id => ids.has(id));
  });

  private readonly pop = () => {
    const initialDraftText = consumeTagDraftFromTableCellHost(this);
    this.closePopup = popTagSelect(popupTargetFromElement(this), {
      name: this.property.name$.value,
      options: this.options$,
      // rows of the other database cannot be created from here
      onOptionsChange: () => {},
      value: this.selected$,
      onChange: v => this.valueSetImmediate(v),
      onComplete: () => this.selectCurrentCell(false),
      minWidth: 320,
      initialDraftText,
    });
  };

  override afterEnterEditingMode() {
    if (!this.closePopup) this.pop();
  }

  override beforeExitEditingMode() {
    requestAnimationFrame(() => {
      this.closePopup?.();
      this.closePopup = undefined;
    });
  }

  override render() {
    if (!this.property.data$.value.target) {
      return html`<div class="${relationStyle}" style="opacity:.5">
        Choose a database in the column menu
      </div>`;
    }
    return html`<div
      class="${relationStyle}"
      @pointerdown="${this.isEditing$.value ? (e: Event) => e.stopPropagation() : undefined}"
    >
      <affine-multi-tag-view
        .value="${this.selected$.value}"
        .options="${this.options$.value}"
      ></affine-multi-tag-view>
    </div>`;
  }
}

export const relationColumnConfig =
  relationPropertyModelConfig.createPropertyMeta({
    icon: createIcon('LinkIcon'),
    cellRenderer: { view: createFromBaseCellRenderer(RelationCell) },
  });
