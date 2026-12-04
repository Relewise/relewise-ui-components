import { RelewiseLitElement } from '../../../relewise-lit-element';
import { css, html, nothing } from 'lit';
import { property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { Events, QueryKeys, getRelewiseUISearchOptions, readCurrentUrlStateValues, updateUrlStateValues } from '../../../helpers';
import { theme } from '../../../theme';
import { CheckListFacet, CheckListFacetValue } from '../../types';

let checklistFacetInstanceId = 0;

export abstract class ChecklistFacetBase extends RelewiseLitElement {

    private readonly accessibilityId = `relewise-checklist-facet-${checklistFacetInstanceId++}`;

    abstract handleChange(e: Event, item: CheckListFacetValue): void;

    abstract getOptionDisplayValue(item: CheckListFacetValue): string;

    abstract shouldOptionBeChecked(item: CheckListFacetValue): boolean;

    @property({ type: Object })
    result: CheckListFacet | null = null;

    @property()
    label: string = '';

    @property({ attribute: false })
    urlKey?: string;

    @property({ attribute: false })
    applyFacet = () => window.dispatchEvent(new CustomEvent(Events.applyFacet));

    @property({ attribute: 'query-key-prefix' })
    queryKeyPrefix: string = QueryKeys.facet;

    @state()
    selectedValues: string[] = [];

    @state()
    showAll: boolean = false;

    clearSelectedValuesBound = this.clearSelectedValues.bind(this);

    connectedCallback(): void {
        super.connectedCallback();
        window.addEventListener(Events.search, this.clearSelectedValuesBound);

        if (this.result) {
            this.selectedValues = readCurrentUrlStateValues(this.getFacetQueryKey());
        }
    }

    disconnectedCallback() {
        window.removeEventListener(Events.search, this.clearSelectedValuesBound);
        super.disconnectedCallback();
    }

    clearSelectedValues() {
        this.selectedValues = [];
        this.updateUrlState();
    }

    updateUrlState(searchForProducts: boolean = false) {
        if (!this.result) {
            return;
        }

        updateUrlStateValues(this.getFacetQueryKey(), this.selectedValues);

        if (searchForProducts) {
            this.applyFacet();
        }
    }

    getFacetQueryKey(): string {
        if (!this.result) {
            return this.queryKeyPrefix;
        }

        if (this.urlKey) {
            return this.queryKeyPrefix + this.result.field + this.urlKey;
        }

        if ('key' in this.result) {
            return this.queryKeyPrefix + this.result.field + this.result.key;
        }

        return this.queryKeyPrefix + this.result.field;
    }

    render() {
        if (!this.result || !this.result.available || this.result?.available.length < 1) {
            return;
        }

        const localization = getRelewiseUISearchOptions()?.localization?.facets;

        const sortedAvailable = [...this.result.available].sort((a, b) =>
            this.getOptionDisplayValue(a).localeCompare(this.getOptionDisplayValue(b), undefined, {
                numeric: true,
                sensitivity: 'base',
            }));
        const facetResultsToShow = this.showAll ? sortedAvailable : sortedAvailable.slice(0, 10);
        const selectedCount = new Set(this.selectedValues).size;

        // if there are not facets options, then return nothing
        if (facetResultsToShow.length === 0) {
            this.toggleAttribute('hidden', true);
            return nothing;
        }
        return html`
        <div class="rw-facet-content" role="group" aria-label=${this.label}>
            <h3 part="title">
                ${this.label}
                ${selectedCount > 0 ? html`
                    <span class="rw-selected-count" part="selected-count" aria-hidden="true">${selectedCount}</span>
                ` : nothing}
            </h3>
            ${repeat(facetResultsToShow, item => JSON.stringify(item.value), (item, index) => html`
                    ${item.value !== undefined ? html`
                        <div>
                            <label class="rw-label" part="label" for=${`${this.accessibilityId}-${index}`}>
                                <input
                                    type="checkbox"
                                    part="input"
                                    id=${`${this.accessibilityId}-${index}`}
                                    name=${`${this.result?.field}-${this.result?.$type}-${index}`}
                                    .checked=${this.shouldOptionBeChecked(item)}
                                    @click=${(e: Event) => this.handleChange(e, item)} />
                                <span part="value">${this.getOptionDisplayValue(item)}</span>
                                <span class="rw-hits" part="hits">(${item.hits})</span>
                            </label>
                        </div>
                    ` : nothing}
            `)}
            ${this.result.available.length > 10 ? html`
                ${this.showAll ? html`
                    <relewise-button
                        class="rw-show-more"
                        @click=${() => this.showAll = false}>
                        ${localization?.showLess ?? 'Show Less'}
                    </relewise-button>` : html`
                    <relewise-button
                        class="rw-show-more"
                        @click=${() => this.showAll = true}>
                        ${localization?.showMore ?? 'Show More'}
                    </relewise-button>`}    
                ` : nothing}
    </div>
        `;
    }

    static styles = [theme, css`
        :host {
            font-family: var(--font);
            height: fit-content;

            border-bottom: 1px solid;
            border-color: var(--relewise-checklist-facet-border-color, #eee);
            padding-bottom: 1.5em;
        }

        .rw-label {
            cursor: pointer;
            display: flex;
            gap: 0.3em;
            line-height: 1.1;
            align-items: center;
            min-width: 0;
            overflow-wrap: anywhere;
            margin-top: .25em;
            margin-bottom: .25em;
        }

        .rw-label [part="value"] {
            min-width: 0;
        }

        .rw-hits {
            flex: none;
        }

        .rw-label input {
            cursor: pointer;
            margin-left: 0;
            width: 1em;
            height: 1em;
            accent-color: var(--accent-color);
        }

        .rw-show-more {
            margin: 0px;
            --button-color: white;
            --relewise-button-border-color: var(--relewise-checklist-facet-border-color, #eee);
            --relewise-button-text-color: #333;
            --relewise-button-height: auto;
            --relewise-button-font-size: 0.85em;
            --relewise-button-icon-padding: 0.3em .8em;
        }

        .rw-show-more .rw-button {
            height: auto;
            background-color: white;
            border-color: var(--relewise-checklist-facet-border-color, #eee);
            color: #333;
        }

        .rw-hits {
            color: var(--relewise-checklist-facet-hits-color, gray);
            font-size: var(--relewise-checklist-facet-hits-font-size, .85em);
        }

        h3 {
            display: flex;
            align-items: center;
            gap: 0.4em;
            margin-top: 0;
            margin-bottom: 0.5em;
            font-weight: 500;
            font-size: 1em;
        }

        .rw-selected-count {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            box-sizing: border-box;
            min-width: 1.5em;
            height: 1.5em;
            padding: 0 0.5em;
            border-radius: 9999px;
            background-color: var(--relewise-checklist-facet-selected-count-background-color, #111);
            color: var(--relewise-checklist-facet-selected-count-color, #fff);
            font-size: 0.75em;
            font-weight: 600;
            line-height: 1;
        }
    `];
}
