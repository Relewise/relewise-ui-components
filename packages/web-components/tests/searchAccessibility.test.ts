import { assert, fixture, fixtureCleanup, html, waitUntil } from '@open-wc/testing';
import { Searcher } from '@relewise/client';
import { ChecklistStringValueFacet, Facets, initializeRelewiseUI, ProductSearch, ProductSearchOverlay, UniversalSearch } from '../src';
import { clearUrlState } from '../src/helpers';
import { mockRelewiseOptions } from './util/mockRelewiseUIOptions';

async function searchInput(overlay: ProductSearchOverlay): Promise<HTMLInputElement> {
    const searchBar = overlay.renderRoot.querySelector('relewise-search-bar')!;
    await searchBar.updateComplete;
    return searchBar.renderRoot.querySelector<HTMLInputElement>('#search-input')!;
}

const facetResult = {
    $type: 'Relewise.Client.DataTypes.Search.Facets.Result.ProductDataStringValueFacetResult, Relewise.Client',
    field: 'Data',
    key: 'Color',
    available: [{ value: 'Blue', hits: 2, selected: false }],
};

suite('search accessibility', () => {
    const originalBatch = Searcher.prototype.batch;
    const originalSearchProducts = Searcher.prototype.searchProducts;

    teardown(() => {
        fixtureCleanup();
        clearUrlState();
        Searcher.prototype.batch = originalBatch;
        Searcher.prototype.searchProducts = originalSearchProducts;
    });

    ['shadow', 'light'].forEach(domMode => {
        function initialize(minimumQueryLength = 1) {
            const options = mockRelewiseOptions();
            options.components = { domMode: domMode as 'shadow' | 'light' };
            initializeRelewiseUI(options).useSearch({
                debounceTimeInMs: 0,
                minimumQueryLength,
                localization: {
                    searchBar: { clear: 'Clear query' },
                    searchResults: { results: 'Matches', noResults: 'Nothing found' },
                },
                universalSearch: { entities: { products: {} } },
            });
        }

        test(`names checklist groups and keeps label associations unique in ${domMode} DOM`, async() => {
            initialize();
            const container = await fixture(html`
                <div>
                    <relewise-checklist-string-value-facet .result=${facetResult} label="Color"></relewise-checklist-string-value-facet>
                    <relewise-checklist-string-value-facet .result=${facetResult} label="Other color"></relewise-checklist-string-value-facet>
                </div>
            `);
            const facets = [...container.querySelectorAll<ChecklistStringValueFacet>('relewise-checklist-string-value-facet')];
            await Promise.all(facets.map(facet => facet.updateComplete));
            const inputs = facets.map(facet => facet.renderRoot.querySelector('input')!);
            assert.notEqual(inputs[0].id, inputs[1].id);
            facets.forEach((facet, index) => {
                assert.equal(facet.renderRoot.querySelector('[role="group"]')?.getAttribute('aria-label'), facet.label);
                assert.equal(facet.renderRoot.querySelector('label')?.htmlFor, inputs[index].id);
                assert.isFalse(inputs[index].checked);
            });
        });

        test(`exposes filter visibility and removes collapsed controls in ${domMode} DOM`, async() => {
            initialize();
            const facets = await fixture<Facets>(html`<relewise-facets .totalHits=${5} .facetResult=${{ items: [facetResult] }} .labels=${['Color']}></relewise-facets>`);
            facets.showFacets = false;
            await facets.updateComplete;
            const triggerComponent = facets.renderRoot.querySelector('relewise-button')!;
            await triggerComponent.updateComplete;
            const trigger = triggerComponent.renderRoot.querySelector('button')!;
            assert.equal(triggerComponent.tagName, 'RELEWISE-BUTTON');
            triggerComponent.style.setProperty('--relewise-button-text-font-weight', '700');
            assert.equal(getComputedStyle(trigger).fontWeight, '700');
            assert.equal(trigger.tagName, 'BUTTON');
            assert.equal(trigger.getAttribute('aria-expanded'), 'false');
            assert.isNull(facets.renderRoot.querySelector('relewise-checklist-string-value-facet'));
            trigger.click();
            await facets.updateComplete;
            await triggerComponent.updateComplete;
            assert.equal(trigger.getAttribute('aria-expanded'), 'true');
            assert.deepEqual(trigger.ariaControlsElements, [facets.renderRoot.querySelector('.rw-facets-container')!]);
            trigger.click();
            await facets.updateComplete;
            assert.isNull(facets.renderRoot.querySelector('relewise-checklist-string-value-facet'));
            await triggerComponent.updateComplete;
            assert.strictEqual(triggerComponent.renderRoot.querySelector('button'), trigger);
            assert.deepEqual(trigger.ariaControlsElements, []);
        });

        test(`closes the overlay and restores input focus on Escape from Clear search in ${domMode} DOM`, async() => {
            initialize();
            const overlay = await fixture<ProductSearchOverlay>(html`<relewise-product-search-overlay displayed-at-location="Test"></relewise-product-search-overlay>`);
            overlay.term = 'shoe';
            overlay.results = [{ searchTermPrediction: { term: 'shoes' } as any }];
            overlay.hasCompletedSearchRequest = true;
            const input = await searchInput(overlay);
            input.focus();
            await overlay.updateComplete;
            const searchBar = overlay.renderRoot.querySelector('relewise-search-bar')!;
            await searchBar.updateComplete;
            const clear = searchBar.renderRoot.querySelector<HTMLButtonElement>('button.rw-icon')!;
            clear.focus();
            assert.equal(searchBar.shadowRoot?.activeElement ?? document.activeElement, clear);
            assert.isNotNull(overlay.renderRoot.querySelector('relewise-product-search-overlay-results'));

            const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true, cancelable: true });
            clear.dispatchEvent(escape);
            await overlay.updateComplete;
            await searchBar.updateComplete;
            assert.isTrue(escape.defaultPrevented);
            assert.isNull(overlay.renderRoot.querySelector('relewise-product-search-overlay-results'));
            assert.equal(searchBar.shadowRoot?.activeElement ?? document.activeElement, input);
            assert.equal(input.value, 'shoe');
            assert.equal(input.getAttribute('aria-expanded'), 'false');
            assert.deepEqual(input.ariaControlsElements, []);
        });

        test(`resumes typing after Escape at the minimum query length in ${domMode} DOM`, async() => {
            initialize(3);
            Searcher.prototype.batch = async() => ({ responses: [{ hits: 0, results: [] }] }) as any;
            const overlay = await fixture<ProductSearchOverlay>(html`
                <relewise-product-search-overlay displayed-at-location="Test"></relewise-product-search-overlay>
            `);
            const input = await searchInput(overlay);
            const type = (term: string) => {
                input.value = term;
                input.dispatchEvent(new InputEvent('input'));
            };
            input.focus();
            type('coa');
            await waitUntil(() => input.getAttribute('aria-expanded') === 'true');
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));
            await waitUntil(() => input.getAttribute('aria-expanded') === 'false');

            type('co');
            await overlay.updateComplete;
            assert.isNull(overlay.renderRoot.querySelector('relewise-product-search-overlay-results'));
            type('cor');
            await waitUntil(() => input.getAttribute('aria-expanded') === 'true');
            assert.isNotNull(overlay.renderRoot.querySelector('relewise-product-search-overlay-results'));
        });

        test(`continues arrow navigation across mixed overlay results in ${domMode} DOM`, async() => {
            initialize();
            Searcher.prototype.batch = async() => ({ responses: [{ hits: 0, results: [] }] }) as any;
            const overlay = await fixture<ProductSearchOverlay>(html`<relewise-product-search-overlay displayed-at-location="Test"></relewise-product-search-overlay>`);
            overlay.term = 'shoe';
            overlay.results = [
                { redirect: { destination: '#campaign', data: { Title: 'Campaign' } } as any },
                { title: 'Suggestions' },
                { searchTermPrediction: { term: 'shoes' } as any },
                { title: 'Products' },
                { product: { productId: 'shoe', displayName: 'Shoe', salesPrice: 10, data: { Url: { value: '#shoe' } } } as any },
                { title: 'Categories' },
                { productCategory: { categoryId: 'footwear', displayName: 'Footwear', data: { Url: { value: '#footwear' } } } as any },
                { product: { productId: 'unlinked', displayName: 'No link', salesPrice: 10 } as any },
                { showAllResults: true },
            ];
            overlay.hasCompletedSearchRequest = true;
            const input = await searchInput(overlay);
            input.focus();
            await overlay.updateComplete;
            const popup = overlay.renderRoot.querySelector('relewise-product-search-overlay-results')!;
            await popup.updateComplete;
            assert.equal(input.getAttribute('role'), 'combobox');
            assert.equal(input.getAttribute('aria-autocomplete'), 'list');
            assert.equal(input.getAttribute('aria-haspopup'), 'dialog');
            assert.equal(input.getAttribute('aria-expanded'), 'true');
            assert.deepEqual(input.ariaControlsElements, [popup]);
            assert.equal(popup.getAttribute('role'), 'dialog');
            assert.equal(popup.getAttribute('aria-label'), 'Search suggestions');
            const product = popup.renderRoot.querySelector('relewise-product-search-overlay-product')!;
            const category = popup.renderRoot.querySelector('relewise-product-search-overlay-product-category')!;
            const unlinkedProduct = popup.renderRoot.querySelectorAll('relewise-product-search-overlay-product')[1];
            await Promise.all([product.updateComplete, category.updateComplete, unlinkedProduct.updateComplete]);
            const controls = [
                popup.renderRoot.querySelector<HTMLAnchorElement>('a')!,
                popup.renderRoot.querySelector<HTMLButtonElement>('button')!,
                product.renderRoot.querySelector<HTMLAnchorElement>('a')!,
                category.renderRoot.querySelector<HTMLAnchorElement>('a')!,
                unlinkedProduct,
                popup.renderRoot.querySelectorAll<HTMLButtonElement>('button')[1],
            ];
            function activeElement(): Element | null {
                let active = document.activeElement;
                while (active?.shadowRoot?.activeElement) {
                    active = active.shadowRoot.activeElement;
                }
                return active;
            }
            async function arrow(key: string, expected: HTMLElement): Promise<void> {
                const event = new KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true });
                activeElement()!.dispatchEvent(event);
                assert.isTrue(event.defaultPrevented);
                await waitUntil(() => activeElement() === expected);
            }
            await arrow('ArrowUp', controls[5]);
            await arrow('ArrowDown', controls[5]);
            for (let index = 4; index >= 0; index--) {
                await arrow('ArrowUp', controls[index]);
            }
            await arrow('ArrowUp', controls[0]);
            for (let index = 1; index < controls.length; index++) {
                await arrow('ArrowDown', controls[index]);
            }
            await overlay.updateComplete;
            await popup.updateComplete;
            assert.equal(unlinkedProduct.getAttribute('tabindex'), '-1');
            assert.equal(unlinkedProduct.getAttribute('aria-label'), 'No link');
            assert.equal(overlay.selectedIndex, 8);
            assert.lengthOf(popup.renderRoot.querySelectorAll('[selected]'), 1);
            const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, composed: true, cancelable: true });
            controls[5].dispatchEvent(tab);
            assert.isFalse(tab.defaultPrevented);
            controls[5].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));
            await overlay.updateComplete;
            assert.equal(activeElement(), input);
            assert.equal(input.getAttribute('aria-expanded'), 'false');
            const searchBar = overlay.renderRoot.querySelector('relewise-search-bar')!;
            await searchBar.updateComplete;
            assert.deepEqual(input.ariaControlsElements, []);
            const clear = searchBar.renderRoot.querySelector<HTMLButtonElement>('button.rw-icon')!;
            assert.equal(clear.getAttribute('aria-label'), 'Clear query');
            clear.click();
            await overlay.updateComplete;
            await searchBar.updateComplete;
            assert.equal(input.value, '');
        });

        test(`updates one persistent localized overlay status in ${domMode} DOM`, async() => {
            initialize();
            let hits = 2;
            Searcher.prototype.batch = async() => ({ responses: [{ hits, results: hits ? [{ productId: 'shoe', displayName: 'Shoe' }] : [] }] }) as any;
            const overlay = await fixture<ProductSearchOverlay>(html`<relewise-product-search-overlay displayed-at-location="Test"></relewise-product-search-overlay>`);
            const status = overlay.renderRoot.querySelector('[role="status"]')!;
            assert.equal(status.textContent, '');
            overlay.term = 'shoe';
            (await searchInput(overlay)).focus();
            await overlay.search('shoe');
            await overlay.updateComplete;
            assert.equal(status.textContent, '2 Matches');
            hits = 0;
            await overlay.search('missing');
            await overlay.updateComplete;
            assert.strictEqual(overlay.renderRoot.querySelector('[role="status"]'), status);
            assert.equal(status.textContent, 'Nothing found');
            overlay.setSearchTerm('');
            await overlay.updateComplete;
            assert.equal(status.textContent, '');
        });

        test(`announces category-only and mixed overlay result totals in ${domMode} DOM`, async() => {
            initialize();
            let productHits = 0;
            Searcher.prototype.batch = async() => ({ responses: [
                { hits: productHits, results: productHits ? [{ productId: 'shoe', displayName: 'Shoe' }] : [] },
                {
                    $type: 'ProductCategorySearchResponse',
                    hits: 3,
                    results: [{ categoryId: 'shoes', displayName: 'Shoes' }],
                },
            ] }) as any;
            const overlay = await fixture<ProductSearchOverlay>(html`<relewise-product-search-overlay displayed-at-location="Test"></relewise-product-search-overlay>`);
            overlay.term = 'shoe';
            (await searchInput(overlay)).focus();
            await overlay.search('shoe');
            await overlay.updateComplete;
            const status = overlay.renderRoot.querySelector('[role="status"]')!;
            assert.equal(status.textContent, '3 Matches');
            assert.equal(overlay.productSearchResultHits, 0);
            productHits = 2;
            await overlay.search('shoe');
            await overlay.updateComplete;
            assert.equal(status.textContent, '5 Matches');
            assert.equal(overlay.productSearchResultHits, 2);
        });

        test(`announces product count changes outside custom slots in ${domMode} DOM`, async() => {
            initialize();
            let hits = 3;
            Searcher.prototype.searchProducts = async() => ({ hits, results: [] }) as any;
            const search = await fixture<ProductSearch>(html`<relewise-product-search displayed-at-location="Test"><div>Custom results</div></relewise-product-search>`);
            await search.search(true);
            await search.updateComplete;
            const status = search.renderRoot.querySelector('[role="status"]')!;
            assert.equal(status.textContent, '3 Matches');
            hits = 0;
            await search.search(true);
            await search.updateComplete;
            assert.strictEqual(search.renderRoot.querySelector('[role="status"]'), status);
            assert.equal(status.textContent, 'Nothing found');
        });

        test(`announces Universal Search count changes and empty states in ${domMode} DOM`, async() => {
            initialize();
            let hits = 4;
            Searcher.prototype.batch = async() => ({ responses: [{
                $type: 'Relewise.Client.Responses.Search.ProductSearchResponse, Relewise.Client',
                hits,
                results: [],
            }] }) as any;
            const search = await fixture<UniversalSearch>(html`<relewise-universal-search></relewise-universal-search>`);
            search.open();
            await search.updateComplete;
            const status = search.renderRoot.querySelector('[role="status"]')!;
            assert.equal(status.textContent?.trim(), '');
            const combobox = search.renderRoot.querySelector('relewise-search-combobox')!;
            await combobox.updateComplete;
            const input = combobox.renderRoot.querySelector<HTMLInputElement>('input')!;
            input.value = 'shoe';
            input.dispatchEvent(new Event('input'));
            await waitUntil(() => status.textContent?.includes('Products: 4 Results'));
            hits = 0;
            input.value = 'missing';
            input.dispatchEvent(new Event('input'));
            await waitUntil(() => status.textContent?.includes('Products: 0 Results'));
            assert.strictEqual(search.renderRoot.querySelector('[role="status"]'), status);
        });
    });
});
