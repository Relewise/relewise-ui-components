import { RelewiseLitElement } from '../../../relewise-lit-element';
import { TemplateResult, css, html, nothing } from 'lit';
import { property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { FacetResult, FacetResultContainer } from '../../types';
import { Events, QueryKeys, getFacetRangeQueryKeyPrefixes, getRelewiseUISearchOptions } from '../../../helpers';
import { theme } from '../../../theme';
import { shouldRenderFacetResult } from './facet-result-visibility';
import type { Button } from '../../../components/button';

let facetsInstanceId = 0;

export class Facets extends RelewiseLitElement {

    private readonly panelId = `relewise-facets-${facetsInstanceId++}`;

    @property({ type: Object, attribute: 'facets-result' })
    facetResult: FacetResultContainer | null | undefined = null;

    @property({ type: Array, attribute: 'labels' })
    labels: string[] = [];

    @property({ type: Number, attribute: 'total-hits' })
    totalHits?: number;

    @property({ attribute: false })
    applyFacet = () => window.dispatchEvent(new CustomEvent(Events.applyFacet));

    @property({ attribute: 'facet-query-key-prefix' })
    facetQueryKeyPrefix: string = QueryKeys.facet;

    @property({ type: Boolean, reflect: true })
    expanded = false;

    @state()
    showFacets: boolean = window.innerWidth >= 1024;

    @state()
    showDimmingOverlay: boolean = false;

    handleResizeEventBound = this.handleResizeEvent.bind(this);
    handleDimPreviousResultEventBound = this.handleDimPreviousResultEvent.bind(this);
    handleSearchingForProductsCompletedEventBound = this.handleSearchingForProductsCompletedEvent.bind(this);

    connectedCallback(): void {
        super.connectedCallback();

        window.addEventListener('resize', this.handleResizeEventBound);
        window.addEventListener(Events.dimPreviousResult, this.handleDimPreviousResultEventBound);
        window.addEventListener(Events.searchingForProductsCompleted, this.handleSearchingForProductsCompletedEventBound);
    }

    disconnectedCallback(): void {
        window.removeEventListener('resize', this.handleResizeEventBound);
        window.removeEventListener(Events.dimPreviousResult, this.handleDimPreviousResultEventBound);
        window.removeEventListener(Events.searchingForProductsCompleted, this.handleSearchingForProductsCompletedEventBound);

        super.disconnectedCallback();
    }

    handleResizeEvent() {
        if (window.innerWidth >= 1024) {
            this.showFacets = true;
        }
    }

    handleDimPreviousResultEvent() {
        this.showDimmingOverlay = true;

    }

    handleSearchingForProductsCompletedEvent() {
        this.showDimmingOverlay = false;
    }

    private getFacetResultKey(facetResult: FacetResult): string {
        const key = 'key' in facetResult ? facetResult.key : '';
        return `${facetResult.$type}:${facetResult.field}:${key}`;
    }

    renderFacet(label: string, facetResult: FacetResult, styling: string, isLast: boolean, parentKey?: string): TemplateResult<1> | typeof nothing {
        const urlKey = this.getFacetUrlKey(facetResult, parentKey);

        if (facetResult.$type.includes('DataObjectFacetResult') && 'items' in facetResult) {
            const visibleItems = facetResult.items?.filter(item => shouldRenderFacetResult(item, this.totalHits)) ?? [];
            return html`${visibleItems.map((item, index) => this.renderFacet(
                this.getNestedFacetLabel(label, item, visibleItems.length),
                item,
                styling,
                isLast && index === visibleItems.length - 1,
                urlKey,
            ))}`;
        }

        if (!shouldRenderFacetResult(facetResult, this.totalHits)) {
            return nothing;
        }

        if (facetResult.$type.includes('PriceRangesFacetResult') ||
            facetResult.$type.includes('ProductDataDoubleRangesFacetResult') ||
            facetResult.$type.includes('ContentDataDoubleRangesFacetResult') ||
            facetResult.$type.includes('ProductCategoryDataDoubleRangesFacetResult') ||
            facetResult.$type.includes('DataObjectDoubleRangesFacetResult')) {
            return html`
                <relewise-checklist-ranges-object-value-facet
                    part="container"
                    exportparts="title, selected-count, input, label, value, hits"
                    style="${isLast ? 'border-bottom: 0; padding-bottom: 0;' : ''}"
                    .label=${label}
                    .urlKey=${urlKey}
                    .result=${facetResult}
                    .applyFacet=${this.applyFacet}
                    .queryKeyPrefix=${this.facetQueryKeyPrefix}
                    class=${styling}>
                </relewise-checklist-ranges-object-value-facet>
            `;
        }

        if (facetResult.$type.includes('ProductAssortmentFacetResult') ||
            facetResult.$type.includes('ContentAssortmentFacetResult') ||
            facetResult.$type.includes('ProductCategoryAssortmentFacetResult') ||
            facetResult.$type.includes('ProductDataDoubleValueFacetResult') ||
            facetResult.$type.includes('ContentDataDoubleValueFacetResult') ||
            facetResult.$type.includes('ContentDataIntegerValueFacetResult') ||
            facetResult.$type.includes('ProductCategoryDataDoubleValueFacetResult') ||
            facetResult.$type.includes('DataObjectDoubleValueFacetResult')) {
            return html`
                <relewise-checklist-number-value-facet
                    .label=${label}    
                    .urlKey=${urlKey}
                    part="container"
                    exportparts="title, selected-count, input, label, value, hits"
                    style="${isLast ? 'border-bottom: 0; padding-bottom: 0;' : ''}"
                    .result=${facetResult}
                    .applyFacet=${this.applyFacet}
                    .queryKeyPrefix=${this.facetQueryKeyPrefix}
                    class=${styling}>
                </relewise-checklist-number-value-facet>
            `;
        }

        if (facetResult.$type.includes('BrandFacetResult') ||
            facetResult.$type.includes('CategoryFacetResult')) {
            return html`
                <relewise-checklist-object-value-facet 
                    .label=${label}
                    .urlKey=${urlKey}
                    part="container"
                    exportparts="title, selected-count, input, label, value, hits"
                    style="${isLast ? 'border-bottom: 0; padding-bottom: 0;' : ''}"
                    .result=${facetResult}
                    .applyFacet=${this.applyFacet}
                    .queryKeyPrefix=${this.facetQueryKeyPrefix}
                    class=${styling}>
                </relewise-checklist-object-value-facet>
            `;
        }

        if (facetResult.$type.includes('ProductDataBooleanValueFacetResult') ||
            facetResult.$type.includes('ContentDataBooleanValueFacetResult') ||
            facetResult.$type.includes('ProductCategoryDataBooleanValueFacetResult') ||
            facetResult.$type.includes('DataObjectBooleanValueFacetResult')) {
            return html`
                <relewise-checklist-boolean-value-facet
                    .label=${label}
                    .urlKey=${urlKey}
                    part="container"
                    exportparts="title, selected-count, input, label, value, hits"
                    style="${isLast ? 'border-bottom: 0; padding-bottom: 0;' : ''}"
                    .result=${facetResult}
                    .applyFacet=${this.applyFacet}
                    .queryKeyPrefix=${this.facetQueryKeyPrefix}
                    class=${styling}>
                </relewise-checklist-boolean-value-facet>
            `;
        }

        if (facetResult.$type.includes('ProductDataStringValueFacetResult') ||
            facetResult.$type.includes('ContentDataStringValueFacetResult') ||
            facetResult.$type.includes('ProductCategoryDataStringValueFacetResult') ||
            facetResult.$type.includes('DataObjectStringValueFacetResult')) {
            return html`
                <relewise-checklist-string-value-facet
                    .label=${label}
                    .urlKey=${urlKey}
                    part="container"
                    exportparts="title, selected-count, input, label, value, hits"
                    style="${isLast ? 'border-bottom: 0; padding-bottom: 0;' : ''}"
                    .result=${facetResult}
                    .applyFacet=${this.applyFacet}
                    .queryKeyPrefix=${this.facetQueryKeyPrefix}
                    class=${styling}>
                </relewise-checklist-string-value-facet>
            `;
        }

        if (facetResult.$type.includes('ProductDataDoubleRangeFacetResult') ||
            facetResult.$type.includes('ContentDataDoubleRangeFacetResult') ||
            facetResult.$type.includes('ProductCategoryDataDoubleRangeFacetResult') ||
            facetResult.$type.includes('DataObjectDoubleRangeFacetResult') ||
            facetResult.$type.includes('PriceRangeFacetResult')) {
            const rangeQueryKeyPrefixes = getFacetRangeQueryKeyPrefixes(this.facetQueryKeyPrefix);
            return html`
                <relewise-number-range-facet
                    .label=${label}
                    .urlKey=${urlKey}
                    part="container"
                    exportparts="title, input"
                    .result=${facetResult}
                    .applyFacet=${this.applyFacet}
                    .upperboundQueryKeyPrefix=${rangeQueryKeyPrefixes.upperBound}
                    .lowerboundQueryKeyPrefix=${rangeQueryKeyPrefixes.lowerBound}
                    style="${isLast ? 'border-bottom: 0; padding-bottom: 0;' : ''}"
                    class=${styling}>
                </relewise-number-range-facet>
            `;
        }

        return html``;
    }

    getFacetUrlKey(facetResult: FacetResult, parentKey?: string): string | undefined {
        if (!('key' in facetResult) || !facetResult.key) {
            return parentKey;
        }

        return parentKey ? `${parentKey}.${facetResult.key}` : facetResult.key;
    }

    private getNestedFacetLabel(label: string, facetResult: FacetResult, siblingCount: number): string {
        if (siblingCount < 2 || !('key' in facetResult) || !facetResult.key) {
            return label;
        }

        return `${label}: ${facetResult.key}`;
    }

    render() {
        const localization = getRelewiseUISearchOptions()?.localization?.facets;
        const visibleItems = this.facetResult?.items?.filter(item => shouldRenderFacetResult(item, this.totalHits)) ?? [];

        return html`
            ${!this.expanded && visibleItems.length > 0 ? html`<relewise-button
                button-text=${localization?.filter ?? 'Filters'}
                .type=${'button'}
                .expanded=${this.showFacets}
                class=${this.showFacets ? 'rw-facet-button rw-facets-open' : 'rw-facet-button'}
                @click=${() => this.showFacets = !this.showFacets}>
                <relewise-x-icon aria-hidden="true" class="rw-icon rw-close-icon"></relewise-x-icon>
                <relewise-filter-icon aria-hidden="true" class="rw-icon rw-filter-icon"></relewise-filter-icon>
            </relewise-button>` : nothing}
            ${this.expanded || this.showFacets ?
                html`
                ${visibleItems.length > 0 ? html`
                <div id=${this.panelId} class="rw-facets-container">
                    ${repeat(visibleItems, item => this.getFacetResultKey(item), (item, index) => {
                        const originalIndex = this.facetResult?.items?.indexOf(item) ?? index;
                        return this.renderFacet(this.labels[originalIndex], item, this.showDimmingOverlay ? 'rw-dimmed' : '', index === visibleItems.length - 1);
                    })}
                </div>
                ` : nothing}
            ` : nothing}
        `;
    }

    protected updated(): void {
        const trigger = this.renderRoot.querySelector<Button>('relewise-button.rw-facet-button');
        if (trigger) {
            trigger.controlledElement = this.renderRoot.querySelector<HTMLElement>(`#${this.panelId}`);
        }
    }

    static styles = [theme, css`
        .rw-facets-container {
            display: flex;
            flex-direction: column;
            gap: 1.5em;

            border: 1px solid var(--relewise-checklist-facet-border-color, #eee);
            background-color: var(--button-color, #f9f9f9);
            border-radius: 0.5em;
            box-shadow: 0 1px rgb(0 0 0 / 0.05);
            padding: 1em;
        }

        .rw-icon {
            --relewise-icon-color: black;
        }

        .rw-facet-button {
            --button-color: white;
            --relewise-button-border-color: var(--relewise-checklist-facet-border-color, #eee);
            --relewise-button-text-color: #333;
            --relewise-button-height: auto;
            --relewise-button-font-size: 0.9em;
            margin: 0 0 0.5em 0;
        }

        .rw-facet-button .rw-button {
            height: auto;
            padding: 0;
            background-color: white;
            border-color: var(--relewise-checklist-facet-border-color, #eee);
            color: #333;
        }

        .rw-facet-button:not(.rw-facets-open) .rw-close-icon,
        .rw-facet-button.rw-facets-open .rw-filter-icon {
            display: none;
        }

        .rw-dimmed {
            opacity: .5;
        }

        @media (min-width: 480px) and (max-width: 1023px) {
            .rw-facets-container {
                display: grid;
                grid-template-columns: repeat(2,1fr);
            }
        }

        @media (min-width: 1024px) {
            .rw-facet-button {
                display: none;
            }
        }
    `];
}

declare global {
    interface HTMLElementTagNameMap {
        'relewise-facets': Facets;
    }
}
