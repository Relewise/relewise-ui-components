import { RelewiseLitElement } from '../../relewise-lit-element';
import { css, html, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { theme } from '../../theme';
import { getRelewiseUISearchOptions } from '../../helpers';

export class SearchBar extends RelewiseLitElement {

    @property()
    term: string = '';

    @property()
    setSearchTerm = (term: string) => { };

    @property()
    handleKeyEvent = (event: KeyboardEvent) => { };

    @property()
    setSearchBarInFocus = (inFocus: boolean) => { };

    @property()
    placeholder: string | null = null;

    @property({ type: Boolean, reflect: true })
    autofocus = false;

    @property({ type: Boolean, attribute: 'suggestions-enabled' })
    suggestionsEnabled = false;

    @property({ attribute: false })
    controlledElement: HTMLElement | null = null;

    connectedCallback(): void {
        super.connectedCallback();
    }

    firstUpdated() {
        if (this.autofocus) {
            this.focusSearchInput();
        }
    }

    focusSearchInput() {
        const searchInput = this.renderRoot.querySelector<HTMLInputElement>('#search-input');
        if (searchInput) {
            searchInput.focus();
        }
    }

    blurSearchInput() {
        const searchInput = this.renderRoot.querySelector<HTMLInputElement>('#search-input');
        if (searchInput) {
            searchInput.blur();
        }
    }

    render() {
        return html`
        <div class="rw-search-bar rw-border" part="input"
            @pointerdown=${() => this.setSearchBarInFocus(true)}
            @touchstart=${() => this.setSearchBarInFocus(true)}>
            <input
                id="search-input"
                autocomplete="off"
                class="rw-search-bar-input"
                type="text"
                role=${this.suggestionsEnabled ? 'combobox' : nothing}
                aria-autocomplete=${this.suggestionsEnabled ? 'list' : nothing}
                aria-haspopup=${this.suggestionsEnabled ? 'dialog' : nothing}
                aria-expanded=${this.suggestionsEnabled ? String(this.controlledElement !== null) : nothing}
                .ariaControlsElements=${this.controlledElement ? [this.controlledElement] : []}
                placeholder=${this.placeholder ?? 'Search'}
                aria-label=${this.placeholder ?? 'Search'}
                .value=${this.term}
                @keydown=${this.handleKeyEvent}
                @input=${(e: InputEvent) => this.setSearchTerm((e.target as HTMLInputElement).value)}
                @focus=${() => this.setSearchBarInFocus(true)}
                @blur=${() => this.setSearchBarInFocus(false)}>
            ${this.term ?
                html`
                    <button class="rw-icon" type="button"
                        aria-label=${getRelewiseUISearchOptions()?.localization?.searchBar?.clear ?? 'Clear search'}
                        @click=${() => { this.setSearchTerm(''); this.focusSearchInput(); }}>
                        <relewise-x-icon exportparts="icon" aria-hidden="true"></relewise-x-icon>
                    </button>` : html`
                    <div class="rw-icon" @click=${() => this.focusSearchInput()}>
                        <relewise-search-icon exportparts="icon"></relewise-search-icon>
                    </div>
                `}
        </div>
        `;
    }

    static styles = [
        theme,
        css`
            .rw-search-bar {
                display: flex;
                align-items: center;
                padding-left: 1em;
                padding-right: 1em;
                border-color: var(--relewise-search-bar-border-color, var(--color));
                height: var(--relewise-product-search-bar-height, 3em);
            }

            .rw-search-bar:focus-within {
                border-color: var(--relewise-search-bar-border-color-focused, var(--accent-color));
                --relewise-icon-color: var(--accent-color);
                --relewise-x-icon-color: var(--accent-color);
            }

            .rw-search-bar-input {
                all: unset;
                max-width: calc(100% - 2em); 
                min-width: calc(100% - 2em);
                height: 100%;
            }

            .rw-search-bar-input::placeholder {
                color: var(--color);
            }

            button.rw-icon {
                padding: 0;
                border: 0;
                background: none;
                color: inherit;
                font: inherit;
            }

            button.rw-icon:focus-visible {
                outline: 2px solid var(--accent-color);
                outline-offset: 2px;
            }

            .rw-icon {
                width: 100%;
                height: 100%;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
            }
    `];
}

declare global {
    interface HTMLElementTagNameMap {
        'relewise-search-bar': SearchBar;
    }
}
