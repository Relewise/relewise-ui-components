import { RelewiseLitElement } from '../../relewise-lit-element';
import { css, html, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { theme } from '../../theme';
import { SearchResult } from '../product-search-overlay';
import { getRelewiseUISearchOptions } from '../../helpers';
import { User } from '@relewise/client';

export class ProductSearchOverlayResults extends RelewiseLitElement {

    @property()
    setSearchTerm = (term: string) => { };

    @property()
    redirectToSearchPage: (term?: string) => boolean = () => false;

    @property({ type: Number })
    hits = 0;

    @property()
    noResultsMessage: string | null = null;

    @property({ type: Array })
    results: SearchResult[] | null = null;

    @property({ type: Number })
    selectedIndex = -1;

    @property()
    setResultOverlayHovered = (hovered: boolean) => { };

    @property()
    closeSearchKeyboard = () => { };

    @property({ type: Object })
    user: User | null = null;

    connectedCallback(): void {
        super.connectedCallback();
    }

    @property({ type: Boolean })
    navigateOnSuggestion = false;

    private handleSuggestionClick(term: string) {
        if (this.navigateOnSuggestion) {
            const navigated = this.redirectToSearchPage(term);
            if (!navigated) {
                this.setSearchTerm(term);
            }
            return;
        }

        this.setSearchTerm(term);
    }

    async focusResult(index: number, direction: 1 | -1 = 1): Promise<void> {
        await this.updateComplete;
        const rows = this.renderRoot.querySelectorAll<HTMLElement>('.rw-selected-result');
        for (let candidate = index; candidate >= 0 && candidate < rows.length; candidate += direction) {
            const row = rows[candidate];
            const tile = row.querySelector<RelewiseLitElement>('relewise-product-search-overlay-product, relewise-product-search-overlay-product-category');
            if (tile) {
                await tile.updateComplete;
            }
            const action = row.querySelector<HTMLElement>('a[href]:not([href=""]), button:not([disabled])')
                ?? tile?.renderRoot.querySelector<HTMLElement>('a[href]:not([href=""]), button:not([disabled])');
            const focusTarget = action ?? tile;
            if (focusTarget && focusTarget.getClientRects().length > 0) {
                focusTarget.focus();
                return;
            }
        }
    }

    private handleKeyDown(event: KeyboardEvent): void {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
            return;
        }
        const path = event.composedPath();
        const target = path[0];
        if (target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select'))) {
            return;
        }
        const rows = [...this.renderRoot.querySelectorAll<HTMLElement>('.rw-selected-result')];
        const currentIndex = rows.findIndex(row => path.includes(row));
        if (currentIndex < 0) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        const direction = event.key === 'ArrowDown' ? 1 : -1;
        void this.focusResult(currentIndex + direction, direction);
    }

    render() {
        const localization = getRelewiseUISearchOptions()?.localization?.searchResults;

        return html`
            <div class="rw-result-container rw-border" part="overlay"
                @keydown=${this.handleKeyDown}
                @pointerdown=${() => this.setResultOverlayHovered(true)}
                @touchstart=${() => this.setResultOverlayHovered(true)}
                @touchmove=${() => this.closeSearchKeyboard()}
                @mouseover=${() => this.setResultOverlayHovered(true)}
                @mouseleave=${() => this.setResultOverlayHovered(false)}>
                ${(!this.results ||
                this.results.length === 0) ? html`
                    <div class="rw-no-results">${this.noResultsMessage ?? 'No search results found'}</div>
                ` : html`
                    ${this.results.map((result, index) => {
                    return html`
                        <div ?selected=${index === this.selectedIndex} class="rw-selected-result"
                            @focusin=${() => this.dispatchEvent(new CustomEvent('relewise-product-search-overlay-result-focused', {
                                bubbles: true,
                                composed: true,
                                detail: { index },
                            }))}>
                        ${result.title ?
                            html`
                                <h3 class="rw-title" part="title">
                                   ${result.title}
                                </h3>
                            ` : nothing}
                        ${result.redirect ? html`
                            <a class="rw-item-container" href=${result.redirect.destination ?? ''}>
                                <span class="rw-item">
                                    ${result.redirect.data?.Title}
                                </span>
                                <relewise-arrow-up-icon aria-hidden="true" class="rw-icon"></relewise-arrow-up-icon>
                            </a>` : nothing}
                        ${result.searchTermPrediction ?
                            html`
                                <button type="button" class="rw-item-container" @click=${() => this.handleSuggestionClick(result.searchTermPrediction!.term ?? '')}>
                                    <span class="rw-item">
                                        ${result.searchTermPrediction.term}
                                    </span>
                                    <relewise-search-icon aria-hidden="true" class="rw-icon"></relewise-search-icon>
                                </button>
                            ` : nothing}
                        ${result.productCategory ?
                            html`
                                <div class="rw-product-item-container">
                                    <relewise-product-search-overlay-product-category
                                        tabindex="-1"
                                        role="group"
                                        aria-label=${result.productCategory.displayName ?? result.productCategory.categoryId}
                                        .productCategory=${result.productCategory} .user=${this.user}></relewise-product-search-overlay-product-category>
                                </div>
                            ` : nothing}
                        ${result.product ?
                            html`
                                <div class="rw-product-item-container">
                                    <relewise-product-search-overlay-product
                                        tabindex="-1"
                                        role="group"
                                        aria-label=${result.product.displayName ?? result.product.productId}
                                        .product=${result.product} .user=${this.user}></relewise-product-search-overlay-product>
                                </div>
                            ` : nothing}
                       
                        ${result.showAllResults ?
                            html`
                                <button type="button" class="rw-item-container" @click=${() => this.redirectToSearchPage()}>
                                    <span class="rw-item">${localization?.showAllResults ?? 'Show all results'} (${this.hits})</span>
                                    <relewise-arrow-up-icon aria-hidden="true" class="rw-icon"></relewise-arrow-up-icon>
                                </button>
                            ` : nothing}
                    </div>`;
                },
                )}`}
            </div>
        `;
    }

    static styles = [
        theme,
        css`
        :host {
            position: absolute;
            z-index: 999;
            left: 0;
            right: 0;
            margin-top: .25em;
        }
        
        .rw-result-container {
            overflow: hidden;
            background-color: var(--relewise-product-search-overlay-background-color, white);
            box-shadow: var(--relewise-product-search-overlay-box-shadow, 0 10px 15px rgb(0 0 0 / 0.2));
            border-color: var(--relewise-product-search-overlay-border-color, #ddd);
        }
        
        .rw-no-results {
            margin: 1em;
            font-weight: var(--relewise-product-search-overlay-no-results-message-font-weight, 300);
            color: var(--relewise-product-search-overlay-no-results-message-color, #212427);
        }

        .rw-item-container {
            width: 100%;
            padding: 0;
            border: 0;
            background: none;
            font: inherit;
            text-align: left;
            text-decoration: none;
            box-sizing: border-box;
            cursor: pointer;
            display: flex;
            color: var(--relewise-product-search-result-overlay-prediction-item-color, #212427);
        }

        .rw-products-container {
            display: flex;
            flex-direction: column;
        }

        .rw-item {
            border-radius: 1em;
            margin: .5em 1em .5em 1em;
            font-weight: var(--relewise-product-search-overlay-prediction-item-font-weight, 300);
            flex-grow: 1;
        }

         .rw-title {
            margin: var(--relewise-product-search-overlay-title-padding, 1em 1em 0.2em 1em);
            font-size: var(--relewise-product-search-overlay-title-font-size, 0.9em);
            font-weight: var(--relewise-product-search-overlay-title-font-weight, 500);
            flex-grow: 1;
        }

        .rw-selected-result[selected],
        .rw-selected-result:focus-within {
            background-color: var(--relewise-hover-color, whitesmoke);
        }

        .rw-item-container:hover {
            background-color: var(--relewise-hover-color, whitesmoke);
        }

        .rw-product-item-container:hover {
            background-color: var(--relewise-hover-color, whitesmoke);
        }

        .rw-icon {
            margin: auto;
            padding-right: 1em;
            --relewise-icon-color: var(--accent-color);
        }
    `];
}

declare global {
    interface HTMLElementTagNameMap {
        'relewise-product-search-overlay-results': ProductSearchOverlayResults;
    }
}
