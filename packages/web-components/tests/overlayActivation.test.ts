import { assert, fixture, fixtureCleanup, html, waitUntil } from '@open-wc/testing';
import { initializeRelewiseUI, ProductSearchOverlay, SearchResult } from '../src';
import { mockRelewiseOptions } from './util/mockRelewiseUIOptions';

suite('overlay result activation', () => {
    const originalUrl = window.location.href;

    teardown(() => {
        fixtureCleanup();
        window.history.replaceState({}, document.title, originalUrl);
    });

    ['shadow', 'light'].forEach(domMode => {
        async function overlay(customTemplates = false): Promise<ProductSearchOverlay> {
            const options = mockRelewiseOptions();
            options.components = { domMode: domMode as 'shadow' | 'light' };
            initializeRelewiseUI(options).useSearch({
                templates: customTemplates ? {
                    searchOverlayProductResult: (_product, { html }) => html`<a href="#custom-product">Custom product</a>`,
                    searchOverlayProductCategoryResult: (_category, { html }) => html`<a href="#custom-category">Custom category</a>`,
                } : undefined,
            });
            const element = await fixture<ProductSearchOverlay>(html`<relewise-product-search-overlay displayed-at-location="Test"></relewise-product-search-overlay>`);
            element.term = 'shoe';
            element.hasCompletedSearchRequest = true;
            element.searchBarInFocus = true;
            return element;
        }

        [false, true].forEach(customTemplates => {
            test(`activates selected product and category destinations with ${customTemplates ? 'custom' : 'default'} templates in ${domMode} DOM`, async() => {
                const element = await overlay(customTemplates);
                element.results = [
                    { title: 'Products' },
                    { product: { productId: 'shoe', displayName: 'Shoe', salesPrice: 10, data: { Url: { value: '#product' } } } as any },
                    { title: 'Categories' },
                    { productCategory: { categoryId: 'shoes', displayName: 'Shoes', data: { Url: { value: '#category' } } } as any },
                ];
                await element.updateComplete;
                const results = element.renderRoot.querySelector('relewise-product-search-overlay-results')!;
                await results.updateComplete;
                await Promise.all([
                    results.renderRoot.querySelector('relewise-product-search-overlay-product')!.updateComplete,
                    results.renderRoot.querySelector('relewise-product-search-overlay-product-category')!.updateComplete,
                ]);
                for (const [index, hash] of [[1, customTemplates ? '#custom-product' : '#product'], [3, customTemplates ? '#custom-category' : '#category']] as const) {
                    element.selectedIndex = index;
                    element.handleActionOnResult(element.results[index]);
                    await waitUntil(() => window.location.hash === hash);
                }
            });
        });

        test(`keeps empty product and category destinations noninteractive in ${domMode} DOM`, async() => {
            const element = await overlay();
            element.results = [
                { product: { productId: 'shoe', displayName: 'Shoe', salesPrice: 10, data: { Url: { value: '' } } } as any },
                { productCategory: { categoryId: 'shoes', displayName: 'Shoes', data: { Url: { value: '' } } } as any },
            ];
            await element.updateComplete;
            const results = element.renderRoot.querySelector('relewise-product-search-overlay-results')!;
            await results.updateComplete;
            const tiles = [
                results.renderRoot.querySelector('relewise-product-search-overlay-product')!,
                results.renderRoot.querySelector('relewise-product-search-overlay-product-category')!,
            ];
            await Promise.all(tiles.map(tile => tile.updateComplete));
            for (const [index, tile] of tiles.entries()) {
                assert.isNull(tile.renderRoot.querySelector('a'));
                await results.focusResult(index);
                assert.equal(results.shadowRoot?.activeElement ?? document.activeElement, tile);
                element.selectedIndex = index;
                element.handleActionOnResult(element.results[index]);
                assert.equal(window.location.href, originalUrl);
            }
        });

        test(`preserves suggestion, show-all, redirect, and search-submit actions in ${domMode} DOM`, async() => {
            const element = await overlay();
            const terms: string[] = [];
            const navigations: (string | undefined)[] = [];
            let navigationSucceeds = true;
            element.setSearchTerm = term => terms.push(term);
            element.redirectToSearchPage = term => {
                navigations.push(term);
                return navigationSucceeds;
            };
            const suggestion: SearchResult = { searchTermPrediction: { term: 'shoes' } as any };
            element.handleActionOnResult(suggestion);
            assert.deepEqual(terms, ['shoes']);
            element.navigateOnSuggestion = true;
            element.handleActionOnResult(suggestion);
            assert.deepEqual(navigations, ['shoes']);
            assert.deepEqual(terms, ['shoes']);
            navigationSucceeds = false;
            element.handleActionOnResult(suggestion);
            assert.deepEqual(terms, ['shoes', 'shoes']);
            element.searchPageUrl = '/search';
            element.handleActionOnResult({ showAllResults: true });
            element.handleActionOnResult();
            assert.deepEqual(navigations, ['shoes', 'shoes', undefined, undefined]);
            element.handleActionOnResult({ redirect: { destination: '#explicit' } as any });
            await waitUntil(() => window.location.hash === '#explicit');
            element.redirects = [{ destination: '#matching-term' } as any];
            element.handleActionOnResult();
            await waitUntil(() => window.location.hash === '#matching-term');
            assert.lengthOf(navigations, 4);
        });

        test(`keeps rendered suggestion and show-all buttons wired to their actions in ${domMode} DOM`, async() => {
            const element = await overlay();
            const terms: string[] = [];
            const navigations: (string | undefined)[] = [];
            element.setSearchTerm = term => terms.push(term);
            element.redirectToSearchPage = term => { navigations.push(term); return true; };
            element.results = [{ searchTermPrediction: { term: 'shoes' } as any }, { showAllResults: true }];
            await element.updateComplete;
            const results = element.renderRoot.querySelector('relewise-product-search-overlay-results')!;
            await results.updateComplete;
            results.renderRoot.querySelectorAll<HTMLButtonElement>('button')[0].click();
            results.renderRoot.querySelectorAll<HTMLButtonElement>('button')[1].click();
            assert.deepEqual(terms, ['shoes']);
            assert.deepEqual(navigations, [undefined]);
            element.navigateOnSuggestion = true;
            await element.updateComplete;
            await results.updateComplete;
            results.renderRoot.querySelector<HTMLButtonElement>('button')!.click();
            assert.deepEqual(navigations, [undefined, 'shoes']);
        });
    });
});
