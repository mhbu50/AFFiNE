import { html } from 'lit';

/** Right-aligned secondary value shown next to a menu item's name. */
export const postfixText = (text: string) =>
  html`<div style="color: var(--affine-text-secondary-color); font-size: 14px;">
    ${text}
  </div>`;
