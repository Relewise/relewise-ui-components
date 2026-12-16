import { RelewiseLitElement } from '../relewise-lit-element';
import { ProductCategoryResult, ProductCategorySearchResponse, ProductResult, ProductSearchResponse, RedirectResult, SearchCollectionBuilder, SearchTermPredictionBuilder, SearchTermPredictionResponse, SearchTermPredictionResult, User } from '@relewise/client';
import { css, html, nothing } from 'lit';
import { property, state } from 'lit/decorators.js';
import { resolveContextValues } from '../helpers/contextValues';
import { getRelewiseContextSettings, getRelewiseUIOptions, getRelewiseUISearchOptions } from '../helpers/relewiseUIOptions';
import { getSearcher } from './searcher';
import { createProductSearchBuilder, createProductCategorySearchBuilder } from '../builders';
import { canParseRedirectDestination } from '../helpers/searchRedirect';
import { theme } from '../theme';

export type SearchResult = {
    title?: string;
    product?: ProductResult;
    searchTermPrediction?: SearchTermPredictionResult;
    productCategory?: ProductCategoryResult;
    redirect?: RedirectResult;
    showAllResults?: boolean;
}

let productSearchOverlayInstanceId = 0;

export class ProductSearchOverlay extends RelewiseLitElement {

    @property({ attribute: 'displayed-at-location' })
    displayedAtLocation?: string = undefined;

    @property({ type: Number, attribute: 'number-of-products' })
    numberOfProducts: number = 5;

    @property({ type: Number, attribute: 'number-of-search-term-predictions' })
    numberOfSearchTermPredictions: number = 3;

    @property({ type: Number, attribute: 'number-of-search-product-categories' })
    numberOfProductCategories: number = 3;

    @property({ attribute: 'search-page-url' })
    searchPageUrl?: string = undefined;

    @property({ type: Boolean, attribute: 'navigate-on-suggestion' })
    navigateOnSuggestion = false;

    @property({ type: Boolean, reflect: true })
    autofocus = false;

    @state()
    results: SearchResult[] | null = null;

    @state()
    redirects?: RedirectResult[] | null = null;

    @state()
    term: string = '';

    @state()
    selectedIndex = -1;

    @state()
    searchBarInFocus: boolean = false;

    @state()
    resultBoxIsHovered: boolean = false;

    @state()
    overlayIsClosed: boolean = false;

    @state()
    hasCompletedSearchRequest: boolean = false;

    @state()
    productSearchResultHits: number = 0;

    @state()
    user: User | null = null;

    private readonly popupId = `relewise-product-search-overlay-${productSearchOverlayInstanceId++}`;
    @state() private statusMessage = '';

    private debounceTimeoutHandlerId: ReturnType<typeof setTimeout> | null = null;
    private blurTimeoutHandlerId: ReturnType<typeof setTimeout> | null = null;
    private abortController = new AbortController();
    private readonly handleOverlayKeyDown = (event: KeyboardEvent): void => {
        if (event.defaultPrevented || event.key !== 'Escape') {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        this.closeOverlay();
    };

    private readonly handleDocumentPointerDown = (event: Event) => {
        if (event.composedPath().includes(this)) {
            return;
        }

        if (this.blurTimeoutHandlerId) {
            clearTimeout(this.blurTimeoutHandlerId);
            this.blurTimeoutHandlerId = null;
        }
        this.searchBarInFocus = false;
        this.resultBoxIsHovered = false;
    };

    async connectedCallback() {
        if (!this.displayedAtLocation) {
            console.error('No displayedAtLocation defined!');
        }
        super.connectedCallback();
        this.addEventListener('keydown', this.handleOverlayKeyDown);
        document.addEventListener('pointerdown', this.handleDocumentPointerDown, true);
        document.addEventListener('touchstart', this.handleDocumentPointerDown, true);
    }

    disconnectedCallback() {
        this.removeEventListener('keydown', this.handleOverlayKeyDown);
        document.removeEventListener('pointerdown', this.handleDocumentPointerDown, true);
        document.removeEventListener('touchstart', this.handleDocumentPointerDown, true);
        if (this.debounceTimeoutHandlerId) {
            clearTimeout(this.debounceTimeoutHandlerId);
        }
        this.abortController.abort();
        if (this.blurTimeoutHandlerId) {
            clearTimeout(this.blurTimeoutHandlerId);
        }
        super.disconnectedCallback();
    }

    protected updated(): void {
        const searchBar = this.renderRoot.querySelector('relewise-search-bar')!;
        searchBar.controlledElement = this.renderRoot.querySelector('relewise-product-search-overlay-results');
    }

    setSearchTerm(term: string, fromSuggestion = false) {
        this.abortController.abort();
        this.statusMessage = '';
        this.redirects = null;
        this.term = term;
        this.selectedIndex = -1;

        if (this.debounceTimeoutHandlerId) {
            clearTimeout(this.debounceTimeoutHandlerId);
            this.debounceTimeoutHandlerId = null;
        }

        const minimumQueryLength = getRelewiseUISearchOptions()?.minimumQueryLength ?? 1;
        if (!fromSuggestion && term.length < minimumQueryLength) {
            this.results = null;
            this.productSearchResultHits = 0;
            this.hasCompletedSearchRequest = false;
            this.overlayIsClosed = false;
            return;
        }

        this.overlayIsClosed = false;

        this.debounceTimeoutHandlerId = setTimeout(() => {
            this.debounceTimeoutHandlerId = null;
            this.search(term);
        }, getRelewiseUISearchOptions()?.debounceTimeInMs);
    }

    handleKeyDown(event: KeyboardEvent): void {
        if (event.key === 'Escape') {
            this.handleOverlayKeyDown(event);
            return;
        }

        if (event.key === 'Tab') {
            this.resultBoxIsHovered = false;
            return;
        }

        if (event.key === 'Enter') {
            event.preventDefault();
            if (this.debounceTimeoutHandlerId) {
                clearTimeout(this.debounceTimeoutHandlerId);
                this.debounceTimeoutHandlerId = null;
            }
            this.handleActionOnResult();
            return;
        }

        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
            return;
        }
        const direction = event.key === 'ArrowDown' ? 1 : -1;
        const index = direction === 1 ? 0 : (this.results?.length ?? 0) - 1;
        if (!this.results?.length) {
            return;
        }
        event.preventDefault();
        this.overlayIsClosed = false;
        this.searchBarInFocus = true;
        void this.updateComplete.then(() => this.renderRoot.querySelector('relewise-product-search-overlay-results')?.focusResult(index, direction));
    }

    closeOverlay() {
        this.renderRoot.querySelector('relewise-search-bar')?.focusSearchInput();
        this.searchBarInFocus = false;
        this.resultBoxIsHovered = false;
        this.overlayIsClosed = true;
        this.selectedIndex = -1;
    }

    setSearchBarInFocus(inFocus: boolean) {
        if (inFocus) {
            if (this.blurTimeoutHandlerId) {
                clearTimeout(this.blurTimeoutHandlerId);
                this.blurTimeoutHandlerId = null;
            }
            this.overlayIsClosed = false;
            this.searchBarInFocus = true;
            return;
        }

        this.blurTimeoutHandlerId = setTimeout(() => {
            this.blurTimeoutHandlerId = null;
            if (!this.resultBoxIsHovered && !this.matches(':focus-within')) {
                this.searchBarInFocus = false;
            }
        });
    }

    closeSearchKeyboard() {
        this.resultBoxIsHovered = true;
        this.renderRoot.querySelector('relewise-search-bar')?.blurSearchInput();
    }

    redirectToSearchPage(termOverride?: string): boolean {
        if (!this.searchPageUrl) {
            if (termOverride) {
                console.warn('[Relewise] navigate-on-suggestion requires search-page-url. Falling back to autofill.');
            }
            return false;
        }
        const url = new URL(this.searchPageUrl, window.location.href);
        url.searchParams.set('rw-term', termOverride ?? this.term);
        window.location.href = url.toString();
        return true;
    }

    handleActionOnResult(result?: SearchResult) {
        if (result?.showAllResults === true) {
            if (!this.searchPageUrl) return;
            this.redirectToSearchPage();
        } else if (result?.searchTermPrediction) {
            const term = result.searchTermPrediction.term ?? '';
            if (this.navigateOnSuggestion) {
                const navigated = this.redirectToSearchPage(term);
                if (!navigated) {
                    this.setSearchTerm(term, true);
                }
            } else {
                this.setSearchTerm(term, true);
            }
        } else if (result?.productCategory || result?.product) {
            const results = this.renderRoot.querySelector('relewise-product-search-overlay-results');
            const row = results?.renderRoot.querySelectorAll('.rw-selected-result')[this.selectedIndex];
            const tile = row?.querySelector<RelewiseLitElement>('relewise-product-search-overlay-product, relewise-product-search-overlay-product-category');
            const link = row?.querySelector<HTMLAnchorElement>('a') ?? tile?.renderRoot.querySelector<HTMLAnchorElement>('a');
            const destination = link?.getAttribute('href');
            if (destination) {
                window.location.href = destination;
            }
        } else if (result?.redirect) {
            // We have previously validated the destination as a valid URL.
            window.location.href = result?.redirect.destination ?? '';
        } else if (!result) {
            void this.submitSearch();
        }
    }

    private async submitSearch() {
        let destination = this.matchingRedirectDestination;
        if (!destination && !this.searchPageUrl && this.term) {
            this.overlayIsClosed = false;
            const search = this.search(this.term);
            const { signal } = this.abortController;
            await search;
            if (signal.aborted) {
                return;
            }
            destination = this.matchingRedirectDestination;
        }

        if (destination) {
            window.location.href = destination;
        } else if (this.searchPageUrl) {
            this.redirectToSearchPage();
        }
    }

    private get matchingRedirectDestination() {
        return this.redirects?.find(redirect => canParseRedirectDestination(redirect.destination))?.destination;
    }

    async search(searchTerm: string) {
        this.statusMessage = '';
        this.abortController.abort();
        const abortController = new AbortController();
        this.abortController = abortController;

        try {
            const relewiseUIOptions = getRelewiseUIOptions();
            const searchOptions = getRelewiseUISearchOptions();
            const contextValues = await resolveContextValues(
                relewiseUIOptions.getContextValues,
                searchOptions?.getContextValues,
            );
            const settings = await getRelewiseContextSettings(this.displayedAtLocation ? this.displayedAtLocation : 'Relewise Product Search Overlay');
            if (abortController.signal.aborted || abortController !== this.abortController) {
                return;
            }

            const searcher = getSearcher(relewiseUIOptions);
            this.user = settings.user;

            const requestBuilder = new SearchCollectionBuilder()
                .addRequest((await createProductSearchBuilder(searchTerm, settings))
                    .pagination(p => p.setPageSize(this.numberOfProducts))
                    .build());

            if (this.numberOfSearchTermPredictions > 0) {
                requestBuilder.addRequest(new SearchTermPredictionBuilder(settings)
                    .contextValues(contextValues)
                    .setTerm(searchTerm)
                    .take(this.numberOfSearchTermPredictions)
                    .addEntityType('Product')
                    .build());
            }

            if (this.numberOfProductCategories > 0) {
                requestBuilder.addRequest((await createProductCategorySearchBuilder(searchTerm, settings))
                    .pagination(p => p.setPageSize(this.numberOfProductCategories))
                    .build());
            }

            const response = await searcher.batch(requestBuilder.build(), { abortSignal: abortController.signal });
            if (abortController.signal.aborted || abortController !== this.abortController) {
                return;
            }

            const responses = response?.responses;
            if (!responses?.[0]) {
                return;
            }

            const productSearchResult = responses[0] as ProductSearchResponse;
            this.productSearchResultHits = productSearchResult.hits;
            const products: SearchResult[] = productSearchResult.results?.map(product => {
                return { product };
            }) ?? [];
            this.redirects = productSearchResult.redirects;
            const redirects: SearchResult[] = productSearchResult.redirects?.filter(x => x.data?.Title && canParseRedirectDestination(x.destination)).map(x => ({ redirect: x })) ?? [];

            let searchTermPredictions: SearchResult[] = [];
            const searchTermPredictionResponse = findResponseOfType<SearchTermPredictionResponse>(responses, 'SearchTermPredictionResponse');
            if (searchTermPredictionResponse) {
                searchTermPredictions = searchTermPredictionResponse.predictions?.map(searchTermPrediction => {
                    return { searchTermPrediction };
                }) ?? [];
            }

            const localization = getRelewiseUISearchOptions()?.localization;
            let productCategories: SearchResult[] = [];
            const productCategoriesResponse = findResponseOfType<ProductCategorySearchResponse>(responses, 'ProductCategorySearchResponse');
            if (productCategoriesResponse) {
                productCategories = productCategoriesResponse.results?.map(productCategory => {
                    return { productCategory };
                }) ?? [];
                if (productCategories.length > 0)
                    productCategories = [{ title: localization?.searchBar?.overlay?.title?.productCategories ?? 'Categories' }, ...productCategories];
            }

            if (products.length > 0 && this.numberOfProductCategories > 0)
                products.unshift({ title: localization?.searchBar?.overlay?.title?.products ?? 'Products' });

            this.selectedIndex = -1;
            this.results = redirects.concat(searchTermPredictions).concat(products).concat(productCategories);

            if (this.searchPageUrl && productSearchResult.hits > 0)
                this.results.push({ showAllResults: true });

            const totalHits = productSearchResult.hits + (productCategoriesResponse?.hits ?? 0);
            this.statusMessage = this.results.length === 0
                ? localization?.searchResults?.noResults ?? 'No products found'
                : `${totalHits} ${totalHits === 1 ? localization?.searchResults?.result ?? 'Result' : localization?.searchResults?.results ?? 'Results'}`;

        } catch (error) {
            if (!abortController.signal.aborted && abortController === this.abortController) {
                console.error('Relewise Web Components: Product search overlay failed.', error);
            }
        } finally {
            if (!abortController.signal.aborted && abortController === this.abortController) {
                this.hasCompletedSearchRequest = true;
            }
        }
    }

    render() {
        const localization = getRelewiseUISearchOptions()?.localization;
        const shouldShowOverlay = !this.overlayIsClosed &&
            this.hasCompletedSearchRequest &&
            this.term &&
            (this.searchBarInFocus || this.resultBoxIsHovered);

        return html`
            <div class="rw-sr-only" role="status" aria-atomic="true">${shouldShowOverlay ? this.statusMessage : nothing}</div>
            <relewise-search-bar
                part="searchbar"
                exportparts="input: searchbar-input, icon: searchbar-icon"
                .term=${this.term}
                .setSearchTerm=${(term: string) => this.setSearchTerm(term)}
                .setSearchBarInFocus=${(inFocus: boolean) => this.setSearchBarInFocus(inFocus)}
                .placeholder=${localization?.searchBar?.placeholder ?? 'Search'}
                .handleKeyEvent=${(event: KeyboardEvent) => this.handleKeyDown(event)}
                .autofocus=${this.autofocus}
                suggestions-enabled>
            </relewise-search-bar>
            ${shouldShowOverlay ?
                html`<relewise-product-search-overlay-results
                    id=${this.popupId}
                    role="dialog"
                    aria-label=${localization?.searchSuggestions?.label ?? 'Search suggestions'}
                    @focusin=${() => { this.searchBarInFocus = true; }}
                    @focusout=${() => this.setSearchBarInFocus(false)}
                    @relewise-product-search-overlay-result-focused=${(event: CustomEvent<{ index: number }>) => {
                        this.selectedIndex = event.detail.index;
                    }}
                    @keydown=${(event: KeyboardEvent) => {
                        if (event.key === 'Tab') {
                            this.resultBoxIsHovered = false;
                        }
                    }}
                    part="overlay"
                    exportparts="overlay: overlay-container, title: overlay-title"
                    .selectedIndex=${this.selectedIndex}
                    .results=${this.results} 
                    .setSearchTerm=${(term: string) => { this.setSearchTerm(term, true); this.renderRoot.querySelector('relewise-search-bar')?.focusSearchInput(); }}
                    .redirectToSearchPage=${(term?: string) => this.redirectToSearchPage(term)}
                    .noResultsMessage=${localization?.searchResults?.noResults ?? 'No products found'}
                    .setResultOverlayHovered=${(hovered: boolean) => this.resultBoxIsHovered = hovered}
                    .closeSearchKeyboard=${() => this.closeSearchKeyboard()}
                    .hits=${this.productSearchResultHits}
                    .user=${this.user}
                    .navigateOnSuggestion=${this.navigateOnSuggestion}>
                    </relewise-product-search-overlay-results> ` : nothing
            }
        `;
    }

    static styles = [
        theme,
        css`
        :host {
            position: relative;
            font-family: var(--font);
        }
    `];
}

// Runtime-safe helpers for identifying response types coming from the server.
// The generated client types sometimes don't include the runtime "$type" (or "@type")
// property, but the server still sends it. These helpers centralize the checks and
// make the search calls easier to read and safer.
function isResponseWithType(response: any, typeName: string): boolean {
    if (!response || typeof response !== 'object') return false;
    const maybeType = response.$type ?? response['@type'] ?? response.type;
    return typeof maybeType === 'string' && maybeType.includes(typeName);
}

function findResponseOfType<T>(responses: any[] | undefined, typeName: string): T | undefined {
    if (!responses) return undefined;
    return responses.find(r => isResponseWithType(r, typeName)) as T | undefined;
}

declare global {
    interface HTMLElementTagNameMap {
        'relewise-product-search-overlay': ProductSearchOverlay;
    }
}
