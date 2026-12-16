# Relewise UI Component [![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE) [![npm version](https://img.shields.io/npm/v/@relewise%2Fweb-components.svg)](https://badge.fury.io/js/@relewise%2Fweb-components) [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/Relewise/relewise-ui-components/pulls)

## Installation 

Install via NPM or your preferred package manager: 

```W
npm install @relewise/web-components
```

## Initialising
In order to use the web component, you need to configure RelewiseUI.
```ts
initializeRelewiseUI(
    {
        contextSettings: {
            getUser: () => {
                return UserFactory.anonymous();
            },
            language: 'da-dk',
            currency: 'DKK',
        },
        getContextValues: async() => ({
            DeviceType: 'Desktop',
            Market: 'DK',
        }),
        datasetId: RELEWISE_DATASET_ID,
        apiKey: RELEWISE_API_KEY,
        clientOptions: {
            serverUrl: RELEWISE_SERVER_URL,
        },
    });
```

Replace the `RELEWISE_DATASET_ID`, `RELEWISE_API_KEY`, `RELEWISE_SERVER_URL` with your dataset, api-key and server-url found at [My.Relewise](https://my.relewise.com/developer-settings). 

After which you have access to various components configured with the configuration provided.

`getContextValues` is resolved before every supported search, recommendation, and Shoppertainment request and may return the values directly or as a Promise. Keys and values are case-sensitive strings used by Relewise merchandising rules and are visible in LiveView. Do not include sensitive information. Feature-level and targeted configurations can provide more specific values. When the same key exists in multiple scopes, precedence is global initialization, then feature configuration, then targeted configuration.

### Configuring render root
Components render in Shadow DOM by default. To opt in to Light DOM rendering for all Relewise web components, set `components.domMode` during initialization.

```ts
initializeRelewiseUI({
    ...
    components: {
        domMode: 'light',
        styling: 'default',
    },
});
```

Use Light DOM when rendered internals, including custom product and content templates, must be available to normal page CSS or global JavaScript DOM queries. Leave the option unset, or set `domMode: 'shadow'`, to keep the default Shadow DOM behavior and component styles.

In Light DOM mode, baseline component styling is enabled by default. Set `styling: 'none'` to skip injecting Relewise Light DOM styles and style the markup entirely from page CSS. The `styling` option only affects Light DOM mode; Shadow DOM components keep their scoped styles.

### Updating Context Settings
To update Context Settings after initialization simply call updateContextSettings.
```ts
updateContextSettings({
    language: 'fr-be',
    currency: 'EUR',
});
```
Components depending on Context Settings will re-render once settings have been updated.

## Configuring Shoppertainment

Register Shoppertainment features with `useShoppertainment`.

### Adaptive Discovery

Configure the Adaptive Discovery feed through the `adaptiveDiscovery` subsection. The minimum page size and Product/Content composition are intentionally explicit. Omitting `configurationKey` uses the Dataset's active default feed configuration.

```ts
initializeRelewiseUI({
    ...
}).useShoppertainment({
    getContextValues: async() => ({
        PageId: 'frontpage',
    }),
    adaptiveDiscovery: {
        minimumPageSize: 20,
        configurationKey: 'homepage',
        maximumItems: 60,
        dwellThresholdMilliseconds: 2_000,
        configure(builder) {
            builder
                .allowProductsCurrentlyInCart()
                .addComposition({
                    options: {
                        type: 'Product',
                        count: { lowerBoundInclusive: 1, upperBoundInclusive: 1 },
                    },
                })
                .addComposition({
                    options: {
                        type: 'Content',
                        count: { lowerBoundInclusive: 1, upperBoundInclusive: 1 },
                    },
                });
        },
    },
}).registerAdaptiveDiscoveryTarget('campaign', {
    minimumPageSize: 30,
    configure(builder) {
        // Configure the complete campaign-specific feed.
    },
});
```

`useShoppertainment({ getContextValues })` applies values to Shoppertainment requests without adding them to search or ordinary recommendation requests. Values added by `adaptiveDiscovery.configure` take precedence for the feed request.

A matching target replaces the default Adaptive Discovery configuration. An unknown target reports an error and falls back to the default when one is configured. Targets can also be used without a default configuration, which is useful when each rendered component registers a complete, instance-specific feed configuration.

Render the feed with `relewise-adaptive-discovery`. It preserves the configured composition order and uses the built-in product and content tiles.
When the shopper scrolls within 400px of the bottom of the rendered feed, the component automatically requests and appends the next items from the initialized feed. Set the optional `maximumItems` to limit the combined number of rendered Products and Content; omit it for a continuous feed.
Clicks on product and content tiles are automatically tracked against the initialized feed.

```html
<relewise-adaptive-discovery
    displayed-at-location="Home page"
    target="campaign">
</relewise-adaptive-discovery>
```

| Attribute | Default | Description |
| --- | --- | --- |
| `displayed-at-location` | `Relewise Adaptive Discovery` | Location included in the initialization request. |
| `target` | none | Optional target containing a complete Adaptive Discovery configuration. |

The component exposes `product-tile` and `content-tile` CSS parts. Its grid uses the same responsive variables as product and content recommendations:

| CSS custom property | Default | Description |
| --- | --- | --- |
| `--relewise-recommendation-grid-columns` | `4` | Number of columns above the mobile breakpoint. |
| `--relewise-recommendation-grid-mobile-columns` | `2` | Number of columns at widths up to 768px. |
| `--relewise-recommendation-grid-gap` | `1em` | Gap between feed tiles. |

#### Named composition templates

Give a composition a `name` and register a matching `compositionTemplates` entry to take over rendering for that composition. Compositions without a matching template continue to use the built-in product and content tiles.

```ts
initializeRelewiseUI({
    ...
}).useShoppertainment({
    adaptiveDiscovery: {
        minimumPageSize: 20,
        configure(builder) {
            builder.addComposition({
                options: {
                    type: 'Product',
                    name: 'featured-products',
                    count: { lowerBoundInclusive: 1, upperBoundInclusive: 4 },
                },
            });
        },
        compositionTemplates: {
            'featured-products': (composition, { html, helpers }) => html`
                <section class="featured-products">
                    ${composition.products?.map(product => html`
                        <a
                            ${helpers.trackProductVisibility(product)}
                            href=${product.data?.Url?.value ?? ''}
                            @click=${() => helpers.trackProductClick(product)}>
                            ${product.displayName}
                        </a>
                    `)}
                </section>
            `,
        },
    },
});
```

The callback receives the complete `FeedCompositionResult`, Lit's `html` function, the standard template helpers, `formatPrice`, the current `user`, click-tracking helpers, and visibility-tracking helpers. Use `trackProductClick`/`trackContentClick` when custom markup represents a clicked feed item. Attach `trackProductVisibility`/`trackContentVisibility` to each custom item element so it participates in dwell tracking.

Adaptive Discovery automatically tracks dwell for built-in tiles. Dwell tracking starts after the shopper first scrolls, includes items that are at least 90% visible, and reports a window when scrolling resumes. Configure the optional `dwellThresholdMilliseconds` to change the minimum window duration; it defaults to 2,000 milliseconds. Disconnecting the component does not emit a dwell event.

## Configuring Relewise Client
You are required to configure the client that you use to call Relewise. Provide the following configuration during initialization.

The main purpose of the client options is to configure which Relewise server to call. These are almost always different between development and production environments.
```ts
initializeRelewiseUI(
    {
        ...
        clientOptions: {
            serverUrl: RELEWISE_SERVER_URL,
        },
    });
```

## Rendering components

Some components can be set with attributes that specify the behavior of the specific component.

To render a specific component you simply use the corresponding html tag.

E.g. the `relewise-purchased-with-product` takes in an attribute `product-id` specifying which product the recommendations should be based on. 
```html
<relewise-purchased-with-product product-id="PRODUCT_ID"></relewise-purchased-with-product>
```
Replace the `PRODUCT_ID` with your own product's id.

### Recommendations
Call the useRecommendations function to start rendering recommendation components.
 ```ts
useRecommendations();
```

This can also be done fluently when initializing relewise UI.
 ```ts
initializeRelewiseUI().useRecommendations();
```

Attributes and properties that affect recommendation requests are initialization-time inputs. Configure them before the component connects. Components automatically request again when the Relewise context is updated.

#### Popular Products
This component renders the most [popular products](https://docs.relewise.com/docs/recommendations/recommendation-types.html#popular-products).

```html
<relewise-popular-products displayed-at-location="LOCATION"></relewise-popular-products>
```
##### Attributes
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).
    
- **number-of-recommendations** (Optional, *Default 4*): 
    
    The amount of products to render.

- **since-minutes-ago** (Optional, *Default 20160 - 14 days*):
    
    The time interval, in minutes, that the popularity calculation should be based on.

- **based-on** (Optional, *Default MostPurchased*):

    possible values: MostPurchased, MostViewed 

    The type of behavioral data that recommendations should be based on.

- **target** (Optional):

    The target for the additional specific configuration added. You can read more [here](#targeted-recommendations).

##### Slots and parts

`--relewise-recommendation-heading-gap` controls spacing after `before-results` content. It defaults to `--relewise-recommendation-grid-gap` (or `1em`), independently of the result grid's tile spacing.

Product, content, category, and popular search terms recommendation components support a `before-results` slot. The slotted content is shown only when recommendations are available. Components without slotted content retain their existing layout. For product, content, and category recommendations, using the slot wraps the results in the `recommendation-grid` CSS part and a type-specific part (`product-recommendation-grid`, `content-recommendation-grid`, or `category-recommendation-grid`) so the nested grid remains customizable.

```html
<relewise-popular-products displayed-at-location="Front page">
    <h2 slot="before-results">Recommended for you</h2>
</relewise-popular-products>
```

```css
relewise-popular-products::part(recommendation-grid) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
}
```

##### CSS recommendation sliders

All product and content recommendation components support an opt-in `slider` boolean attribute (or `.slider = true` property). Without it, existing markup and grid styling are preserved. Category and search-term recommendations are unaffected.

```html
<relewise-popular-products slider slider-controls slider-markers
    number-of-recommendations="12" displayed-at-location="Front page">
    <h2 slot="before-results">Recommended for you</h2>
</relewise-popular-products>

<relewise-personal-content slider number-of-recommendations="8"
    displayed-at-location="Front page"></relewise-personal-content>
```

| Attribute | Behavior when present |
| --- | --- |
| `slider` | A horizontal, scroll-snapping row. Supports touch, trackpad, scrollbar, and native keyboard scrolling when the row is focused. |
| `slider-controls` | Adds native CSS previous/next buttons when `slider` is enabled and the browser supports `::scroll-button()`. The browser manages scrolling and disabled states. |
| `slider-markers` | Adds native CSS navigation dots, one per tile, when `slider` is enabled and the browser supports scroll markers. The browser manages the active dot. |

These are presence attributes: remove them to disable them (`slider="false"` still enables the slider). There are no JavaScript scroll handlers, observers, timers, or slider dependencies. Lit only reads the `slider` option to render a focusable results wrapper. `before-results` content stays outside that wrapper; empty results render nothing. Both Shadow and Light DOM are supported. In Light DOM with `components.styling: 'none'`, consumers must supply their own slider CSS as with other component styles.

The existing `--relewise-recommendation-grid-columns` (default `4`), `--relewise-recommendation-grid-mobile-columns` (default `2` at widths up to `768px`), and `--relewise-recommendation-grid-gap` variables determine the visible tile count and spacing. Use positive column counts of at least one. Sliders expose `recommendation-grid` and `product-recommendation-grid` / `content-recommendation-grid` parts, including when no heading is supplied; existing tile parts remain available.

```css
relewise-popular-products[slider] {
    --relewise-recommendation-grid-columns: 3;
    --relewise-recommendation-grid-mobile-columns: 1;
    --relewise-recommendation-slider-control-color: #212427;
    --relewise-recommendation-slider-control-background: white;
    --relewise-recommendation-slider-control-hover-background: #e5e7eb;
    --relewise-recommendation-slider-previous-label: 'Previous recommendations';
    --relewise-recommendation-slider-next-label: 'Next recommendations';
}
```

The label variables provide accessible button names and accept quoted CSS strings for localization. Smooth scrolling respects `prefers-reduced-motion`. Scrolling also follows right-to-left direction. This is a finite list: there is no autoplay or infinite looping.

CSS buttons and markers are progressive enhancements with [limited browser availability](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Overflow/Carousels). The browser scrollbar is hidden when at least one enabled navigation option (`slider-controls` or `slider-markers`) is supported. Otherwise it remains visible as a fallback. CSS anchor positioning centers the previous/next chevrons over the left/right edges of the tile row; dots remain below. Browsers supporting CSS buttons without anchor positioning place the buttons below the row. Test native controls and assistive-technology behavior in your supported browsers before relying on them as the sole navigation.

#### Popular Product Categories
This component renders the most popular product categories.

```html
<relewise-popular-product-categories displayed-at-location="LOCATION"></relewise-popular-product-categories>
```
##### Attributes
- **displayed-at-location**:

    Where the recommendations are being shown.

- **number-of-recommendations** (Optional, *Default 4*):

    The number of product category recommendations to render.

- **since-minutes-ago** (Optional, *Default 20,160 (14 days)*):

    The time interval, in minutes, that the popularity calculation should be based on.

- **target** (Optional):

    Selects an additional targeted configuration. You can read more [here](#targeted-recommendations).

Product category recommendations use `selectedPropertiesSettings.productCategory`, `filters.productCategory`, and `relevanceModifiers.productCategory`. The default selected data keys are `ImageUrl` and `Url`.

#### Search-Term-Based Products
This component renders product recommendations based on a search term.

```html
<relewise-search-term-based-products term="SEARCH_TERM" displayed-at-location="LOCATION"></relewise-search-term-based-products>
```
##### Attributes
- **displayed-at-location**:

    Where the recommendations are being shown.

- **term**:

    The search term that the recommendations should be based on.

- **number-of-recommendations** (Optional, *Default 4*):

    The number of product recommendations to render.

- **target** (Optional):

    Selects an additional targeted configuration. You can read more [here](#targeted-recommendations).

#### Products viewed after viewing Product
This component renders [products typically viewed after viewing a given product](https://docs.relewise.com/docs/recommendations/recommendation-types.html#products-viewed-after-viewing-product).

```html
<relewise-products-viewed-after-viewing-product product-id="PRODUCT_ID" displayed-at-location="LOCATION"></relewise-products-viewed-after-viewing-product>
```
##### Attributes
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information, see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).

- **product-id**:
    
    The id of the product the recommendations should be based on.

- **variant-id** (Optional):
    
    The id of the product variant the recommendations should be based on.

- **number-of-recommendations** (Optional, *Default 4*): 

    The number of product recommendations to render.

- **target** (Optional):

    The target for the additional specific configuration added. You can read more [here](#targeted-recommendations).

#### Products viewed after viewing Content
This component renders [products typically viewed after viewing a given piece of content](https://docs.relewise.com/docs/recommendations/recommendation-types.html#products-viewed-after-viewing-content).

```html
<relewise-products-viewed-after-viewing-content content-id="CONTENT_ID" displayed-at-location="LOCATION"></relewise-products-viewed-after-viewing-content>
```
##### Attributes
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information, see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).

- **content-id**:
    
    The id of the content the recommendations should be based on.

- **number-of-recommendations** (Optional, *Default 4*): 

    The number of product recommendations to render.

- **target** (Optional):

    The target for the additional specific configuration added. You can read more [here](#targeted-recommendations).

#### Products purchased with Product
This component renders [products typically purchased with a given product](https://docs.relewise.com/docs/recommendations/recommendation-types.html#purchased-with-product).

```html
<relewise-purchased-with-product product-id="PRODUCT_ID" displayed-at-location="LOCATION"></relewise-purchased-with-product>
```
##### Attributes
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).

- **product-id**:
    
    The id of the product the recommendations should be based on.

- **variant-id** (Optional):
    
    The id of the product variant the recommendations should be based on.

- **number-of-recommendations** (Optional, *Default 4*): 

    The number of products recommendations to render.

- **target** (Optional):

    The target for the additional specific configuration added. You can read more [here](#targeted-recommendations).

#### Products Purchased with Multiple Products
This component renders [products purchased with multiple products](https://docs.relewise.com/docs/recommendations/recommendation-types.html#purchased-with-multiple-products).

The recommendation requires child elements specifying which products and, optionally, variants to base the recommendation on.

```html
<relewise-purchased-with-multiple-products displayed-at-location="LOCATION">
    <product-and-variant-id product-id="PRODUCT_ID"></product-and-variant-id>
    <product-and-variant-id product-id="PRODUCT_ID" variant-id="VARIANT_ID"></product-and-variant-id>
</relewise-purchased-with-multiple-products>
```
##### Attributes product-and-variant-id
- **product-id**:
    
    The id of the product the recommendations should be based on.

- **variant-id** (Optional):
    
    The id of the product variant the recommendations should be based on.

##### Attributes relewise-purchased-with-multiple-products
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).

- **number-of-recommendations** (Optional, *Default 4*): 

    The number of products recommendations to render.

- **target** (Optional):

    The target for the additional specific configuration added. You can read more [here](#targeted-recommendations).

#### Personal Products
This component renders [personal products](https://docs.relewise.com/docs/recommendations/recommendation-types.html#personal-product).

```html
<relewise-personal-products displayed-at-location="LOCATION"></relewise-personal-products>
```
##### Attributes
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).
    
- **number-of-recommendations** (Optional, *Default 4*): 
    
    The amount of products to render.

#### Recently Viewed Products
This component renders [recently viewed products](https://docs.relewise.com/docs/recommendations/recommendation-types.html#recently-viewed-products).
The component will only render results for users who can be identified through tracking. This requires that the user has been tracked with at least an email, identifier, authenticated ID or temporary ID.

```html
<relewise-recently-viewed-products displayed-at-location="LOCATION"></relewise-recently-viewed-products>
```
##### Attributes
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).
    
- **number-of-recommendations** (Optional, *Default 4*): 
    
    The amount of products to render.

#### Product Recommendation Batcher
This component batches multiple product recommendations into a single request against Relewise.
This increases performance, and ensures that there are no duplicate products in the recommendation sliders

```html
<relewise-product-recommendation-batcher>
    <h1>Purchased with</h1>
    <relewise-purchased-with-product product-id="PRODUCT_ID" displayed-at-location="LOCATION"></relewise-purchased-with-product>

    <h1>Viewed after viewing</h1>
    <relewise-products-viewed-after-viewing-product product-id="PRODUCT_ID" displayed-at-location="LOCATION"></relewise-products-viewed-after-viewing-product>
</relewise-product-recommendation-batcher>
```

The standalone product, content, category, and popular-search-term recommendation components emit `relewise-ui-components:recommendation-state-changed` when their renderable state changes. The event bubbles across shadow boundaries and contains `{ loading: boolean, hasResults: boolean }`. It is primarily used when composing recommendation components into a larger search experience.

#### Popular Content
This component renders [popular content](https://docs.relewise.com/docs/recommendations/recommendation-types.html#popular-content).

```html
<relewise-popular-content displayed-at-location="LOCATION"></relewise-popular-content>
```
##### Attributes
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).
    
- **number-of-recommendations** (Optional, *Default 4*): 
    
    The number of content recommendations to render.

- **since-minutes-ago** (Optional, *Default 20160 - 14 days*):
    
    The time interval, in minutes, that the popularity calculation should be based on.

- **target** (Optional):

    The target for the additional specific configuration added. You can read more [here](#targeted-recommendations).

#### Popular Content Categories
This component renders the most popular content categories.

```html
<relewise-popular-content-categories displayed-at-location="LOCATION"></relewise-popular-content-categories>
```
##### Attributes
- **displayed-at-location**:

    Where the recommendations are being shown.

- **number-of-recommendations** (Optional, *Default 4*):

    The number of content category recommendations to render.

- **since-minutes-ago** (Optional, *Default 20,160 (14 days)*):

    The time interval, in minutes, that the popularity calculation should be based on.

- **target** (Optional):

    Selects an additional targeted configuration. You can read more [here](#targeted-recommendations).

Content category recommendations use `selectedPropertiesSettings.contentCategory`, `filters.contentCategory`, and `relevanceModifiers.contentCategory`. The default selected data keys are `ImageUrl` and `Url`.

```ts
initializeRelewiseUI({
    ...
    selectedPropertiesSettings: {
        productCategory: { displayName: true, dataKeys: ['Url', 'ImageUrl'] },
        contentCategory: { displayName: true, dataKeys: ['Url', 'ImageUrl'] },
    },
    filters: {
        productCategory: builder => { /* Add product category filters */ },
        contentCategory: builder => { /* Add content category filters */ },
    },
    relevanceModifiers: {
        productCategory: builder => { /* Add product category relevance modifiers */ },
        contentCategory: builder => { /* Add content category relevance modifiers */ },
    },
}).useRecommendations();
```

#### Popular Search Terms
This component renders popular search terms as buttons. Selecting a term dispatches a bubbling and composed `relewise-ui-components:popular-search-term-selected` event with `{ term }` in `event.detail`.

```html
<relewise-popular-search-terms displayed-at-location="LOCATION"></relewise-popular-search-terms>
```

To show content before a nonempty list of terms, use the `before-results` slot:

```html
<relewise-popular-search-terms displayed-at-location="LOCATION">
    <h2 slot="before-results">Popular searches</h2>
</relewise-popular-search-terms>
```

##### Attributes and properties
- **displayed-at-location**:

    Where the recommendations are being shown.

- **number-of-recommendations** (Optional, *Default 4*):

    The number of search terms to render.

- **term** (Optional):

    A search term used to make the recommendations contextual.

- **target** (Optional):

    Selects an additional targeted configuration. You can read more [here](#targeted-recommendations).

The entity types used when recommending search terms can be configured when recommendation components are registered. Allowed values are `Product`, `Variant`, `ProductCategory`, `Brand`, `Content`, and `ContentCategory`.

```ts
initializeRelewiseUI({
    // Other options...
}).useRecommendations({
    getContextValues: async() => ({
        PageId: 'search-page',
    }),
    popularSearchTerms: {
        targetEntityTypes: ['Product', 'ProductCategory', 'Content'],
    },
});
```

`useRecommendations({ getContextValues })` applies values to all recommendation components, including recommendation blocks rendered inside Universal Search. A targeted recommendation configuration takes precedence for matching keys.

##### CSS parts
- `terms`: The list containing all recommended terms.
- `term`: A recommended search-term button.

#### Personal Content
This component renders [personal content](https://docs.relewise.com/docs/recommendations/recommendation-types.html#personal-content).

```html
<relewise-personal-content displayed-at-location="LOCATION"></relewise-personal-content>
```
##### Attributes
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).
    
- **number-of-recommendations** (Optional, *Default 4*): 
    
    The number of content recommendations to render.

- **target** (Optional):

    The target for the additional specific configuration added. You can read more [here](#targeted-recommendations).

#### Content Viewed After Viewing Content
This component renders [content typically viewed after viewing a given content page](https://docs.relewise.com/docs/recommendations/recommendation-types.html#content-viewed-after-viewing-content).

```html
<relewise-content-viewed-after-viewing-content content-id="CONTENT_ID" displayed-at-location="LOCATION"></relewise-content-viewed-after-viewing-content>
```
##### Attributes
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).

- **content-id**:
    
    The id of the content item the recommendations should be based on.

- **number-of-recommendations** (Optional, *Default 4*): 

    The number of content recommendations to render.

- **target** (Optional):

    The target for the additional specific configuration added. You can read more [here](#targeted-recommendations).

#### Content Viewed After Viewing Multiple Content
This component renders [content typically viewed after viewing multiple content pages](https://docs.relewise.com/docs/recommendations/recommendation-types.html#content-viewed-after-viewing-multiple-content).

```html
<relewise-content-viewed-after-viewing-multiple-content displayed-at-location="LOCATION">
    <content-id content-id="CONTENT_ID"></content-id>
    <content-id content-id="ANOTHER_CONTENT_ID"></content-id>
</relewise-content-viewed-after-viewing-multiple-content>
```
##### Attributes
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).

- **number-of-recommendations** (Optional, *Default 4*): 

    The number of content recommendations to render.

- **target** (Optional):

    The target for the additional specific configuration added. You can read more [here](#targeted-recommendations).

##### Child elements
- `<content-id content-id="CONTENT_ID">`:

    Provide one child per content item that the recommendation should be based on. The `content-id` attribute holds the id of the content.

#### Content Viewed After Viewing Product
This component renders [content typically viewed after viewing a given product](https://docs.relewise.com/docs/recommendations/recommendation-types.html#content-viewed-after-viewing-product).

```html
<relewise-content-viewed-after-viewing-product product-id="PRODUCT_ID" displayed-at-location="LOCATION"></relewise-content-viewed-after-viewing-product>
```
##### Attributes
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).

- **product-id**:
    
    The id of the product the recommendations should be based on.

- **variant-id** (Optional):
    
    The id of the product variant the recommendations should be based on.

- **number-of-recommendations** (Optional, *Default 4*): 

    The number of content recommendations to render.

- **target** (Optional):

    The target for the additional specific configuration added. You can read more [here](#targeted-recommendations).

#### Content Viewed After Viewing Multiple Products
This component renders [content typically viewed after viewing multiple products](https://docs.relewise.com/docs/recommendations/recommendation-types.html#content-viewed-after-viewing-multiple-products).

```html
<relewise-content-viewed-after-viewing-multiple-products displayed-at-location="LOCATION">
    <product-and-variant-id product-id="PRODUCT_ID"></product-and-variant-id>
    <product-and-variant-id product-id="SECOND_PRODUCT_ID" variant-id="VARIANT_ID"></product-and-variant-id>
</relewise-content-viewed-after-viewing-multiple-products>
```
##### Attributes
- **displayed-at-location** : 
    
    Where the recommendations are being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_4-recommendation-requests).

- **number-of-recommendations** (Optional, *Default 4*): 

    The number of content recommendations to render.

- **target** (Optional):

    The target for the additional specific configuration added. You can read more [here](#targeted-recommendations).

##### Child elements
- `<product-and-variant-id product-id="PRODUCT_ID" variant-id="VARIANT_ID">`:

    Provide one child per product the recommendation should be based on. The `product-id` attribute is required, while `variant-id` is optional.

#### Targeted Recommendations
You can target specific recommendations to ensure certain filters and/or relevance modifiers are only applied to the target. This can be done by calling `registerRecommendationTarget` either during initialization or afterwards by calling the function independently.


```ts
initializeRelewiseUI(
    {
        ...
        targets: {
            recommendationTargets(builder) {
                builder.add({target: 'target', configuration: {
                    filters(filterBuilder) {
                        filterBuilder.addProductCategoryIdFilter('ImmediateParent', ['4774']);
                    },
                    relevanceModifiers(builder) {
                        builder.addBrandIdRelevanceModifier('brand1', 1000);
                    },
                    getContextValues: async() => ({
                        DeviceType: 'Mobile',
                    }),
                }});
            },
        },
    },
);
```

```ts
registerRecommendationTarget('target', {
    filters(builder) {
        builder.addProductCategoryIdFilter('ImmediateParent', ['4774']);
    },
    relevanceModifiers(builder) {
        builder.addBrandIdRelevanceModifier('brand1', 1000);
    },
    getContextValues: async() => ({
        DeviceType: 'Mobile',
    }),
});
```

To specify which recommendation component the configuration should be applied to, simply add the target attribute to the component.

```html
<relewise-popular-products target="target"></relewise-popular-products>
```

***Note: The target must match the target specified when calling `registerRecommendationTarget`!***

### Search
Call the useSearch function to start rendering search components.
```ts
useSearch();
```

#### Request timing

Search requests are debounced by 300 milliseconds and begin from the first character by default. Configure either behavior through `useSearch`:

```ts
useSearch({
    getContextValues: async() => ({
        SearchExperience: 'FullPage',
    }),
    debounceTimeInMs: 500,
    minimumQueryLength: 3,
});
```

`useSearch({ getContextValues })` applies values to product, product-category, and content searches, as well as search-term suggestions. It does not apply them to recommendation blocks inside Universal Search. A targeted search configuration takes precedence for matching keys.

`minimumQueryLength` applies only to automatic searches while typing in the product search overlay or on the full search page. With a minimum of 3, typing `co` leaves the current page results and URL unchanged. Pressing Enter or opening `?rw-term=co` searches for `co` immediately. Filtering, sorting, and pagination continue to work for that term. Clearing the full-page input still loads products without a search term.

On Enter, the overlay follows a matching redirect or opens the configured `search-page-url`. Without either, it searches in the overlay. Selecting a suggestion also bypasses the minimum length.

To specify which filters should be used when searching, call the useSearch function with a configuration.

*Note: These filters will be applied on top of the filters defined when initializing Relewise UI.*
```ts
useSearch({
    filters: {
        productSearch: (builder) => {
            builder
                .addProductCategoryIdFilter('ImmediateParent', ['category'])
                .addBrandIdFilter(['brand1', 'brand2'])
                .addProductAssortmentFilter(1);
        },
    }
});
```

### Adding filters after initialization

If you need to extend the configured filters after calling `initializeRelewiseUI`, use `addFilters` to register new filter callbacks without overwriting the existing ones.

```ts
import { addFilters } from '@relewise/web-components';

addFilters({
    product(builder) {
        builder.addProductCategoryIdFilter('ImmediateParent', ['4774']);
    },
});
```

The provided callbacks are composed with the filters defined during initialization as well as any previous `addFilters` calls, ensuring all filters run for subsequent requests.

#### Sorting
To configure which sorting options should be available in product search, call `useSearch` with a sorting builder.

By default, the builder starts with the built-in sorting options already configured. Call `clear()` if you want to replace them completely.

```ts
useSearch({
    sorting: sorting => sorting
        .clear()
        .addRelevance()
        .addBrandAscending()
        .addPopularityDescending()
        .addProductData({
            label: 'Rating',
            key: 'Rating',
            selectionStrategy: 'Product',
            order: 'Descending',
            mode: 'Numerical',
        }),
});
```

You can also extend the default sorting menu without clearing it first.

```ts
useSearch({
    sorting: sorting => sorting.addProductData({
        label: 'Stock',
        key: 'Stock',
        selectionStrategy: 'Product',
        order: 'Ascending',
        mode: 'Numerical',
    }),
});
```

#### Localization
To overwrite words and sentences used by the search components, call the `useSearch` function with the desired localization configuration.

```ts
useSearch({
    localization: {
        searchSuggestions: {
            label: 'Search suggestions',
        },
        facets: {
            save: 'Save',
            showLess: 'Show Less',
            showMore: 'Show More',
            filter: 'Filter',
            yes: 'Yes',
            no: 'No',
        },
        loadMoreButton: {
            loadMore: 'Hent flere!',
            loadPrevious: 'Hent tidligere!',
            showing: 'Viser',
            outOf: 'ud af',
            products: 'produkter',
        },
        universalSearch: {
            close: 'Close',
            emptyState: 'Start typing to search.',
            noEntitiesConfigured: 'No universal-search entities configured.',
            noResults: 'No results found.',
            noResultsHint: 'Try another search term or check the spelling.',
            tabsLabel: 'Search result tabs',
            products: {
                tab: 'Products',
                resultsFor: 'Search results for',
                resultsTitle: 'Products',
                result: 'Result',
                results: 'Results',
                noResults: 'No products found.',
                noResultsHint: 'Try another search term or check the spelling.',
                error: 'Could not load products.',
            },
            productCategories: {
                tab: 'Categories',
                resultsFor: 'Search results for',
                resultsTitle: 'Categories',
                result: 'Result',
                results: 'Results',
                noResults: 'No product categories found.',
                noResultsHint: 'Try another search term or check the spelling.',
                error: 'Could not load categories.',
            },
            content: {
                tab: 'Content',
                resultsFor: 'Search results for',
                resultsTitle: 'Content',
                result: 'Result',
                results: 'Results',
                noResults: 'No content found.',
                noResultsHint: 'Try another search term or check the spelling.',
                error: 'Could not load content.',
            },
        },
        searchBar: {
            placeholder: 'Search',
            search: 'Search',
        },
        searchResults: {
            noResults: 'No products found',
            showAllResults: 'Show all results',
            result: 'Result',
            results: 'Results',
        },
        sortingButton: {
            sorting: 'sorting',
            sortBy: 'Sort by:',
            alphabeticalAscending: 'a - z',
            alphabeticalDescending: 'z - a',
            brandAscending: 'brand a - z',
            brandDescending: 'brand z - a',
            popularityAscending: 'least popular',
            popularityDescending: 'most popular',
            relevance: 'Relevance',
            salesPriceAscending: 'low - high',
            salesPriceDescending: 'high - low',
        },
    },
});
```

#### Universal Search
This component renders a universal-search modal that can be opened by a custom trigger. Products, product categories, and content can be included through `useSearch({ universalSearch: { entities } })`.

The products tab reuses the existing product search configuration for facets, sorting, filters, relevance modifiers, selected properties, and target overrides. Product categories and content reuse their existing filters, relevance modifiers, selected properties, and generalized facet configuration paths.

When `universalSearch` is provided without `entities`, the products tab is included with its defaults. When `entities` is provided, its keys are the exact result types to include: add an entity key to include its tab and omit the key to exclude it. An empty entity option such as `products: {}` uses that entity's defaults. An explicitly empty `entities: {}` configuration renders no result tabs.

```ts
useSearch({
    facets: {
        product(builder) {
            builder.addFacet(f => f.addBrandFacet(), { heading: 'Brand' });
        },
        productCategory(builder) {
            builder.addFacet(f => f.addProductCategoryDataStringValueFacet('Gender'), { heading: 'Gender' });
        },
        content(builder) {
            builder.addFacet(f => f.addContentDataStringValueFacet('ContentType'), { heading: 'Content type' });
        },
    },
    sorting: sorting => sorting
        .clear()
        .addRelevance()
        .addSalesPriceAscending(),
    universalSearch: {
        entities: {
            products: {},
            productCategories: {
                pageSize: 12,
            },
            content: {},
        },
        suggestions: {
            popularSearchTerms: {
                take: 5,
                targetEntityTypes: ['Product', 'ProductCategory', 'Content'],
            },
            searchTermPredictions: {
                take: 5,
                targetEntityTypes: ['Product'],
            },
        },
        behavior: {
            zeroResultTabs: 'show',
            activateFirstTabWithResults: true,
        },
        recommendations: {
            initial: [
                { type: 'PopularProducts', title: 'Popular products', take: 4 },
                { type: 'PersonalProducts', title: 'Recommended products', take: 4 },
                { type: 'RecentlyViewedProducts', title: 'Recently viewed', take: 4 },
                { type: 'PopularProductCategories', title: 'Popular categories', take: 4 },
            ],
            noResults: {
                whenAllTabsAreHidden: [
                    // Use this when the dataset has enough search-term recommendation data:
                    // { type: 'SearchTermBasedProduct', title: 'You might like', take: 4 },
                    { type: 'PopularProducts', title: 'Popular products', take: 4 },
                ],
                products: [
                    { type: 'PopularProducts', title: 'Popular products', take: 4 },
                ],
                productCategories: [
                    { type: 'PopularProductCategories', title: 'Popular categories', take: 4 },
                ],
                content: [
                    { type: 'PopularContents', title: 'Popular content', take: 4 },
                ],
            },
        },
    },
});
```

```html
<button onclick="document.querySelector('relewise-universal-search').open()">
    Search
</button>

<relewise-universal-search displayed-at-location="LOCATION"></relewise-universal-search>
```

When the component is connected with an existing `rw-term` URL parameter, it restores that term and automatically opens Universal Search. The close button, Escape key, backdrop, and `close()` method clear its term, facet, sorting, and pagination URL state so the next open starts clean.

Universal Search bases its internal responsive layout on the available dialog width. Dialogs below `64rem` (typically `1024px`) use a facet drawer, while dialogs at least `64rem` wide use the desktop columns and facet rail. Product results and product recommendations default to three columns below `64rem`, two columns at up to `48rem`, and one column at up to `28rem`; explicit column variables continue to override these defaults. At up to `48rem`, the search input and close button remain on one line, filter and sorting controls share a row, and search suggestions join the normal document flow. This also makes a consumer-configured narrow dialog behave compactly on a wide viewport.

The default appearance is intentionally neutral. Use the documented CSS custom properties for sizing and columns, and CSS parts for detailed presentation, without changing the component's search behavior.

When multiple entities are configured, they are searched together in one batched request when the search term changes. A single configured entity uses its direct search endpoint. Omitted entities are not rendered and are not requested. Facet, sorting, and load-more changes only search the active tab.

Search suggestions are opt-in. Configure `popularSearchTerms` to show popular terms while the focused input is empty, and configure `searchTermPredictions` to show predictions while it contains text. Both sections default to five terms when `take` is omitted. Their `targetEntityTypes` can be configured independently; when omitted, each defaults to the enabled Universal Search entities. This allows an entity to remain searchable without using it as a prediction source. Predictions that exactly match the current input are omitted.

Search redirects returned by the enabled products search follow the product-search overlay behavior. Redirects with a valid destination and a `Title` data entry appear before search-term predictions as clickable suggestions with an outbound arrow icon, including when term suggestions are not configured. Selecting one navigates directly to its destination. Pressing Enter without selecting a suggestion navigates to the first valid redirect, including an untitled redirect. Redirects are unavailable when the products entity is omitted because the other search response types do not include them.

The suggestions panel supports pointer selection and Arrow Up, Arrow Down, Enter, and Escape. It closes on selection, Enter, Escape, outside interaction, or input blur. Popular terms may be empty when the dataset does not have enough engaged search history; an empty suggestions panel is not rendered.

Universal Search renders its input and suggestions with the shared `relewise-search-combobox`. The existing `relewise-search-bar` and product-search overlay remain unchanged, while other search experiences can adopt the combobox later. A populated combobox renders a keyboard-accessible Clear Search button, restores focus to the input after clearing, and resolves its accessible label from `localization.searchBar.clear` with `Clear search` as the fallback. Both `relewise-search-combobox` and `relewise-universal-search` expose the CSS parts `search-input`, `search-icon`, `clear-search`, `search-suggestions`, `popular-search-terms`, `predictions`, `suggestions-list`, `suggestion`, and `suggestion-icon`.

The combobox owns its input, suggestions popup, focus, outside-interaction dismissal, keyboard, localization, and accessibility behavior. Its `redirects` property accepts `RedirectResult[]` for titled redirect suggestions and emits `relewise-search-combobox-redirect-selected` when one is selected. It loads popular search terms itself and caches a completed response, including an empty response, while it remains connected. Search-term predictions participate in the parent search experience's batch instead of starting a competing request: the parent calls `prepareBatchSearch(settings)`, includes the returned request in its batch, and then calls `applyResponse(response)` or `setError()`. Universal Search handles this integration automatically. A future Product Search integration can use the same contract without changing the existing `relewise-search-bar` or product-search overlay.

The public combobox updates its own `term` and emits these bubbling, composed events:

| Event | Detail | When |
| --- | --- | --- |
| `relewise-search-combobox-term-changed` | `{ term: string }` | The input value changes or a suggestion is selected. |
| `relewise-search-combobox-search-submitted` | `{ term: string }` | Enter is pressed or a suggestion is selected. |
| `relewise-search-combobox-redirect-selected` | `{ destination: string }` | A redirect suggestion is selected. |
| `relewise-search-combobox-escape-requested` | None | Escape is pressed when there is no open suggestions list to dismiss. |

```ts
const predictionSearch = searchCombobox.prepareBatchSearch(settings);

if (predictionSearch) {
    requestBuilder.addRequest(predictionSearch.request);

    try {
        const response = await searcher.batch(requestBuilder.build());
        predictionSearch.applyResponse(response);
    } catch {
        predictionSearch.setError();
    }
}
```

The suggestions popup uses the shared rounded-corner default, clips hover backgrounds to those corners, and has no empty padding above or below the suggestion rows. Its default shadow and hover color match the product-search overlay.

Universal Search can compose the standalone recommendation components into the termless `initial` state, the `whenAllTabsAreHidden` no-result state, and each entity tab's no-result state. Every state accepts an ordered `UniversalSearchRecommendationBlock[]`; omit a state or block to disable it. The composition component is internal to Universal Search and is not registered or exported as a standalone public component.

The top-level `localization.universalSearch.noResults` and `noResultsHint` values customize the no-result state shown when all zero-result tabs are hidden. The corresponding values under `products`, `productCategories`, and `content` customize the state shown inside a visible zero-result tab. Set a `noResultsHint` to an empty string to omit the secondary guidance.

Each block accepts `type`, optional `title`, and optional `take`; `take` defaults to five so a block fills the default desktop row. Set `title` to an empty string to omit the heading. Universal Search supplies headings through each recommendation component's `before-results` slot, preserving title spacing and hiding empty blocks.

```ts
export interface UniversalSearchRecommendationBlock {
    title?: string;
    type:
        | 'PopularProducts'
        | 'PersonalProducts'
        | 'RecentlyViewedProducts'
        | 'PopularProductCategories'
        | 'PopularContents'
        | 'PersonalContent'
        | 'PopularContentCategories'
        | 'PopularSearchTerms'
        | 'SearchTermBasedProduct';
    take?: number;
}
```

The number requested is configured with each block's `take`. Recommendation grids composed inside Universal Search use the same entity-specific desktop and compact column variables as its result grids. Standalone recommendation grids continue to default to four desktop columns and two mobile columns.

```ts
recommendations: {
    initial: [
        { type: 'PopularProducts', title: 'Popular products', take: 10 },
        { type: 'PersonalProducts', title: 'Recommended products', take: 10 },
        { type: 'PopularProductCategories', title: 'Popular categories', take: 5 },
        { type: 'PopularContents', title: 'Popular content', take: 10 },
        { type: 'PersonalContent', title: 'Recommended content', take: 10 },
    ],
    noResults: {
        whenAllTabsAreHidden: [
            { type: 'PopularProducts', title: 'You might also like', take: 10 },
        ],
        products: [
            { type: 'SearchTermBasedProduct', title: 'Recommended products', take: 10 },
            { type: 'PopularProducts', title: 'Popular products', take: 10 },
        ],
        productCategories: [
            { type: 'PopularProductCategories', title: 'Popular categories', take: 5 },
        ],
        content: [
            { type: 'PopularContents', title: 'Popular content', take: 10 },
        ],
    },
}
```

`SearchTermBasedProduct` may return no recommendations on a new dataset without enough search behavior. Popular entity recommendations are therefore safer defaults for no-result recovery. `PopularSearchTerms` uses the centralized `useRecommendations({ popularSearchTerms: { targetEntityTypes } })` setting. Universal Search normally hides facets, their reserved column, and the redundant entity heading and `0 Results` count for a tab with zero results. When the URL contains both a search term and selected facet state for that entity, it keeps that tab active and visible with the facets from the current response so the filters can be reverted. The tab-specific zero-result message remains visible above any recovery recommendations so the recommendations are not mistaken for search hits. An unselected checklist facet with one option is hidden only when that option covers every current hit; selected options remain visible so they can be removed. Checklist facet titles show the number of selected values, including selections hidden below Show More.

Number-range facets show the current available bounds as their default values without native `min` or `max` input constraints. Apply or Enter commits an edited range only when it remains within the available bounds and the lower value does not exceed the upper value; otherwise the inputs return to their last applied values. Bounds restored from a shared URL remain visible as already-applied values even when they exceed the current available range.

Set `behavior.zeroResultTabs` to `show` (the default) to keep zero-result tabs and render their configured recovery blocks. Set it to `hide` to use the `whenAllTabsAreHidden` recovery blocks when every enabled tab has zero results. A tab with selected facet state remains visible as an exception so those filters can be reverted. `behavior.activateFirstTabWithResults` defaults to `true`; after each term search, it selects the first tab with results when the active tab has zero results and no selected facets. Set it to `false` to retain any active zero-result tab when zero-result tabs are shown.

All configured initial blocks are mounted together. When an active recommendation state contains more than one recommendation block for the same entity type, Universal Search uses that entity type's batch endpoint and requires distinct entities across its responses. Products, content, product categories, and content categories are batched independently and are never combined into one mixed batch. A single recommendation block of an entity type keeps its standalone request lifecycle. The same rule applies to an active entity tab's zero-result recommendations.

No-result recommendations are lazy. Universal Search mounts only the active zero-result tab's configured recommendations and mounts another tab's recommendations when that tab is selected. Leaving a tab disconnects its recommendation children, so returning to it starts their normal standalone lifecycle again. Recommendation results retain the configured block order.

Universal Search forwards the recommendation composition CSS parts, including `recommendation-loading`, `recommendation-blocks`, `recommendation-block`, `recommendation-title`, the entity grid parts, the actual recommendation tile parts, term parts, and type-specific block parts such as `popular-products` and `search-term-based-products`.

Both the tabbed and tabless no-result states expose the CSS parts `zero-results`, `zero-results-icon`, `zero-results-title`, and `zero-results-hint` through `relewise-universal-search`.

##### Responsive layout parts

| Area | Parts |
| --- | --- |
| Shell | `backdrop`, `dialog`, `header`, `search-bar`, `close-button`, `body` |
| Navigation | `results-summary`, `tabs`, `tab`, `tab-count` |
| Facets | `facets`, `facet-trigger`, `facet-panel`, `facet-drawer`, `facet-drawer-backdrop`, `facet-drawer-header`, `facet-drawer-close`, `facet-container`, `facet-title`, `facet-selected-count`, `facet-input`, `facet-label`, `facet-value`, `facet-hits` |
| Results | `results-layout`, `results`, `results-header`, `results-title`, `results-count`, `product-grid`, `category-grid`, `content-grid`, `product-tile`, `category-tile`, `content-tile` |
| Sorting | `sorting`, `sorting-container`, `sorting-select`, `sorting-label` |
| States and pagination | `empty-state`, `error-state`, `loading-state`, `zero-results`, `zero-results-icon`, `zero-results-title`, `zero-results-hint`, `load-previous`, `load-more` |

Recommendation parts are listed above. Parts originating inside the combobox, facet, sorting, tile, load-more, and recommendation components are forwarded through `relewise-universal-search`.

The current tabs use load-more behavior. When a product result count is restored from `rw-product-take`, Universal Search requests only the last configured page and exposes `load-previous` when earlier products can be loaded. Additional pagination modes are not part of the initial universal-search implementation.

##### Attributes

- **displayed-at-location** :

    Where the universal-search component is being shown.

- **target** (Optional):

    Applies matching targeted product-search facets and sorting to the products tab.

- **open** (Optional, true/false):

    Opens the modal. The component can also be controlled through the `open()` and `close()` methods.

#### Product Search Overlay
This component renders a search bar that will [search for products](https://docs.relewise.com/docs/intro/search.html#product-search) in Relewise and show results in an overlay.

Search Redirects is supported in the product search overlay, by default we redirect the user on "Enter", when a Redirect matches the search term.
If you want the Redirects listed as suggestions, you can add a "Title" data entry on the Redirect to get them shown.
Redirect destinations can be absolute URLs or relative URLs resolved against the current page.

```html
<relewise-product-search-overlay displayed-at-location="LOCATION"></relewise-product-search-overlay>
```
The component renders products but does not use the default product template.

To overwrite the template used in this specific component, call the useSearch function with the templates option.
```ts
useSearch({
    filters: { ... },
    templates: {
        searchOverlayProductResult: (product, { html, helpers }) => {
            return html`<!-- Write your template here -->`;
        },
    }
});
```

##### Attributes

- **displayed-at-location** : 
    
    Where the search bar is being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_6-making-search-requests).

- **number-of-products** (Optional, *Default 5*): 

    The number of products shown in the results overlay.

- **number-of-search-term-predictions** (Optional, *Default 3*): 

    The number of search term predictions shown in the results overlay.

- **search-page-url** (Optional): 

    The url of your search page. When provided, an option to go to the search page will be present, when results are found.

- **navigate-on-suggestion** (Optional, true/false, *Default false*):

    When true, clicking a search term suggestion immediately redirects to the configured search page using that term. Requires **search-page-url** to be set; otherwise the overlay falls back to autofilling the input and logs a warning.

- **autofocus** (Optional, true/false):

    Toggle whether or not the input field should be focused on load.

The overlay retains its nested `relewise-search-bar`, including `#search-input`, its focus methods, and existing CSS part forwarding. Its input exposes combobox semantics and identifies its named results dialog in both Shadow and Light DOM. Press Arrow Down or Arrow Up to move focus to the first or last result action, continue with Arrow Down/Arrow Up to move between results (skipping headings and stopping at either end), and press Escape from any overlay control (including Clear Search) to dismiss the overlay and return focus to the input. Product cards without a direct link or button remain reachable as named groups. Default product and category cards render without links when their URL is empty. Suggestions and the clear action are native buttons; redirects and product URLs remain links. Tab/Shift+Tab retain their normal focus navigation. Existing `searchbar`, `searchbar-input`, `searchbar-icon`, and overlay CSS parts remain available.

Search result counts and empty states are announced through a persistent polite status region. The overlay total includes both product and product-category hits. The overlay and Product Search use `localization.searchResults.result`, `results`, and `noResults`; Universal Search uses its per-entity `result` and `results` labels and its `noResults` label when all tabs are hidden. The overlay clear button uses `localization.searchBar.clear`, and the popup name uses `localization.searchSuggestions.label`. Partial localization overrides retain defaults for the other labels.

Checklist facets expose a named checkbox group and unique input/label associations. The Filters button exposes its expanded state; closing its panel removes the options from the tab order. Individual checklist headings are static headings. Custom app/theme collapsible groups must provide their own native button, expanded state, controlled-panel relationship, and hidden options. Light DOM alone does not add these behaviors. Custom result templates must also provide accessible names and keyboard-operable actions.

##### Shared control accessibility

`relewise-search-bar` keeps its existing properties, callbacks, `focusSearchInput()`, `blurSearchInput()`, `input` part, and forwarded `icon` part. It adds:

| Property / attribute | Default | Behavior |
| --- | --- | --- |
| `suggestionsEnabled` / `suggestions-enabled` | `false` | Enables combobox semantics with a dialog popup. Ordinary search bars keep their existing text-input semantics. |
| `controlledElement` (property only) | `null` | The popup element controlled by the native input. With suggestions enabled, a non-null popup exposes expanded state. |

`relewise-button` keeps its native button, `.rw-button` markup, text/icon content, click behavior, and shared button CSS variables. The Filters control continues to use this component with the existing `.rw-facet-button` hook. It adds:

| Property / attribute | Default | Behavior |
| --- | --- | --- |
| `expanded` | omitted | Optional boolean disclosure state, exposed as `aria-expanded` on the inner native button. |
| `controlledElement` (property only) | `null` | The element controlled by the inner native button. |
| `type` | omitted | Optional `button`, `submit`, or `reset` type. Omitting it preserves the native button's existing default submit behavior. |

The parent components assign `controlledElement` after rendering and clear it when a panel is removed. The controls use the native `ariaControlsElements` element-reference API so their inner input/button can refer to a panel in an ancestor DOM scope without replacing either component. This relationship requires browser support for that API; it is available in current Chromium, Firefox, and WebKit. Inspect `nativeControl.ariaControlsElements` to check the resolved relationship; the browser may clear the serialized `aria-controls` attribute when an element reference is assigned.

The [overlay development example](development/search/product-search-overlay/index.html) supports `?domMode=light` for Light DOM verification.

#### Product Search
This component renders a search component that [searches for products](https://docs.relewise.com/docs/intro/search.html#product-search) in Relewise and shows results, faceting and sorting options.

```html
<relewise-product-search displayed-at-location="LOCATION"></relewise-product-search>
```

##### Attributes

- **displayed-at-location** : 
    
    Where the search component is being shown. 
    
    For more information see our [docs](https://docs.relewise.com/docs/developer/bestpractice.html#_6-making-search-requests).

- **number-of-products** (Optional, *Default 16*): 

    The number of products to search for initially.

- **target** (Optional):

    The target for the additional specific configuration added. You can read more [here](#targeted-search).

#### Styling the component

Several parts of the search-overlay are exposed via parts, that allow you some easy hooks to customize how the component looks.

```css
relewise-product-search-overlay::part(searchbar) {
    ...
}

relewise-product-search-overlay::part(searchbar-input) {
    ...
}

relewise-product-search-overlay::part(searchbar-icon) {
    ...
}

relewise-product-search-overlay::part(overlay) {
    ...
}

relewise-product-search-overlay::part(overlay-container) {
    ...
}

relewise-product-search-overlay::part(overlay-title) {
    ...
}

relewise-search-bar::part(input) {
    ...
}
```


#### Scroll position
When the user navigates to another page or leaves the site, the component will by default not remember where the user last scrolled to.

This can be toggled to do so, to ensure a smooth transition when the user returns back to the site.

This setting is part of the configuration supplied to the `useSearch` function.

```ts
useSearch({
    rememberScrollPosition: true
});
```

#### Variant Request Settings
This allows you to control how many variants are returned per product and how they are sorted for both the search overlay and the product search.

This setting is part of the configuration supplied to the `useSearch` function.

```ts
useSearch({
    variantRequestSettings: builder => builder
        .setMaxVariantsPerProduct(1)
        .setSorting('ByRelevance'),
});
```

`maxVariantsPerProduct` can be `0` for product-only results, `1` for one selected variant per product, or `2+` for multiple variants per product. Sorting defaults to `GroupedByProduct`; use `ByRelevance` when concrete variants should be ordered by variant-level relevance.

The `explodedVariants` option is deprecated. Existing configurations remain supported and are mapped to `maxVariantsPerProduct`, but `variantRequestSettings` takes precedence when both options are provided.

#### Retail Media
Retail media can be requested for product search requests by configuring it through `useRetailMedia`.

The product search and Universal Search components' `target` attributes select the retail media configuration for their product search requests. The retail media location is not related to a component's `displayed-at-location` attribute.

```ts
useRetailMedia(builder => builder
    .variation({ key: 'MOBILE', minWidth: 0 })
    .variation({ key: 'TABLET', minWidth: 768 })
    .variation({ key: 'DESKTOP', minWidth: 1024 })
    .selectedDisplayAdProperties({
        displayName: true,
        allData: true,
        clickedByUserInfo: false,
    })
    .templates({
        retailMediaSponsoredLabel: (product, { html }) => html`<span>Sponsored</span>`,
        retailMediaDisplayAd: (displayAd, { html }) => html`<span>${displayAd.result.name}</span>`,
    }));

registerSearchTarget('search-page', {
    retailMedia: target => target
        .location('SEARCH_RESULTS')
        .placement('TOP_BANNER', placement => placement
            .beforeResults())
        .placement('IN_GRID', placement => placement
            .atPosition({ position: 4 })),
});
```

```html
<relewise-product-search
    displayed-at-location="Search Page"
    target="search-page">
</relewise-product-search>

<relewise-universal-search
    displayed-at-location="Universal Search"
    target="search-page">
</relewise-universal-search>
```

Variation keys are global for retail media requests. Configure each variation with the Relewise variation key and the min-width where it becomes active.

The min-width can be overwritten, and custom variation names can be configured by passing the key and min-width together:

```ts
useRetailMedia(builder => builder
    .variation({ key: 'MOBILE', minWidth: 0 })
    .variation({ key: 'TABLET', minWidth: 700 })
    .variation({ key: 'DESKTOP', minWidth: 1100 })
    .variation({ key: 'WIDE', minWidth: 1440 }));
```

Retail media keys are passed directly to Relewise and must exactly match the location, variation, and placement keys configured in My Relewise. The component warns and skips locally incomplete configurations, duplicate placements, and invalid placement positions. A non-empty but incorrect key is sent to Relewise and typically results in no retail media being returned for that key.

Whether a placement returns sponsored products, display ads, or both is configured in Relewise backoffice.

Location and placement settings belong to the targeted search configuration:

```ts
registerSearchTarget('search-page', {
    retailMedia(builder) {
        builder
            .location('SEARCH_RESULTS')
            .placement('IN_GRID', placement => placement
                .atPosition({ position: 4 }));
    },
});
```

Display ad and sponsored label rendering can be overwritten with Lit templates in the retail media configuration:

```ts
useRetailMedia(builder => builder
    .templates({
        retailMediaSponsoredLabel: (product, { html }) => html`<span>Sponsored</span>`,
        retailMediaDisplayAd: (displayAd, { html }) => html`<span>${displayAd.result.name}</span>`,
    }));
```

Retail media results are rendered by `<relewise-retail-media-tile>`. Sponsored products use the configured product tile template and include a `Sponsored` label by default. `retailMediaSponsoredLabel` replaces that label and may be asynchronous. Display ads are skipped unless the synchronous `retailMediaDisplayAd` template is configured. Use an anchor in the display-ad template when the component should automatically track the display-ad click.

Retail media rendering is based on the configured placement position. `atPosition` is one-based, so position `4` makes the retail media result the fourth item in the product grid:

- `beforeResults()`
- `afterResults()`
- `atPosition({ position: 4 })`

The same placement behavior is used by Product Search, collection/category pages that use Product Search with an empty term, and the products tab in Universal Search. Retail media does not change the organic hit count or load-more pagination.

Retail media rendering exposes these CSS parts through Product Search, Product Search Results, and Universal Search:

- `retail-media-product`
- `retail-media-display-ad`
- `retail-media-product-tile`
- `sponsored-label`
- `display-ad`

The default sponsored label can be styled with these CSS custom properties:

- `--relewise-retail-media-sponsored-label-background`
- `--relewise-retail-media-sponsored-label-border-radius`
- `--relewise-retail-media-sponsored-label-color`
- `--relewise-retail-media-sponsored-label-font-size`
- `--relewise-retail-media-sponsored-label-inset-block-start`
- `--relewise-retail-media-sponsored-label-inset-inline-start`
- `--relewise-retail-media-sponsored-label-padding`

#### Facets
By default the component will not render any facets.

To start doing so, include your facet configuration in the `useSearch` function.

The label will be displayed at the top of the facet card.

`relewise-facets` manages its own responsive filter toggle by default. Add the `expanded` attribute when an outer layout owns that presentation and the facet content should always render without the internal toggle. Universal Search uses this mode inside its facet rail and drawer; the default Product Search behavior is unchanged.

```ts
useSearch({
    facets: {
        product(builder) {
            builder
                .addFacet((f) => f.addBrandFacet(), { heading: 'Brands' })
                .addFacet((f) => f.addCategoryFacet('ImmediateParent'), { heading: 'Categories' })
                .addFacet((f) => f.addSalesPriceRangeFacet('Product'), { heading: 'Sales Price' });
        },
    }
});
```

Product, content, and product-category DataObject facets render their nested scalar facets recursively. Selections use the complete object path in the URL, so equal nested keys in different objects remain independent. When an object has multiple visible child facets, each heading includes the configured heading and the child's key.

```ts
useSearch({
    facets: {
        product(builder) {
            builder.addFacet(
                facet => facet.addProductDataObjectFacet('brand_values', 'Product', nested =>
                    nested.addStringFacet('brand_name')),
                { heading: 'Brand' },
            );
        },
    },
});
```

#### Layout
To overwrite the layout of the components, include the components inside the `relewise-product-search` html tag.

Every tag inside the `relewise-product-search` html tag, will be rendered as regular html so you can expand the content as needed and create your own layout.

```html
<relewise-product-search displayed-at-location="LOCATION">
    <relewise-product-search-bar></relewise-product-search-bar>
    <div>
        <relewise-product-search-sorting></relewise-product-search-sorting>
    </div>
    <div>
        <relewise-facets></relewise-facets>
        <hr>
        <h1>Results</h1>
        <div>
            <relewise-product-search-load-more-button direction="previous"></relewise-product-search-load-more-button>
            <relewise-product-search-results></relewise-product-search-results>
            <relewise-product-search-load-more-button></relewise-product-search-load-more-button>
        </div>
    </div>
</relewise-product-search>
```

***Note: once including your own layout nothing from the default layout will be rendered!***

#### Styling the component

We also expose parts, that allow you some easy hooks to customize how the components looks.

```css
relewise-product-search::part(sorting-select) {
    ...
}

relewise-product-search::part(sorting-label) {
    ...
}

relewise-product-search::part(facet-container) {
    ...
}

relewise-product-search::part(facet-title) {
    ...
}

relewise-product-search::part(facet-selected-count) {
    ...
}

relewise-product-search::part(facet-hits) {
    ...
}

relewise-product-search::part(facet-value) {
    ...
}

relewise-product-search::part(facet-input) {
    ...
}
```

##### Components
These components are all included in the default layout and can also be used in custom layouts.

You do not have to worry about setting data on these components, this is handled internally by the Product Search component.

###### Search bar
Renders a search bar with a search button.

The component will search as the user types or presses the search button.

```html
<relewise-product-search-bar></relewise-product-search-bar>
```

###### Sorting
Renders a sorting button with options configured through `useSearch({ sorting: ... })`.

If the component is used with a `target` attribute, it will render sorting options configured for that targeted search instead.

```html
<relewise-product-search-sorting></relewise-product-search-sorting>
```

###### Facets
This component renders facets configured in the `useSearch` function.

On smaller screens, this component will also include a button to toggle the visibility of the facet cards.

```html
<relewise-facets></relewise-facets>
```

###### Product search results
Renders a grid of product tiles.

To overwrite the default product tile, [call the initialise function with the desired template](#template-overwriting). 

```html
<relewise-product-search-results></relewise-product-search-results>
```

###### Product search pagination
Renders a button that loads more results. Use `direction="previous"` before the results to let users restore earlier products when a saved result window starts after the first product.

```html
<relewise-product-search-load-more-button direction="previous"></relewise-product-search-load-more-button>
<relewise-product-search-load-more-button></relewise-product-search-load-more-button>
```

#### Targeted Search
You can target specific search components to ensure certain filters and/or relevance modifiers are only applied to the target and overwrite the facets and sorting options used. This can be done by calling `registerSearchTarget` either during initialization or afterwards by calling the function independently.

```ts
initializeRelewiseUI(
    {
        ...
        targets: {
            searchTargets(builder) {
                builder.add({
                    target: 'target',
                    configuration: {
                        overwriteFacets(facetBuilder) {
                            facetBuilder.addFacet((f) => f.addSalesPriceRangeFacet('Product'), { heading: 'Sales price' });
                        },
                        overwriteSorting(sortingBuilder) {
                            sortingBuilder
                                .clear()
                                .addBrandAscending()
                                .addPopularityDescending();
                        },
                        filters(filterBuilder) {
                            filterBuilder.addProductCategoryIdFilter('ImmediateParent', ['4797']);
                        },
                        relevanceModifiers(builder) {
                            builder.addBrandIdRelevanceModifier('brand1', 1000);
                        },
                        getContextValues: async() => ({
                            DeviceType: 'Mobile',
                        }),
                    },
                });
            },
        },
    },
);
```

```ts
registerSearchTarget('target', {
    overwriteFacets(builder) {
        builder.addFacet((f) => f.addSalesPriceRangeFacet('Product'), { heading: 'Sales price' });
    },
    overwriteSorting(builder) {
        builder
            .clear()
            .addBrandAscending()
            .addPopularityDescending();
    },
    filters(builder) {
        builder.addProductCategoryIdFilter('ImmediateParent', ['4797']);
    },
    relevanceModifiers(builder) {
        builder.addBrandIdRelevanceModifier('brand1', 1000);
    },
    getContextValues: async() => ({
        DeviceType: 'Mobile',
    }),
});
```

To specify which search component the configuration should be applied to, simply add the target attribute to the component.

```html
<relewise-product-search target="target"></relewise-product-search>
```

***Note: The target must match the target specified when calling `registerSearchTarget`!***

When sorting is overwritten for a target, the targeted product-search request and its rendered sorting dropdown will both use that targeted sorting configuration.

## User engagement
Enable optional like/dislike and favorite interactions by providing the `userEngagement` option when initialising Relewise UI.

```ts
initializeRelewiseUI({
    ...,
    userEngagement: {
        product: { sentiment: true, favorite: true },
        content: { sentiment: true, favorite: true },
    },
});
```

When at least one toggle is enabled for an entity type, the default tiles render the matching controls: `sentiment` displays like
and dislike buttons, while `favorite` adds the floating heart toggle. The current state is read from the response payload and the
controls automatically call `trackProductEngagement` or `trackContentEngagement` so interactions are persisted with Relewise.
You can tailor the appearance and layout of these buttons via the [user engagement and favorites CSS variables](#user-engagement-and-favorites).

Two dedicated favorite button elements are available if you want to embed them outside the default tiles:

- `<relewise-product-favorite-button>` requires a bound `product` property containing the `ProductResult` you want to favourite. Variant information is read from that object automatically, and the button keeps track of its own state.
- `<relewise-content-favorite-button>` requires a bound `content` property containing the `ContentResult` you want to favourite. The button reads the current favourite value from `content.userEngagement` and manages subsequent toggles internally.

Both components emit a standard `change` event with `{ isFavorite }` in `detail` whenever the user toggles the button, and reuse the same CSS variables listed below for positioning and appearance.

The matching `<relewise-*-sentiment-buttons>` elements dispatch a `change` event with `{ sentiment, entityType, productId?, variantId?, contentId? }` after each successful tracking call so host pages can react to like/dislike toggles.

Set localized `aria-label`/title strings for these controls by passing `localization.favoriteButton` and `localization.sentimentButtons` to `initializeRelewiseUI({ ... })`. Use the same API to customize the like/dislike copy via `localization.sentimentButtons`. Enable the buttons you need through `userEngagement`. If you omit the values we fall back to the default English copies shown below.

```ts
initializeRelewiseUI({
    ...,
    localization: {
        favoriteButton: {
            addToFavorites: 'Add to favorites',
            removeFavorite: 'Remove favorite',
        },
        sentimentButtons: {
            like: 'Like',
            removeLike: 'Remove like',
            dislike: 'Dislike',
            removeDislike: 'Remove dislike',
        },
    },
});
```

## Overwriting styling
If you want to overwrite the styling of the grid and the default product tile, you can do so by using CSS variables.

We define a CSS custom property `--relewise-base-font-size` on the component host. All typography and spacing inside the component use `em` units relative to this base. This ensures that the component scales consistently, while still allowing the base font size to be overridden from the outside if needed.

### CSS custom properties
All CSS variables recognised by the web components are listed below together with their default values and purpose. Override the tokens that make sense for your design system and the rest of the styles will follow.

#### Global tokens
| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-base-font-size` | `16px` | Base font size applied to every component host. |
| `--relewise-font` | `ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"` | Primary font stack for all typography. |
| `--relewise-color` | `#eee` | Neutral colour used for backgrounds, borders and subtle text. |
| `--relewise-accent-color` | `#3764e4` | Accent colour for buttons, focus rings and highlights. |
| `--relewise-border` | `1px solid` | Default border style used across the components. |
| `--relewise-border-radius` | `1em` | Standard border radius for rounded UI elements. |
| `--relewise-hover-color` | `whitesmoke` | Background colour for hover and selection states. |

#### Icons
| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-icon-color` | Matches `--color` | Fill and stroke colour for all icon components. |
| `--relewise-x-icon-color` | Matches `--color` | Specific icon colour used by the clear (`x`) icon. |
| `--relewise-icon-width` | `1rem` | Width of all SVG icons. |
| `--relewise-icon-height` | `1rem` | Height of all SVG icons. |

#### Buttons and interactive controls
| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-button-height` | `3em` | Height of the shared button style. |
| `--relewise-button-font-size` | `1em` | Font size used for button labels. |
| `--relewise-button-text-color` | `#333` | Text colour for buttons and other interactive text. |
| `--relewise-button-text-font-weight` | `600` | Font weight of button labels. |
| `--relewise-button-border-color` | `#eee` | Border colour for outlined buttons. |
| `--relewise-button-icon-padding` | `0.3em .8em` | Horizontal padding applied when buttons render icons. |
| `--button-color` | `white` (buttons) / `#f9f9f9` (facet cards) | Background colour for elements that inherit the shared button style. |
| `--relewise-sorting-button-container-display` | `flex` | Layout mode of the product sorting control container. |
| `--relewise-sorting-button-margin-left` | `auto` | Left margin applied to push the sorting control to the edge. |
| `--relewise-product-search-sorting-padding` | `.5em` | Padding for the sorting `<select>` element. |
| `--relewise-focus-outline-color` | `#000` | Colour applied to focus outlines for interactive elements within the components. |

#### Popular search terms
| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-popular-search-terms-gap` | `0.5em` | Gap between recommended search-term buttons. |
| `--relewise-popular-search-term-background` | `white` | Background colour of recommended search-term buttons. |
| `--relewise-popular-search-term-border-color` | `#eee` | Border colour of recommended search-term buttons. |
| `--relewise-popular-search-term-border-radius` | `1em` | Corner radius of recommended search-term buttons. |
| `--relewise-popular-search-term-padding` | `0.5em 0.75em` | Internal padding of recommended search-term buttons. |

#### Recommendation grids
These variables are shared by the standalone product, content, and category recommendation components. They also apply when Universal Search composes those components into initial and no-result states.

| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-recommendation-grid-columns` | `4` | Number of recommendation tile columns above the mobile breakpoint. |
| `--relewise-recommendation-grid-mobile-columns` | `2` | Number of recommendation tile columns at widths up to `768px`. |
| `--relewise-recommendation-grid-gap` | `1em` | Gap between recommendation tiles. |

#### Product and category tiles, and pricing
| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-image-padding` | `0` | Padding around product images. |
| `--relewise-image-background-color` | `#fff` | Background colour for the image placeholder. |
| `--relewise-image-align` | `center` | Alignment of the image container content. |
| `--relewise-product-tile-border-radius` | `0.5em` | Product tile corner radius. |
| `--relewise-content-tile-border-radius` | `0.5em` | Content tile corner radius. |
| `--relewise-tile-overflow` | `clip` | Overflow behavior of the default inner tile wrapper. Set to `visible` to disable content clipping. |
| `--relewise-information-container-margin` | `0.5em 0.5em` | Margin around the information section of the tile. |
| `--relewise-image-width` | `100%` | Maximum width of product images. |
| `--relewise-image-height` | `auto` | Height of product images. |
| `--relewise-display-name-letter-spacing` | `-0.025em` | Letter spacing used for product names. |
| `--relewise-display-name-alignment` | `start` | Horizontal alignment of the product name. |
| `--relewise-display-name-color` | `#212427` | Text colour of the product name. |
| `--relewise-display-name-line-height` | `1` (line height) / `1.1em` (tile height calculation) | Line height controlling how many lines of the name are shown. |
| `--relewise-display-name-font-weight` | `500` | Font weight of the product name. |
| `--relewise-display-name-font-size` | `1em` | Font size of the product name. |
| `--relewise-display-name-margin` | `0em 0em 0em 0em` | Margin around the product name element. |
| `--relewise-sales-price-font-weight` | `300` | Font weight of the sales price. |
| `--relewise-sales-price-font-size` | `1em` | Font size of the sales price. |
| `--relewise-sales-price-color` | `#212427` | Text colour of the sales price. |
| `--relewise-sales-price-alignment` | `start` | Alignment of the sales price container. |
| `--relewise-sales-price-margin` | `1em 0em 0em 0em` | Margin surrounding the sales price area. |
| `--relewise-list-price-font-size` | `1em` | Font size of the list price. |
| `--relewise-list-price-text-decoration` | `line-through` | Decoration applied to the list price. |
| `--relewise-list-price-color` | `#bbb` | Text colour of the list price. |
| `--relewise-list-price-margin` | `0em 0em 0em 0.5em` | Margin around the list price element. |

#### Category tiles
Both category tile components expose the same CSS parts:

- `link`: Linked tile container when `Url` is available.
- `container`: Non-linked tile container when `Url` is unavailable.
- `image-container`: Container around the optional category image.
- `image`: Optional category image.
- `information`: Category information container.
- `display-name`: Category display name.

The popular product-category and content-category recommendation components forward these parts from their nested category tiles.

| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-category-tile-background-color` | `white` | Category tile background colour. |
| `--relewise-category-tile-border-color` | `#eee` | Category tile border colour. |
| `--relewise-category-tile-border-radius` | `0.5em` | Category tile corner radius. |
| `--relewise-category-tile-box-shadow` | `0 1px rgb(0 0 0 / 0.05)` | Category tile box shadow. |

Category tiles also use the shared image, information-container, display-name, and focus-outline variables listed above.

#### User engagement and favorites
| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-sentiment-gap` | `0.5em` | Vertical spacing between the main tile content and the engagement controls. |
| `--relewise-sentiment-button-gap` | `0.5em` | Gap applied between individual sentiment buttons. |
| `--relewise-sentiment-padding` | `0 0.5em 0.5em 0.5em` | Padding surrounding the sentiment action bar. |
| `--relewise-sentiment-border-radius` | `9999px` | Border radius used for the sentiment buttons. |
| `--relewise-sentiment-background` | `transparent` | Resting background colour of sentiment buttons. |
| `--relewise-sentiment-button-padding` | `0.35em` | Internal padding for each sentiment button. |
| `--relewise-sentiment-active-background` | `rgba(0, 0, 0, 0.05)` | Background colour applied when a sentiment button is hovered or pressed. |
| `--relewise-sentiment-active-color` | `inherit` | Text and icon colour applied when a sentiment button is hovered or pressed. |
| `--relewise-sentiment-zindex` | `10` | Stack order applied to sentiment button hosts when they need to float above the tile content. |
| `--relewise-favorite-top` | `0.5em` | Offset from the top edge for the favorite toggle. |
| `--relewise-favorite-right` | `0.5em` | Offset from the right edge for the favorite toggle. |
| `--relewise-favorite-background` | `rgba(255, 255, 255, 0.9)` | Background colour of the favorite button. |
| `--relewise-favorite-padding` | `0.35em` | Internal padding for the favorite button. |
| `--relewise-favorite-border-radius` | `9999px` | Border radius applied to the favorite button. |
| `--relewise-favorite-shadow` | `0 1px 4px rgba(0, 0, 0, 0.12)` | Shadow applied to the floating favorite control. |
| `--relewise-favorite-zindex` | `10` | Stack order that ensures the favorite toggle floats above the rest of the tile. |
| `--relewise-favorite-space` | `2.1em` | Extra margin reserved for headings when the favorite toggle is visible. |

#### Search bars and layout
| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-product-search-bar-margin-top` | `.5em` | Top margin applied to the product search bar. |
| `--relewise-product-search-bar-margin-bottom` | `.5em` | Bottom margin applied to the product search bar. |
| `--relewise-product-search-bar-width` | `100%` | Width of the product search bar container. |
| `--relewise-product-search-bar-height` | `3em` | Height of the product search bar input. |
| `--relewise-search-combobox-height` | `var(--relewise-product-search-bar-height, 3em)` | Height of the shared search combobox. |
| `--relewise-search-bar-border-color` | `var(--relewise-color, #eee)` | Border colour of the search input in its default state. |
| `--relewise-search-bar-border-color-focused` | `var(--accent-color)` | Border colour of the search input when focused. |
| `--relewise-search-suggestions-z-index` | `999` | Stack order of the search suggestions popup. |
| `--relewise-search-suggestions-offset` | `0.25em` | Space between the search input and suggestions popup. |
| `--relewise-search-suggestions-background-color` | `white` | Background color of the suggestions popup. |
| `--relewise-search-suggestions-border-color` | `#ddd` | Border color of the suggestions popup. |
| `--relewise-search-suggestions-border-radius` | `var(--relewise-border-radius, 1em)` | Corner radius of the suggestions popup. |
| `--relewise-search-suggestions-box-shadow` | `0 10px 15px rgb(0 0 0 / 0.2)` | Shadow around the suggestions popup. |
| `--relewise-search-suggestion-padding` | `0.5em 1em` | Padding for each suggestion. |
| `--relewise-search-suggestion-gap` | `1em` | Space between a suggestion term and its icon. |
| `--relewise-search-suggestion-icon-color` | `var(--accent-color)` | Color of the search icon shown beside each suggestion. |

#### Universal Search recommendations

These variables style the recommendation blocks composed internally by `relewise-universal-search`.

| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-universal-search-recommendation-block-gap` | `2em` | Vertical gap between recommendation blocks. |
| `--relewise-universal-search-recommendation-title-margin-bottom` | `1em` | Space below a recommendation block title. |

Recommendation tiles use the shared [recommendation grid variables](#recommendation-grids). Popular-search-term blocks use the existing [popular search term variables](#popular-search-terms), which can be set on `relewise-universal-search` and inherit into the composed component.

#### Universal Search

| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-universal-search-z-index` | `1000` | Stack order of the Universal Search backdrop. |
| `--relewise-universal-search-backdrop-background` | `rgb(0 0 0 / 0.35)` | Background behind the Universal Search dialog. |
| `--relewise-universal-search-background` | `white` | Background of the Universal Search dialog. |
| `--relewise-universal-search-color` | `#212427` | Primary text color used throughout the Universal Search dialog. |
| `--relewise-universal-search-width` | `100%` | Width of the Universal Search dialog. |
| `--relewise-universal-search-height` | `100%` | Height of the Universal Search dialog. |
| `--relewise-universal-search-dialog-margin` | `0` | Space between the dialog and viewport. Accepts CSS margin shorthand values. |
| `--relewise-universal-search-mobile-width` | Desktop width | Dialog width at viewport widths up to `48rem` (typically `768px`). |
| `--relewise-universal-search-mobile-height` | Desktop height | Dialog height at viewport widths up to `48rem` (typically `768px`). |
| `--relewise-universal-search-border-color` | `var(--relewise-checklist-facet-border-color, var(--relewise-color, #eee))` | Border color used within Universal Search. |
| `--relewise-universal-search-header-gap` | `1em` | Shared desktop spacing between the dialog edge, search input, and close button. |
| `--relewise-universal-search-header-padding` | `1em` | Block padding inside the Universal Search header. |
| `--relewise-universal-search-mobile-header-spacing` | `var(--relewise-universal-search-header-gap, 0.75em)` | Shared compact spacing between the dialog edge, search input, and close button. |
| `--relewise-universal-search-close-button-padding` | `0 0.75em` | Base close-button host padding; inline placement is normalized by the header spacing variables. |
| `--relewise-universal-search-body-padding` | `1em` | Padding around the Universal Search body. |
| `--relewise-universal-search-search-width` | `100%` | Maximum width of the search combobox. |
| `--relewise-universal-search-mobile-search-width` | Desktop search width | Maximum search width in dialog containers up to `48rem` (typically `768px`). |
| `--relewise-universal-search-layout-width` | `100%` | Maximum width of the dialog's body content. |
| `--relewise-universal-search-mobile-layout-width` | Desktop layout width | Maximum body-content width in dialog containers below `64rem` (typically `1024px`). |
| `--relewise-universal-search-tabs-gap` | `1.5em` | Gap between result tabs. |
| `--relewise-universal-search-mobile-tabs-gap` | `0.75em` | Gap between wrapped result tabs in dialog containers below `64rem` (typically `1024px`). |
| `--relewise-universal-search-tabs-width` | `100%` | Maximum width of the tab list. |
| `--relewise-universal-search-mobile-tabs-width` | Desktop tab width | Maximum tab-list width in dialog containers below `64rem` (typically `1024px`). |
| `--relewise-universal-search-tabs-padding-top` | `0.5em` | Space above the result tabs. |
| `--relewise-universal-search-tabs-margin-bottom` | `1em` | Space below the result tabs. |
| `--relewise-universal-search-tab-padding` | `0.5em 0` | Padding inside each result tab. |
| `--relewise-universal-search-tab-active-border-color` | `currentColor` | Underline color of the active result tab. |
| `--relewise-universal-search-tab-count-background-color` | `var(--relewise-checklist-facet-selected-count-background-color, #111)` | Background colour for result-count badges in tabs. |
| `--relewise-universal-search-tab-count-color` | `var(--relewise-checklist-facet-selected-count-color, #fff)` | Text colour for result-count badges in tabs. |
| `--relewise-universal-search-results-summary-spacing` | `var(--relewise-universal-search-results-summary-margin-bottom, 1em)` | Equal compact-layout space above and below the search-term summary. |
| `--relewise-universal-search-results-summary-margin-bottom` | `1em` | Desktop space below the search-term summary and compatibility fallback for compact spacing. |
| `--relewise-universal-search-zero-results-gap` | `1em` | Gap between the no-result icon and its text. |
| `--relewise-universal-search-zero-results-margin-bottom` | `var(--relewise-universal-search-tabs-margin-bottom, 1em)` | Space below the no-result state; by default this matches the space between the tabs and the state. |
| `--relewise-universal-search-zero-results-padding` | `1.5em` | Padding inside the no-result state. |
| `--relewise-universal-search-zero-results-border-radius` | `0.5em` | Corner radius of the no-result state. |
| `--relewise-universal-search-zero-results-background` | `#f6f6f6` | Background of the no-result state. |
| `--relewise-universal-search-zero-results-icon-size` | `2.5em` | Width and height of the no-result icon container. |
| `--relewise-universal-search-zero-results-icon-border-color` | `var(--relewise-universal-search-border-color, var(--relewise-color, #ddd))` | Border color of the no-result icon container. |
| `--relewise-universal-search-zero-results-icon-color` | `currentColor` | Color of the no-result search icon. |
| `--relewise-universal-search-zero-results-icon-background` | `white` | Background of the no-result icon container. |
| `--relewise-universal-search-zero-results-title-font-size` | `1.1em` | Font size of the primary no-result message. |
| `--relewise-universal-search-zero-results-hint-margin-top` | `0.25em` | Space above the secondary no-result guidance. |
| `--relewise-universal-search-zero-results-hint-color` | `#60646c` | Color of the secondary no-result guidance. |
| `--relewise-universal-search-zero-results-hint-font-size` | `0.95em` | Font size of the secondary no-result guidance. |
| `--relewise-universal-search-layout-gap` | `1em` | Gap between the facet column and results. |
| `--relewise-universal-search-facets-width` | `18em` | Preferred width of the desktop facet column. |
| `--relewise-universal-search-facet-drawer-width` | `24em` | Compatibility fallback for the centered compact facet content width. |
| `--relewise-universal-search-mobile-facet-content-width` | `var(--relewise-universal-search-mobile-facet-drawer-width, var(--relewise-universal-search-facet-drawer-width, 24em))` | Maximum width of the centered facet content inside the full-width compact drawer. |
| `--relewise-universal-search-mobile-facet-drawer-width` | Facet drawer width | Compatibility fallback for the compact facet content width. |
| `--relewise-universal-search-results-width` | `100%` | Maximum width of an entity result layout. |
| `--relewise-universal-search-mobile-results-width` | Desktop results width | Maximum result-layout width in dialog containers below `64rem` (typically `1024px`). |
| `--relewise-universal-search-results-header-margin-bottom` | `1em` | Space below an entity result header. |
| `--relewise-universal-search-results-title-font-size` | `1.1em` | Font size of entity result titles. |
| `--relewise-universal-search-sorting-arrow-inset` | `0.8em` | Distance between the sorting arrow and the right edge of the control. |
| `--relewise-universal-search-sorting-arrow-space` | `2.25em` | Space reserved for the sorting arrow inside the control. |
| `--relewise-universal-search-result-columns` | `5` | Generic entity column fallback for dialog containers at least `64rem` (typically `1024px`) wide. |
| `--relewise-universal-search-product-columns` | Generic result columns | Product result and recommendation columns in wide dialog containers. |
| `--relewise-universal-search-category-columns` | Generic result columns | Category result and recommendation columns in wide dialog containers. |
| `--relewise-universal-search-content-columns` | Generic result columns | Content result and recommendation columns in wide dialog containers. |
| `--relewise-universal-search-mobile-result-columns` | `2` | Generic entity column fallback for dialog containers below `64rem` (typically `1024px`). |
| `--relewise-universal-search-mobile-product-columns` | Generic compact columns | Product result and recommendation columns in compact dialog containers. |
| `--relewise-universal-search-narrow-result-columns` | `1` | Generic fallback for product columns in dialog containers up to `28rem`. |
| `--relewise-universal-search-narrow-product-columns` | Generic narrow columns | Product result and recommendation columns in dialog containers up to `28rem`. |
| `--relewise-universal-search-mobile-category-columns` | Generic compact columns | Category result and recommendation columns in compact dialog containers. |
| `--relewise-universal-search-mobile-content-columns` | Generic compact columns | Content result and recommendation columns in compact dialog containers. |
| `--relewise-universal-search-result-grid-gap` | `1em` | Gap between entity result tiles. |
| `--relewise-universal-search-product-grid-gap` | `1em` | Compatibility fallback for the result grid gap when `--relewise-universal-search-result-grid-gap` is unset. |
| `--relewise-universal-search-loading-padding` | `2em 0` | Vertical padding around Universal Search loading indicators. |
| `--relewise-universal-search-load-more-margin-top` | `1em` | Space above an entity's load-more control. |
| `--relewise-universal-search-load-previous-margin-bottom` | `1em` | Space below the product load-previous control. |

#### Search overlay container and messaging
| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-product-search-overlay-background-color` | `white` | Background colour of the overlay container. |
| `--relewise-product-search-overlay-border-color` | `#ddd` | Border colour of the overlay container. |
| `--relewise-product-search-overlay-box-shadow` | `0 10px 15px rgb(0 0 0 / 0.2)` | Shadow applied to the overlay container. |
| `--relewise-product-search-overlay-no-results-message-font-weight` | `300` | Font weight for the “no results” message. |
| `--relewise-product-search-overlay-no-results-message-color` | `#212427` | Text colour of the “no results” message. |
| `--relewise-product-search-result-overlay-prediction-item-color` | `#212427` | Text colour used by suggested search queries. |
| `--relewise-product-search-overlay-prediction-item-font-weight` | `300` | Font weight for suggested search queries. |
| `--relewise-product-search-overlay-title-padding` | `1em 1em 0.2em 1em` | Padding for titles within the overlay. |
| `--relewise-product-search-overlay-title-font-size` | `0.9em` | Font size for overlay titles. |
| `--relewise-product-search-overlay-title-font-weight` | `500` | Font weight for overlay titles. |

#### Search overlay product and category entries
| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-product-search-result-overlay-product-image-height` | `3em` | Height of product images inside the overlay. |
| `--relewise-product-search-result-overlay-product-image-width` | `3em` | Width of product images inside the overlay. |
| `--relewise-product-search-result-overlay-product-diplay-name-overflow` | `hidden` | Overflow behaviour for product names inside the overlay. |
| `--relewise-product-search-result-overlay-product-diplay-name-text-overflow` | `ellipsis` | Text overflow setting for product names inside the overlay. |
| `--relewise-product-search-result-overlay-product-diplay-name-color` | `#212427` | Text colour for product names inside the overlay. |
| `--relewise-product-search-result-overlay-product-sales-price-font-weight` | `400` | Font weight for sales prices in the overlay. |
| `--relewise-product-search-result-overlay-product-sales-price-font-size` | `0.9em` | Font size for sales prices in the overlay. |
| `--relewise-product-search-result-overlay-product-sales-price-color` | `#212427` | Text colour for sales prices in the overlay. |
| `--relewise-product-search-result-overlay-product-list-price-font-size` | `0.9em` | Font size for list prices in the overlay. |
| `--relewise-product-search-result-overlay-product-list-price-text-decoration` | `line-through` | Decoration applied to list prices in the overlay. |
| `--relewise-product-search-result-overlay-product-list-price-text-color` | `darkgray` | Text colour for list prices in the overlay. |
| `--relewise-product-search-result-overlay-product-category-diplay-name-font-size` | `0.9em` | Font size for category names in the overlay. |
| `--relewise-product-search-result-overlay-product-category-diplay-name-font-weight` | `normal` | Font weight for category names in the overlay. |
| `--relewise-product-search-result-overlay-product-category-diplay-name-overflow` | `hidden` | Overflow behaviour for category names in the overlay. |
| `--relewise-product-search-result-overlay-product-category-diplay-name-color` | `#212427` | Text colour for category names in the overlay. |
| `--relewise-product-search-result-overlay-category-product-category-diplay-name-text-overflow` | `ellipsis` | Text overflow for category names in the overlay. |

#### Facets and filters
| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-checklist-facet-border-color` | `#eee` | Border colour for facet cards. |
| `--relewise-checklist-facet-selected-count-background-color` | `#111` | Background colour for selected facet count badges. |
| `--relewise-checklist-facet-selected-count-color` | `#fff` | Text colour for selected facet count badges. |
| `--relewise-checklist-facet-hits-color` | `gray` | Text colour for facet hit counts. |
| `--relewise-checklist-facet-hits-font-size` | `.85em` | Font size for facet hit counts. |
| `--relewise-number-range-input-height` | `2em` | Height of inputs in the number range facet. |
| `--relewise-number-range-input-width` | `100%` | Width of inputs in the number range facet. |

#### Load more and meta information
| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-load-more-text-size` | `.85em` | Font size of the “load more” button text. |
| `--relewise-load-more-text-color` | `black` | Text colour of the “load more” button. |
| `--relewise-products-shown-color` | `black` | Text colour for the “products shown” label. |
| `--relewise-products-shown-font-size` | `.85em` | Font size for the “products shown” label. |

To override one or more of these variables, apply them in your own stylesheet. For example:

```html
<style>
    :root {
        --relewise-accent-color: #ff4f4f;
        --relewise-button-text-color: #ffffff;
        --relewise-product-search-overlay-background-color: #fdfdfd;
    }
</style>
```

### Content tiles
The default `relewise-content-tile` exposes summary-specific tokens you can override to match your typography palette.

| Variable | Default | Description |
| --- | --- | --- |
| `--relewise-summary-line-height` | `1.2` | Line height for the summary text block. |
| `--relewise-summary-color` | `#666` | Text colour for the summary text block. |

## Properties to render
By default our web components will render some basic information about the product.

Set the `selectedPropertiesSettings` in the initialise function to specify which properties to render.

These properties will also be accessible when [overwriting the default template](#template-overwriting). 
```ts
initializeRelewiseUI(
    {
        ...
        selectedPropertiesSettings: {
            product: {
                displayName: true,
                ...
            },
        },
    });
```

## Filtering
If you need to filter what entities are being shown, you need to initialise RelewiseUI with the correct filter options.

Here is an example of a filter on product recommendations.
```ts
initializeRelewiseUI(
    {
        ...
        filters: {
            product: (builder) => {
                builder
                    .addProductCategoryIdFilter('ImmediateParent', ['category'])
                    .addBrandIdFilter(['brand1', 'brand2'])
                    .addProductAssortmentFilter(1);
            },
        },
    });
```
The builder is a type exposed from the [relewise-sdk-javascript](https://github.com/Relewise/relewise-sdk-javascript).

For more examples and information about filters visit the official [docs](https://docs.relewise.com/).

## Relevance Modifiers
With Relevance Modifiers you can influence the order of entities shown in search and recommendations.

Here is an example of setting up Relevance Modifiers.
```ts
initializeRelewiseUI(
    {
        ...
        relevanceModifiers: {
            product(builder) {
                builder
                    .addBrandIdRelevanceModifier('brand1', 100)
                    .addProductIdRelevanceModifier(['productId1', 'productId2'], 50);
            },
        },
    });
```
The builder is a type exposed from the [relewise-sdk-javascript](https://github.com/Relewise/relewise-sdk-javascript).

For more examples and information about relevance modifiers visit the official [docs](https://docs.relewise.com/).

## Template overwriting
It is possible to overwrite the templates used for rendering products, product categories, and content. This is done using [lit templating](https://lit.dev/docs/templates/overview/).
When the template is overwritten, the corresponding tile skips attaching default CSS styles on the tile, so your template has full control over layout and presentation.
If no custom template is provided, it will render using the default template.
Default tile images use empty alternative text when the adjacent text already names the entity; the default product tile retains a distinct variant display name when it adds information not present in the product name.

The below examples show how the default templates are written. Style the templates however you like—or swap it out for your design system equivalents.

### Product template
You can override the product template, which will expose and contain all the data configured, when initialising RelewiseUI. 
```ts
initializeRelewiseUI(
    {
        ...
        templates: {
            product: (product, { html, helpers }) => {
                return html`
                    <a class="rw-tile" href=${product.data?.Url?.value ?? ''} aria-label=${product.displayName}>
                        ${(product.data && 'ImageUrl' in product.data)
                            ? html`
                                <div class="rw-image-container">
                                    <img class="rw-object-cover" src=${product.data['ImageUrl'].value} alt="" />
                                </div>`
                            : helpers.nothing}
                        <div class="rw-information-container">
                            <h5 class="rw-display-name">${product.displayName}</h5>
                            <div class="rw-price">
                                <span>${helpers.formatPrice(product.salesPrice ?? product.listPrice)}</span>
                                ${(product.salesPrice && product.listPrice && product.listPrice !== product.salesPrice)
                                    ? html`<span class='rw-list-price'>${helpers.formatPrice(product.listPrice)}</span>`
                                    : helpers.nothing
                                }
                            </div>
                        </div>
                    </a>`;
            },
        },
    });
```


### Content template
You can override the content template the same way as product templates.

```ts
initializeRelewiseUI({
    ...
    templates: {
        content: (content, { html, helpers }) => {
            return html`
                <div class="rw-content-tile">
                    ${content.data?.ImageUrl?.value
                        ? html`
                            <div class="rw-image-container">
                                <img class="rw-object-cover" src=${content.data?.ImageUrl?.value} alt="" />
                            </div>`
                        : helpers.nothing}
                    <div class="rw-information-container">
                        <h5 class="rw-display-name">${content.displayName}</h5>
                        ${content.data?.Summary?.value
                            ? html`<p class="rw-summary">${helpers.stripHtmlClientSide(content.data?.Summary?.value)}</p>`
                            : helpers.nothing}
                    </div>
                </div>`;
        },
    },
});
```

### Category templates
Product and content category tiles can be customized independently through `templates.productCategory` and `templates.contentCategory`.

The public category tile components are:

- `<relewise-product-category-tile>` with the JavaScript property `productCategory`.
- `<relewise-content-category-tile>` with the JavaScript property `contentCategory`.

Both are registered by `useRecommendations()` and `useSearch()`. They render `Url`, `ImageUrl`, and the display name when those values are present on the supplied result. Category requests select `ImageUrl` and `Url` by default.

```ts
initializeRelewiseUI({
    ...
    templates: {
        productCategory: (category, { html }) => html`
            <a href=${category.data?.Url?.value ?? ''}>${category.displayName}</a>
        `,
        contentCategory: (category, { html }) => html`
            <a href=${category.data?.Url?.value ?? ''}>${category.displayName}</a>
        `,
    },
});
```

### Styling
Styling the provided template can be done inline, or by including a style tag containing the preferred styles.
```ts
initializeRelewiseUI(
    {
        ...
        templates: {
            product: (product, { html, helpers }) => {
                return html`
                    <style><!-- Write your styled here --></style>
                    <!-- Write your template here -->`;
            }
        }
    });
```

### Helpers
Within custom templates you have access to a `helpers` object:

- `stripHtmlClientSide(text)` – Removes any HTML markup client-side before rendering.
- `formatPrice(value)` – Formats Relewise price values using the current context (product templates only).
- `unsafeHTML` – Exports Lit’s `unsafeHTML` directive for cases where you intentionally inject markup.
- `nothing` – Exports Lit’s `nothing` sentinel for conditional rendering.

These mirror the surface exposed by `templateHelpers` inside the package.

For example, use `helpers.stripHtmlClientSide` to remove any markup from the supplied string before rendering it. This helper only runs when the component executes in a browser; server-side rendering keeps the original string.

HTML is parsed in an inert `<template>` so conversion does not load resources, run event handlers, or construct custom elements. Keep the result in normal Lit text interpolation as shown below: entity decoding can produce text resembling HTML, so do not pass the result to `unsafeHTML` or `innerHTML`.

```ts
initializeRelewiseUI({
    ...
    templates: {
        content: (content, { html, helpers }) => {
            const summary = content.data?.Summary?.value ?? '';
            return html`
                <div>
                    <p>${helpers.stripHtmlClientSide(summary)}</p>
                </div>`;
        }
    }
});
```

## Tracking
Call the useBehavioralTracking function to start tracking user behavior.
 ```ts
useBehavioralTracking();
```

This can also be done fluently when initializing relewise UI.
 ```ts
initializeRelewiseUI().useBehavioralTracking();
```
These components do not render any html but they do send behavioral tracking data to Relewise.

### Product view
This component sends a [track product view](https://docs.relewise.com/docs/developer/implementation-steps.html#_2-add-behavioral-tracking) request to Relewise.

```html
<relewise-track-product-view product-id="PRODUCT_ID"></relewise-track-product-view>
```
#### Attributes

- **product-id**:
    
    The id of the product that has been viewed.

- **variant-id** (Optional):
    
    The id of the variant that has been viewed.

### Product category view
This component sends a [track product category view](https://docs.relewise.com/docs/developer/implementation-steps.html#_2-add-behavioral-tracking) request to Relewise.

```html
<relewise-track-product-category-view id-path="ID_PATH"></relewise-track-product-category-view>
```
#### Attributes

- **id-path**:
    
    The id path of the category id.

    The path should be formatted as ids separated by a forward slash ("/").

    E.g.: "parent-category-1/child-category-2/child-category-4"

### Content view
This component sends a [track content view](https://docs.relewise.com/docs/developer/implementation-steps.html#_2-add-behavioral-tracking) request to Relewise.

```html
<relewise-track-content-view content-id="CONTENT_ID"></relewise-track-content-view>
```
#### Attributes

- **content-id**:
    
    The id of the content that has been viewed.

### Content category view
This component sends a [track content category view](https://docs.relewise.com/docs/developer/implementation-steps.html#_2-add-behavioral-tracking) request to Relewise.

```html
<relewise-track-content-category-view id-path="ID_PATH"></relewise-track-content-category-view>
```
#### Attributes

- **id-path**:
    
    The id path of the category id.

    The path should be formatted as ids separated by a forward slash ("/").

    E.g.: "parent-category-1/child-category-2/child-category-4"

### Brand view
This component sends a [track brand view](https://docs.relewise.com/docs/developer/implementation-steps.html#_2-add-behavioral-tracking) request to Relewise.

```html
<relewise-track-brand-view brand-id="BRAND_ID"></relewise-track-brand-view>
```
#### Attributes

- **brand-id**:
    
    The id of the brand that has been viewed.
