import { RelewiseLitElement } from '../../relewise-lit-element';
import { css, html } from 'lit';
import { property, state } from 'lit/decorators.js';
import { Events, QueryKeys, clearUrlState, getRelewiseUISearchOptions, readCurrentUrlState, updateUrlState } from '../../helpers';
import { theme } from '../../theme';

export class ProductSearchBar extends RelewiseLitElement {
    @property({ type: Boolean, reflect: true })
    autofocus = false;

    @state()
    term: string | null = null;

    private debounceTimeoutHandlerId: ReturnType<typeof setTimeout> | null = null;

    connectedCallback(): void {
        super.connectedCallback();
        this.term = readCurrentUrlState(QueryKeys.term) ?? null;
    }

    disconnectedCallback(): void {
        if (this.debounceTimeoutHandlerId) {
            clearTimeout(this.debounceTimeoutHandlerId);
        }
        super.disconnectedCallback();
    }

    handleKeyDown(event: KeyboardEvent): void {
        switch (event.key) {
            case 'Enter':
                event.preventDefault();
                if (this.debounceTimeoutHandlerId) {
                    clearTimeout(this.debounceTimeoutHandlerId);
                    this.debounceTimeoutHandlerId = null;
                }

                this.setSearchTerm((event.target as HTMLInputElement).value);
                break;
        }
    }

    debouncedSetSearchTerm(term: string) {
        if (this.debounceTimeoutHandlerId) {
            clearTimeout(this.debounceTimeoutHandlerId);
        }

        const options = getRelewiseUISearchOptions();
        if (term && term.length < (options?.minimumQueryLength ?? 1)) {
            this.debounceTimeoutHandlerId = null;
            this.term = term;
            return;
        }

        this.debounceTimeoutHandlerId = setTimeout(() => {
            this.debounceTimeoutHandlerId = null;
            this.setSearchTerm(term);
        }, options?.debounceTimeInMs);
    }

    setSearchTerm(term: string) {
        this.term = term;
        if ((readCurrentUrlState(QueryKeys.term) ?? '') === term) {
            return;
        }

        clearUrlState();
        updateUrlState(QueryKeys.term, term);

        window.dispatchEvent(new CustomEvent(Events.search));
    }

    render() {
        const localization = getRelewiseUISearchOptions()?.localization?.searchBar;
        return html`
        <relewise-search-bar 
            .term=${this.term ?? ''}
            .setSearchTerm=${(term: string) => this.debouncedSetSearchTerm(term)}
            .handleKeyEvent=${(e: KeyboardEvent) => this.handleKeyDown(e)}
            .placeholder=${localization?.placeholder ?? 'Search'}
            .autofocus="${this.autofocus}"
            class="rw-search-bar">
        </relewise-search-bar>
        `;
    }

    static styles = [
        theme,
        css`
            :host {
                display: flex;
            }

            relewise-button {
                --button-color: var(--accent-color);
                --relewise-button-text-color: var(--color);
                height: 3em;
            }

            :host > .rw-search-bar {
                width: var(--relewise-product-search-bar-width, 100%);
                --color: var(--accent-color);
            }
        `];
}

declare global {
    interface HTMLElementTagNameMap {
        'relewise-product-search-bar': ProductSearchBar;
    }
}
