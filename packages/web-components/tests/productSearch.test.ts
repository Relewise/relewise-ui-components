import { assert, fixture, html, waitUntil } from '@open-wc/testing';
import { Searcher } from '@relewise/client';
import { initializeRelewiseUI, ProductSearch } from '../src';
import { Events, QueryKeys, readCurrentUrlState } from '../src/helpers';
import { mockRelewiseOptions } from './util/mockRelewiseUIOptions';

suite('product search', () => {
    const originalSearchProducts = Searcher.prototype.searchProducts;
    const originalUrl = window.location.href;

    teardown(() => {
        Searcher.prototype.searchProducts = originalSearchProducts;
        window.history.replaceState({}, document.title, originalUrl);
    });

    test('searches short URL terms and keeps them when sorting', async() => {
        const terms: (string | null)[] = [];
        Searcher.prototype.searchProducts = async function(request) {
            terms.push(request.term ?? null);
            return { hits: 1, results: [{ productId: 'product-1' }] } as any;
        };
        initializeRelewiseUI(mockRelewiseOptions()).useSearch({
            minimumQueryLength: 3,
        });
        window.history.replaceState({}, document.title, '?rw-term=ab');
        const el = await fixture<ProductSearch>(html`
            <relewise-product-search displayed-at-location="Search"></relewise-product-search>
        `);
        const results = el.renderRoot.querySelector('relewise-product-search-results')!;
        await waitUntil(() => !!results.renderRoot.querySelector('relewise-product-tile'));
        assert.isNull(results.renderRoot.querySelector('relewise-loading-spinner'));
        assert.deepEqual(terms, ['ab']);

        window.dispatchEvent(new CustomEvent(Events.applySorting));
        await waitUntil(() => terms.length === 2);
        assert.deepEqual(terms, ['ab', 'ab']);
    });

    test('limits typing but submits a short term on Enter', async() => {
        const terms: (string | null)[] = [];
        Searcher.prototype.searchProducts = async function(request) {
            terms.push(request.term ?? null);
            return { hits: 0, results: [] } as any;
        };
        initializeRelewiseUI(mockRelewiseOptions()).useSearch({
            minimumQueryLength: 3,
            debounceTimeInMs: 0,
        });
        window.history.replaceState({}, document.title, '?rw-term=shoe');
        const el = await fixture<ProductSearch>(html`
            <relewise-product-search displayed-at-location="Search"></relewise-product-search>
        `);
        await waitUntil(() => terms.length === 1);
        const bar = el.renderRoot.querySelector('relewise-product-search-bar')!;
        const input = bar.renderRoot.querySelector('relewise-search-bar')!.renderRoot.querySelector('input')!;
        const type = (value: string) => {
            input.value = value;
            input.dispatchEvent(new InputEvent('input'));
        };

        type('abc');
        type('ab');
        await new Promise(resolve => setTimeout(resolve, 20));
        assert.deepEqual(terms, ['shoe']);
        assert.equal(readCurrentUrlState(QueryKeys.term), 'shoe');

        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        await waitUntil(() => terms.length === 2);
        assert.deepEqual(terms, ['shoe', 'ab']);
        assert.equal(readCurrentUrlState(QueryKeys.term), 'ab');

        type('abc');
        await waitUntil(() => terms.length === 3);
        assert.deepEqual(terms, ['shoe', 'ab', 'abc']);
    });

    test('keeps URL state when Enter or typing submits the current term', async() => {
        initializeRelewiseUI(mockRelewiseOptions()).useSearch({ minimumQueryLength: 3, debounceTimeInMs: 0 });
        const query = '?rw-term=shoe&rw-facet-color=blue&rw-sorting=price&rw-take=32&other=keep';
        window.history.replaceState({}, document.title, query);
        const bar = await fixture<HTMLElementTagNameMap['relewise-product-search-bar']>(html`
            <relewise-product-search-bar></relewise-product-search-bar>
        `);
        const input = bar.renderRoot.querySelector('relewise-search-bar')!.renderRoot.querySelector('input')!;
        let searches = 0;
        const countSearch = () => searches++;
        window.addEventListener(Events.search, countSearch);
        try {
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
            assert.equal(window.location.search, query);

            input.value = 'sh';
            input.dispatchEvent(new InputEvent('input'));
            await bar.updateComplete;
            input.value = 'shoe';
            input.dispatchEvent(new InputEvent('input'));
            await new Promise(resolve => setTimeout(resolve, 0));
            assert.equal(window.location.search, query);
            assert.equal(searches, 0);
        } finally {
            window.removeEventListener(Events.search, countSearch);
        }
    });

    test('continues to request products for an empty term', async() => {
        let searchCalls = 0;
        Searcher.prototype.searchProducts = async function() {
            searchCalls++;
            return { hits: 0, results: [] } as any;
        };
        initializeRelewiseUI(mockRelewiseOptions()).useSearch({
            minimumQueryLength: 3,
        });
        window.history.replaceState({}, document.title, window.location.pathname);
        const el = await fixture<ProductSearch>(html`<relewise-product-search></relewise-product-search>`);
        await el.search(false);

        assert.isAtLeast(searchCalls, 1);
    });

    test('renders retail media in a slotted collection-page result grid', async() => {
        Searcher.prototype.searchProducts = async function() {
            return {
                hits: 2,
                results: [
                    { productId: 'organic-1', rank: 1 },
                    { productId: 'organic-2', rank: 2 },
                ],
                retailMedia: {
                    placements: {
                        Hero: {
                            results: [{
                                promotedDisplayAd: {
                                    campaignId: 'campaign-1',
                                    result: { displayAdId: 'hero', name: 'Collection hero' },
                                },
                            }],
                        },
                        Sponsored: {
                            results: [{
                                promotedProduct: {
                                    result: { productId: 'sponsored', rank: 1 },
                                },
                            }],
                        },
                    },
                },
            } as any;
        };
        const options = mockRelewiseOptions();
        options.templates = {
            product: async(product, { html }) => html`<article>${product.productId}</article>`,
        };
        initializeRelewiseUI(options)
            .useSearch()
            .useRetailMedia(builder => builder
                .variation({ key: 'Default', minWidth: 0 })
                .templates({
                    retailMediaDisplayAd: (ad, { html }) => html`<a href="/collection-campaign">${ad.result.name}</a>`,
                }))
            .registerSearchTarget('plp', {
                filters: builder => builder.addProductCategoryIdFilter('ImmediateParent', ['collection-id']),
                retailMedia: target => target
                    .location('Product Listing Page')
                    .placement('Hero', placement => placement.beforeResults())
                    .placement('Sponsored', placement => placement.atPosition({ position: 2 })),
            });
        window.history.replaceState({}, document.title, window.location.pathname);

        const element = await fixture<ProductSearch>(html`
            <relewise-product-search displayed-at-location="Collection" target="plp">
                <relewise-product-search-results></relewise-product-search-results>
            </relewise-product-search>
        `);
        const results = element.querySelector('relewise-product-search-results')!;

        await waitUntil(() => results.renderRoot.querySelectorAll('relewise-product-tile, relewise-retail-media-tile').length === 4);
        const items = [...results.renderRoot.querySelectorAll<HTMLElement & {
            entity?: { promotedProduct?: { result: { productId: string } } };
            product?: { productId: string };
        }>('relewise-product-tile, relewise-retail-media-tile')];

        assert.deepEqual(items.map(item => item.localName === 'relewise-product-tile'
            ? `product:${item.product?.productId}`
            : item.entity?.promotedProduct
                ? `sponsored:${item.entity.promotedProduct.result.productId}`
                : 'display:hero'), [
            'display:hero',
            'product:organic-1',
            'sponsored:sponsored',
            'product:organic-2',
        ]);
        const sponsoredTile = items[2].shadowRoot!.querySelector('relewise-product-tile')!;
        await waitUntil(() => sponsoredTile.shadowRoot?.textContent?.includes('sponsored') === true);
        assert.include(items[0].shadowRoot?.textContent ?? '', 'Collection hero');
        assert.include(sponsoredTile.shadowRoot?.textContent ?? '', 'sponsored');
        assert.equal(items[2].getAttribute('part'), 'retail-media-product');
        assert.include(items[2].getAttribute('exportparts') ?? '', 'sponsored-label');
        assert.equal(element.products.length, 2);
        assert.equal(element.searchResult?.retailMedia?.placements?.Sponsored.results?.length, 1);
    });

    test('keeps retail media positioned within each loaded page', async() => {
        let searchCalls = 0;
        Searcher.prototype.searchProducts = async function() {
            searchCalls++;
            return {
                hits: 2,
                results: [{ productId: `organic-${searchCalls}`, rank: 1 }],
                retailMedia: {
                    placements: {
                        Sponsored: {
                            results: [{
                                promotedProduct: {
                                    result: { productId: `sponsored-${searchCalls}`, rank: 1 },
                                },
                            }],
                        },
                    },
                },
            } as any;
        };
        initializeRelewiseUI(mockRelewiseOptions())
            .useSearch()
            .useRetailMedia(builder => builder
                .variation({ key: 'Default', minWidth: 0 }))
            .registerSearchTarget('plp', {
                retailMedia: target => target
                    .location('Product Listing Page')
                    .placement('Sponsored', placement => placement.atPosition({ position: 1 })),
            });
        window.history.replaceState({}, document.title, '?rw-term=shoe');

        const element = await fixture<ProductSearch>(html`
            <relewise-product-search
                displayed-at-location="Collection"
                number-of-products="1"
                target="plp">
            </relewise-product-search>
        `);
        await waitUntil(() => element.products.length === 1);

        window.dispatchEvent(new CustomEvent(Events.loadMoreProducts));
        await waitUntil(() => element.products.length === 2);

        const results = element.renderRoot.querySelector('relewise-product-search-results')!;
        const items = [...results.renderRoot.querySelectorAll<HTMLElement & {
            entity?: { promotedProduct?: { result: { productId: string } } };
            product?: { productId: string };
        }>('relewise-product-tile, relewise-retail-media-tile')];
        assert.deepEqual(items.map(item => item.localName === 'relewise-product-tile'
            ? `product:${item.product?.productId}`
            : `sponsored:${item.entity?.promotedProduct?.result.productId}`), [
            'sponsored:sponsored-1',
            'product:organic-1',
            'sponsored:sponsored-2',
            'product:organic-2',
        ]);
    });

    test('restores a saved result window and loads previous products', async() => {
        const requests: Array<{ skip: number; take: number }> = [];
        Searcher.prototype.searchProducts = async function(request) {
            const skip = (request as any).skip as number;
            const take = (request as any).take as number;
            requests.push({ skip, take });
            return {
                hits: 6,
                results: Array.from({ length: take }, (_, index) => ({
                    productId: (skip + index + 1).toString(),
                    rank: 1,
                })),
            } as any;
        };
        initializeRelewiseUI(mockRelewiseOptions()).useSearch();
        window.history.replaceState({}, document.title, '?rw-term=shoe&rw-take=4');

        const element = await fixture<ProductSearch>(html`
            <relewise-product-search
                displayed-at-location="Search"
                number-of-products="2">
            </relewise-product-search>
        `);
        await waitUntil(() => element.products.length === 2);

        assert.deepEqual(requests, [{ skip: 2, take: 2 }]);
        assert.deepEqual(element.products.map(product => product.productId), ['3', '4']);
        assert.equal(element.resultOffset, 2);
        const loadPrevious = [...element.renderRoot.querySelectorAll<HTMLElement & {
            direction: string;
            updateComplete: Promise<boolean>;
        }>('relewise-product-search-load-more-button')]
            .find(button => button.direction === 'previous')!;
        await loadPrevious.updateComplete;
        assert.include(loadPrevious.shadowRoot?.textContent ?? '', 'Load previous');

        window.dispatchEvent(new CustomEvent(Events.loadPreviousProducts));
        await waitUntil(() => element.products.length === 4);

        assert.deepEqual(requests[1], { skip: 0, take: 2 });
        assert.deepEqual(element.products.map(product => product.productId), ['1', '2', '3', '4']);
        assert.equal(element.resultOffset, 0);
        assert.equal(readCurrentUrlState(QueryKeys.take), '4');

        window.dispatchEvent(new CustomEvent(Events.loadMoreProducts));
        await waitUntil(() => element.products.length === 6);

        assert.deepEqual(requests[2], { skip: 4, take: 2 });
        assert.deepEqual(element.products.map(product => product.productId), ['1', '2', '3', '4', '5', '6']);
        assert.equal(readCurrentUrlState(QueryKeys.take), '6');
    });

    test('settles with the empty state when context resolution fails', async() => {
        const options = mockRelewiseOptions();
        options.contextSettings.getUser = async() => {
            throw new Error('Unable to resolve the user');
        };
        initializeRelewiseUI(options).useSearch();
        window.history.replaceState({}, document.title, window.location.pathname);

        const el = await fixture<ProductSearch>(html`<relewise-product-search></relewise-product-search>`);
        const results = el.renderRoot.querySelector('relewise-product-search-results') as HTMLElement & {
            showLoadingSpinner: boolean;
            updateComplete: Promise<boolean>;
        };
        await waitUntil(() => !results.showLoadingSpinner);
        await results.updateComplete;

        assert.deepEqual(el.products, []);
        assert.isNull(el.searchResult);
        assert.include(results.shadowRoot!.textContent, 'No results');
    });

    test('settles with the empty state when the SDK returns no response', async() => {
        Searcher.prototype.searchProducts = async function() {
            return undefined as any;
        };
        initializeRelewiseUI(mockRelewiseOptions()).useSearch();
        window.history.replaceState({}, document.title, window.location.pathname);

        const el = await fixture<ProductSearch>(html`<relewise-product-search></relewise-product-search>`);
        const results = el.renderRoot.querySelector('relewise-product-search-results') as HTMLElement & {
            showLoadingSpinner: boolean;
            updateComplete: Promise<boolean>;
        };
        await waitUntil(() => !results.showLoadingSpinner);
        await results.updateComplete;

        assert.deepEqual(el.products, []);
        assert.isNull(el.searchResult);
        assert.include(results.shadowRoot!.textContent, 'No results');
    });

    for (const failure of ['throws', 'returns no response'] as const) {
        test(`settles and preserves existing results when a refresh request ${failure}`, async() => {
            let searchCalls = 0;
            Searcher.prototype.searchProducts = async function() {
                searchCalls++;
                if (searchCalls === 1) {
                    return { hits: 1, results: [{ productId: 'existing' }] } as any;
                }

                if (failure === 'throws') {
                    throw new Error('Search failed');
                }

                return undefined as any;
            };
            initializeRelewiseUI(mockRelewiseOptions()).useSearch();
            window.history.replaceState({}, document.title, window.location.pathname);
            const el = await fixture<ProductSearch>(html`<relewise-product-search></relewise-product-search>`);
            await waitUntil(() => el.products.length === 1);
            const previousResult = el.searchResult;
            el.facetLabels = ['Existing'];
            const results = el.renderRoot.querySelector('relewise-product-search-results') as HTMLElement & {
                showDimmingOverlay: boolean;
                showLoadingSpinner: boolean;
            };

            await el.search(true);

            assert.strictEqual(el.searchResult, previousResult);
            assert.deepEqual(el.products.map(product => product.productId), ['existing']);
            assert.deepEqual(el.facetLabels, ['Existing']);
            assert.isFalse(results.showDimmingOverlay);
            assert.isFalse(results.showLoadingSpinner);
        });
    }

    for (const failure of ['throws', 'returns no response'] as const) {
        test(`retries the same pagination when load more ${failure}`, async() => {
            let searchCalls = 0;
            const requestedPages: number[] = [];
            const requestError = new Error('Temporary failure');
            Searcher.prototype.searchProducts = async function(request) {
                searchCalls++;
                requestedPages.push(((request as any).skip / (request as any).take) + 1);

                if (searchCalls === 1) {
                    return { hits: 4, results: [{ productId: '1' }, { productId: '2' }] } as any;
                }
                if (searchCalls === 2) {
                    if (failure === 'throws') {
                        throw requestError;
                    }

                    return undefined as any;
                }

                return { hits: 4, results: [{ productId: '3' }, { productId: '4' }] } as any;
            };
            initializeRelewiseUI(mockRelewiseOptions()).useSearch();
            window.history.replaceState({}, document.title, '?rw-term=shoe');
            const el = await fixture<ProductSearch>(html`
                <relewise-product-search
                    displayed-at-location="test"
                    number-of-products="2">
                </relewise-product-search>
            `);
            await waitUntil(() => el.products.length === 2);
            const originalConsoleError = console.error;
            const reportedErrors: unknown[][] = [];
            console.error = (...args: unknown[]) => reportedErrors.push(args);

            try {
                window.dispatchEvent(new CustomEvent(Events.loadMoreProducts));
                await waitUntil(() => searchCalls === 2);
                await waitUntil(() => el.page === 1);

                assert.equal(el.page, 1);
                assert.isNull(readCurrentUrlState(QueryKeys.take));

                window.dispatchEvent(new CustomEvent(Events.loadMoreProducts));
                await waitUntil(() => searchCalls === 3);
                await waitUntil(() => el.products.length === 4);
            } finally {
                console.error = originalConsoleError;
            }

            assert.deepEqual(requestedPages, [1, 2, 2]);
            assert.equal(readCurrentUrlState(QueryKeys.take), '4');
            assert.deepEqual(el.products.map(product => product.productId), ['1', '2', '3', '4']);
            assert.lengthOf(reportedErrors, failure === 'throws' ? 1 : 0);
            if (failure === 'throws') {
                assert.equal(reportedErrors[0][0], 'Relewise Web Components: Product search failed.');
                assert.strictEqual(reportedErrors[0][1], requestError);
            }
        });
    }

    test('passes total hits to slotted facets', async() => {
        Searcher.prototype.searchProducts = async function() {
            return {
                hits: 26,
                results: [],
                facets: { items: [] },
            } as any;
        };
        initializeRelewiseUI(mockRelewiseOptions()).useSearch();
        window.history.replaceState({}, document.title, window.location.pathname);
        const el = await fixture<ProductSearch>(html`
            <relewise-product-search displayed-at-location="test">
                <relewise-facets></relewise-facets>
            </relewise-product-search>
        `);
        const facets = el.querySelector('relewise-facets')!;

        await waitUntil(() => facets.getAttribute('total-hits') === '26');

        assert.equal(facets.getAttribute('total-hits'), '26');
    });

    test('does not issue a request after disconnecting during context resolution', async() => {
        let searchCalls = 0;
        Searcher.prototype.searchProducts = async function() {
            searchCalls++;
            return { hits: 0, results: [] } as any;
        };
        const options = mockRelewiseOptions();
        const getUser = options.contextSettings.getUser;
        let contextCalls = 0;
        let releaseContext!: () => void;
        const contextGate = new Promise<void>(resolve => releaseContext = resolve);
        options.contextSettings.getUser = async() => {
            contextCalls++;
            await contextGate;
            return getUser();
        };
        initializeRelewiseUI(options).useSearch();
        window.history.replaceState({}, document.title, window.location.pathname);
        const el = await fixture<ProductSearch>(html`<relewise-product-search></relewise-product-search>`);
        await waitUntil(() => contextCalls === 1);

        el.remove();
        releaseContext();
        await new Promise(resolve => setTimeout(resolve, 0));

        assert.equal(searchCalls, 0);
        assert.deepEqual(el.products, []);
        assert.isNull(el.searchResult);
    });

    test('ignores a response received after disconnecting an in-flight request', async() => {
        let capturedSignal: AbortSignal | undefined;
        let releaseResponse!: () => void;
        const responseGate = new Promise<void>(resolve => releaseResponse = resolve);
        Searcher.prototype.searchProducts = async function(_request, requestOptions) {
            capturedSignal = requestOptions!.abortSignal;
            await responseGate;
            return { hits: 1, results: [{ productId: 'stale' }] } as any;
        };
        initializeRelewiseUI(mockRelewiseOptions()).useSearch();
        window.history.replaceState({}, document.title, window.location.pathname);
        const el = await fixture<ProductSearch>(html`<relewise-product-search></relewise-product-search>`);
        await waitUntil(() => capturedSignal !== undefined);

        el.remove();
        assert.isTrue(capturedSignal!.aborted);
        releaseResponse();
        await new Promise(resolve => setTimeout(resolve, 0));

        assert.deepEqual(el.products, []);
        assert.isNull(el.searchResult);
    });
});
