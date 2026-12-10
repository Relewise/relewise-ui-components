import { assert, fixture, fixtureCleanup, html, waitUntil } from '@open-wc/testing';
import { ContentRecommendationResponse, ContentResult, ProductRecommendationResponse, ProductResult, Recommender } from '@relewise/client';
import { initializeRelewiseUI, PersonalContent, PopularProducts } from '../src';
import { clearRegisteredLightDomStylesForTesting } from '../src/lightDomStyles';
import { mockRelewiseOptions } from './util/mockRelewiseUIOptions';

suite('recommendation sliders', () => {
    const originalProducts = Recommender.prototype.recommendPopularProducts;
    const originalContent = Recommender.prototype.recommendPersonalContents;

    setup(() => {
        Recommender.prototype.recommendPopularProducts = async() => ({
            recommendations: Array.from({ length: 8 }, (_, index) => ({
                productId: `product-${index}`,
                displayName: `Product ${index}`,
                data: {},
            } as ProductResult)),
        } as ProductRecommendationResponse);
        Recommender.prototype.recommendPersonalContents = async() => ({
            recommendations: Array.from({ length: 8 }, (_, index) => ({
                contentId: `content-${index}`,
                displayName: `Content ${index}`,
                data: {},
            } as ContentResult)),
        } as ContentRecommendationResponse);
        clearRegisteredLightDomStylesForTesting();
    });

    teardown(() => {
        fixtureCleanup();
        Recommender.prototype.recommendPopularProducts = originalProducts;
        Recommender.prototype.recommendPersonalContents = originalContent;
        clearRegisteredLightDomStylesForTesting();
        window.relewiseUIOptions = undefined!;
    });

    for (const domMode of ['shadow', 'light'] as const) {
        for (const entity of ['product', 'content'] as const) {
            async function create(slider: boolean, heading = false) {
                const options = mockRelewiseOptions();
                options.components = { domMode };
                initializeRelewiseUI(options).useRecommendations();
                const title = heading ? html`<h2 slot="before-results">Recommendations</h2>` : html``;
                const el = await fixture<PopularProducts | PersonalContent>(entity === 'product' ? html`
                    <relewise-popular-products displayed-at-location="test" ?slider=${slider}>
                        ${title}
                    </relewise-popular-products>
                ` : html`
                    <relewise-personal-content displayed-at-location="test" ?slider=${slider}>
                        ${title}
                    </relewise-personal-content>
                `);
                el.style.cssText = 'width: 600px; --relewise-recommendation-grid-columns: 3; --relewise-recommendation-grid-mobile-columns: 3;';
                await waitUntil(() => el.renderRoot.querySelectorAll(`relewise-${entity}-tile`).length === 8);
                return el;
            }

            test(`${entity} ${domMode}: preserves the default grid and supports toggling the slider`, async() => {
                const el = await create(false);
                assert.notExists(el.renderRoot.querySelector('.rw-recommendation-grid'));
                assert.equal(getComputedStyle(el).overflowX, 'visible');

                el.setAttribute('slider', '');
                await el.updateComplete;
                const grid = el.renderRoot.querySelector<HTMLElement>('.rw-recommendation-grid')!;
                assert.equal(getComputedStyle(grid).overflowX, 'auto');
                assert.equal(grid.tabIndex, 0);

                el.slider = false;
                await el.updateComplete;
                assert.isFalse(el.hasAttribute('slider'));
                assert.notExists(el.renderRoot.querySelector('.rw-recommendation-grid'));
            });

            test(`${entity} ${domMode}: scrolls a single row with configurable sizing and snapping`, async() => {
                const el = await create(true);
                const grid = el.renderRoot.querySelector<HTMLElement>('.rw-recommendation-grid')!;
                const tiles = Array.from(grid.children) as HTMLElement[];
                const gap = parseFloat(getComputedStyle(grid).columnGap);
                assert.closeTo(tiles[0].getBoundingClientRect().width, (grid.clientWidth - 2 * gap) / 3, 1);
                assert.isTrue(tiles.every(tile => Math.abs(tile.offsetTop - tiles[0].offsetTop) < 1));
                assert.isAbove(grid.scrollWidth, grid.clientWidth);
                assert.equal(getComputedStyle(grid).scrollSnapType, 'x mandatory');
                assert.equal(getComputedStyle(tiles[0]).scrollSnapAlign, 'start');
                assert.isTrue(grid.part.contains(`${entity}-recommendation-grid`));
                assert.isTrue(tiles[0].part.contains(`${entity}-tile`));

                grid.scrollTo({ left: 250, behavior: 'instant' });
                await waitUntil(() => grid.scrollLeft > 0);
                assert.isAtMost(grid.getBoundingClientRect().width, 600);
            });

            test(`${entity} ${domMode}: keeps the heading outside the scroll container`, async() => {
                const el = await create(true, true);
                const grid = el.renderRoot.querySelector<HTMLElement>('.rw-recommendation-grid')!;
                assert.notExists(grid.querySelector('slot, h2'));
                const heading = el.querySelector<HTMLElement>('h2')!;
                assert.isBelow(heading.getBoundingClientRect().top, grid.getBoundingClientRect().top);
                assert.notEqual(getComputedStyle(heading).display, 'none');
            });
        }
    }

    for (const domMode of ['shadow', 'light'] as const) {
        test(`${domMode}: reserves marker height before the next section`, async() => {
            const options = mockRelewiseOptions();
            options.components = { domMode };
            initializeRelewiseUI(options).useRecommendations();
            const wrapper = await fixture<HTMLElement>(html`
                <div>
                    <relewise-popular-products slider slider-markers displayed-at-location="test">
                        <h2 slot="before-results">Recommendations</h2>
                    </relewise-popular-products>
                    <h2 style="margin: 0">Next section</h2>
                </div>
            `);
            const el = wrapper.querySelector('relewise-popular-products')!;
            await waitUntil(() => el.renderRoot.querySelector('relewise-product-tile') !== null);
            if (!CSS.supports('scroll-marker-group: after')) {
                return;
            }

            const grid = el.renderRoot.querySelector<HTMLElement>('.rw-recommendation-grid')!;
            const layout = el.renderRoot.querySelector<HTMLElement>('.rw-recommendation-layout')!;
            const groupStyle = getComputedStyle(grid, '::scroll-marker-group');
            const markerHeight = parseFloat(getComputedStyle(grid.children[0], '::scroll-marker').height);
            const markerAreaHeight = markerHeight + parseFloat(groupStyle.paddingTop) + parseFloat(groupStyle.paddingBottom);
            const nextSection = wrapper.lastElementChild!;
            const minimumBottom = grid.getBoundingClientRect().bottom + parseFloat(getComputedStyle(layout).rowGap) + markerAreaHeight;

            assert.isAtLeast(parseFloat(groupStyle.height), markerHeight);
            assert.isAtLeast(nextSection.getBoundingClientRect().top, minimumBottom - 1);
        });
    }

    test('controls and markers are opt-in CSS enhancements', async() => {
        initializeRelewiseUI(mockRelewiseOptions()).useRecommendations();
        const el = await fixture<PopularProducts>(html`
            <relewise-popular-products slider displayed-at-location="test"></relewise-popular-products>
        `);
        await waitUntil(() => el.renderRoot.querySelector('.rw-recommendation-grid') !== null);
        const grid = el.renderRoot.querySelector<HTMLElement>('.rw-recommendation-grid')!;
        // Headless Firefox forces native scrollbars off, so compare with its native default.
        const nativeScrollbarWidth = getComputedStyle(el).getPropertyValue('scrollbar-width');
        assert.equal(getComputedStyle(grid).getPropertyValue('scrollbar-width'), nativeScrollbarWidth);
        assert.equal(getComputedStyle(grid).getPropertyValue('scroll-marker-group').trim(), CSS.supports('scroll-marker-group: after') ? 'none' : '');
        el.setAttribute('slider-controls', '');
        el.setAttribute('slider-markers', '');
        if (CSS.supports('selector(::scroll-button(*))')) {
            assert.include(getComputedStyle(grid, '::scroll-button(inline-end)').content, 'Next recommendations');
            if (CSS.supports('anchor-name: --rw-recommendation-slider') && CSS.supports('anchor-scope: --rw-recommendation-slider')) {
                const layout = el.renderRoot.querySelector<HTMLElement>('.rw-recommendation-layout')!;
                const gridBounds = grid.getBoundingClientRect();
                const expectedCenter = gridBounds.top - layout.getBoundingClientRect().top + gridBounds.height / 2;
                assert.closeTo(parseFloat(getComputedStyle(grid, '::scroll-button(inline-end)').top), expectedCenter, 1);
            }
            el.dir = 'rtl';
            assert.equal(getComputedStyle(grid, '::scroll-button(inline-end)').direction, 'rtl');
            assert.equal(getComputedStyle(grid).getPropertyValue('scrollbar-width'), 'none');
            el.style.setProperty('--relewise-recommendation-slider-next-label', '\'More recommendations\'');
            assert.include(getComputedStyle(grid, '::scroll-button(inline-end)').content, 'More recommendations');
        }
        if (CSS.supports('scroll-marker-group: after')) {
            assert.match(getComputedStyle(grid).getPropertyValue('scroll-marker-group').trim(), /^after(?: links)?$/);
            assert.equal(getComputedStyle(grid).getPropertyValue('scrollbar-width'), 'none');
        }
        if (!CSS.supports('selector(::scroll-button(*))') && !CSS.supports('scroll-marker-group: after')) {
            assert.equal(getComputedStyle(grid).getPropertyValue('scrollbar-width'), nativeScrollbarWidth);
        }
        el.removeAttribute('slider-controls');
        el.removeAttribute('slider-markers');
        assert.equal(getComputedStyle(grid).getPropertyValue('scrollbar-width'), nativeScrollbarWidth);
    });

    test('empty recommendations render no slider or controls', async() => {
        Recommender.prototype.recommendPopularProducts = async() => ({ recommendations: [] } as ProductRecommendationResponse);
        initializeRelewiseUI(mockRelewiseOptions()).useRecommendations();
        const el = await fixture<PopularProducts>(html`
            <relewise-popular-products slider slider-controls slider-markers displayed-at-location="test">
                <h2 slot="before-results">Recommendations</h2>
            </relewise-popular-products>
        `);
        await el.fetchAndUpdateProducts();
        await el.updateComplete;
        assert.shadowDom.equal(el, '');
    });
});
