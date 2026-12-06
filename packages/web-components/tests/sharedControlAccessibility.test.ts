import { assert, fixture, fixtureCleanup, html } from '@open-wc/testing';
import { Button, initializeRelewiseUI, ProductSearchOverlay, SearchBar } from '../src';
import { mockRelewiseOptions } from './util/mockRelewiseUIOptions';

suite('shared control accessibility', () => {
    teardown(() => fixtureCleanup());

    (['shadow', 'light'] as const).forEach(domMode => {
        function initialize() {
            const options = mockRelewiseOptions();
            options.components = { domMode };
            initializeRelewiseUI(options).useSearch();
        }

        test(`preserves plain button behavior, content, and CSS variables in ${domMode} DOM`, async() => {
            initialize();
            let calls = 0;
            const button = await fixture<Button>(html`
                <relewise-button button-text="Continue"
                    style="--relewise-button-text-font-weight: 700; --relewise-button-border-color: rgb(12, 34, 56)"
                    .handleClick=${() => calls++}>
                    <span class="consumer-icon">Icon</span>
                </relewise-button>
            `);
            const native = button.renderRoot.querySelector('button')!;
            assert.equal(native.type, 'submit');
            assert.isNull(native.getAttribute('aria-expanded'));
            assert.equal(button.renderRoot.querySelector('.rw-button-text')?.textContent?.trim(), 'Continue');
            assert.isNotNull(button.querySelector('.consumer-icon'));
            assert.equal(getComputedStyle(native).fontWeight, '700');
            assert.equal(getComputedStyle(native).borderColor, 'rgb(12, 34, 56)');
            native.click();
            assert.equal(calls, 1);
        });

        test(`forwards optional disclosure semantics to the native button in ${domMode} DOM`, async() => {
            initialize();
            const wrapper = await fixture(html`
                <div>
                    <relewise-button button-text="Filters" .type=${'button'} .expanded=${false}></relewise-button>
                    <section>Options</section>
                </div>
            `);
            const button = wrapper.querySelector('relewise-button')!;
            await button.updateComplete;
            const native = button.renderRoot.querySelector('button')!;
            const panel = wrapper.querySelector('section')!;
            button.controlledElement = panel;
            button.expanded = true;
            await button.updateComplete;
            assert.isTrue('ariaControlsElements' in Element.prototype);
            assert.equal(native.type, 'button');
            assert.equal(native.getAttribute('aria-expanded'), 'true');
            assert.deepEqual(native.ariaControlsElements, [panel]);
            button.controlledElement = null;
            button.expanded = false;
            await button.updateComplete;
            assert.equal(native.getAttribute('aria-expanded'), 'false');
            assert.deepEqual(native.ariaControlsElements, []);
        });

        test(`preserves the plain search bar input, methods, callbacks, and parts in ${domMode} DOM`, async() => {
            initialize();
            let term = '';
            let key = '';
            const searchBar = await fixture<SearchBar>(html`
                <relewise-search-bar .term=${'shoe'} placeholder="Find products"
                    .setSearchTerm=${(value: string) => term = value}
                    .handleKeyEvent=${(event: KeyboardEvent) => key = event.key}>
                </relewise-search-bar>
            `);
            const input = searchBar.renderRoot.querySelector<HTMLInputElement>('#search-input')!;
            assert.equal(input.value, 'shoe');
            assert.equal(input.getAttribute('aria-label'), 'Find products');
            assert.isNull(input.getAttribute('role'));
            assert.isNull(input.getAttribute('aria-expanded'));
            assert.isNotNull(searchBar.renderRoot.querySelector('[part="input"]'));
            assert.equal(searchBar.renderRoot.querySelector('relewise-x-icon')?.getAttribute('exportparts'), 'icon');
            searchBar.focusSearchInput();
            assert.equal(searchBar.shadowRoot?.activeElement ?? document.activeElement, input);
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
            assert.equal(key, 'Enter');
            searchBar.blurSearchInput();
            assert.notEqual(searchBar.shadowRoot?.activeElement ?? document.activeElement, input);
            const clear = searchBar.renderRoot.querySelector<HTMLButtonElement>('button.rw-icon')!;
            assert.equal(clear.getAttribute('aria-label'), 'Clear search');
            clear.click();
            assert.equal(term, '');
            assert.equal(searchBar.shadowRoot?.activeElement ?? document.activeElement, input);
        });

        test(`connects the search input to an ancestor-scope popup without replacing the search bar in ${domMode} DOM`, async() => {
            initialize();
            const wrapper = await fixture(html`
                <div>
                    <relewise-search-bar suggestions-enabled></relewise-search-bar>
                    <section role="dialog" aria-label="Suggestions">Suggestions</section>
                </div>
            `);
            const searchBar = wrapper.querySelector('relewise-search-bar')!;
            await searchBar.updateComplete;
            const input = searchBar.renderRoot.querySelector('input')!;
            assert.equal(input.getAttribute('aria-expanded'), 'false');
            const popup = wrapper.querySelector('section')!;
            searchBar.controlledElement = popup;
            await searchBar.updateComplete;
            assert.isTrue('ariaControlsElements' in Element.prototype);
            assert.equal(input.getAttribute('role'), 'combobox');
            assert.equal(input.getAttribute('aria-haspopup'), 'dialog');
            assert.equal(input.getAttribute('aria-expanded'), 'true');
            assert.deepEqual(input.ariaControlsElements, [popup]);
            searchBar.controlledElement = null;
            await searchBar.updateComplete;
            assert.equal(input.getAttribute('aria-expanded'), 'false');
            assert.deepEqual(input.ariaControlsElements, []);
        });

        test(`retains overlay styling hooks on the existing search bar in ${domMode} DOM`, async() => {
            initialize();
            const wrapper = await fixture(html`
                <div>
                    <style>
                        relewise-product-search-overlay::part(searchbar-input) { border-color: rgb(12, 34, 56); }
                        relewise-product-search-overlay relewise-search-bar .rw-search-bar { border-color: rgb(12, 34, 56); }
                    </style>
                    <relewise-product-search-overlay displayed-at-location="Test"></relewise-product-search-overlay>
                </div>
            `);
            const overlay = wrapper.querySelector('relewise-product-search-overlay')! as ProductSearchOverlay;
            await overlay.updateComplete;
            const searchBar = overlay.renderRoot.querySelector('relewise-search-bar')!;
            await searchBar.updateComplete;
            assert.equal(searchBar.getAttribute('part'), 'searchbar');
            assert.equal(searchBar.getAttribute('exportparts'), 'input: searchbar-input, icon: searchbar-icon');
            assert.equal(getComputedStyle(searchBar.renderRoot.querySelector('.rw-search-bar')!).borderColor, 'rgb(12, 34, 56)');
            searchBar.focusSearchInput();
            assert.equal(searchBar.shadowRoot?.activeElement ?? document.activeElement, searchBar.renderRoot.querySelector('#search-input'));
        });
    });
});
