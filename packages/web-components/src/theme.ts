import { css } from 'lit';

export const theme = css`
  :host {
    font-size: var(--relewise-base-font-size, 16px);
    --font: var(--relewise-font, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji");
    --color: var(--relewise-color, #eee);
    --accent-color:var(--relewise-accent-color, #3764e4);

    --relewise-icon-color: var(--color);
    --relewise-x-icon-color: var(--color);
    --border-radius: var(--relewise-border-radius, 1em);
    --border: var(--relewise-border, 1px solid)
  }

  .rw-sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }

  .rw-button {
    margin: 0;
    padding: 0;
    font-family: var(--font);
    height: var(--relewise-button-height, 3em);
    border: var(--border);
    border-radius: var(--border-radius);
    border-color: var(--accent-color);
    background-color: var(--accent-color);
    font-size: var(--relewise-button-font-size, 1em);
  }

  .rw-border {
    border: var(--border);
    border-radius: var(--border-radius)
  }
`;