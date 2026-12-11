import { assert } from '@esm-bundle/chai';
import { DataValueFactory, FilterBuilder, PersonalContentRecommendationBuilder, RelevanceModifierBuilder } from '@relewise/client';
import { getRelewiseContextSettings, getSelectedContentProperties, initializeRelewiseUI } from '../src';
import { getContentRecommendationBuilderWithDefaults } from '../src/builders/contentRecommendationBuilder';
import { mockRelewiseOptions } from './util/mockRelewiseUIOptions';

suite('contentRecommendationBuilder', () => {
    const displayedAtLocation = 'web-components-tests';

    test('getContentRecommendationBuilderWithDefaults returns builder with defaults if no selectedPropertiesSettings provided', async() => {
        const mockedRelewiseOptions = mockRelewiseOptions();
        mockedRelewiseOptions.selectedPropertiesSettings = undefined!;
        initializeRelewiseUI(mockedRelewiseOptions);

        const expected = new PersonalContentRecommendationBuilder(await getRelewiseContextSettings(displayedAtLocation))
            .setSelectedContentProperties(getSelectedContentProperties(mockedRelewiseOptions))
            .build();

        const result = (await getContentRecommendationBuilderWithDefaults<PersonalContentRecommendationBuilder>(
            options => new PersonalContentRecommendationBuilder(options),
            displayedAtLocation,
        )).build();

        assert.deepEqual(expected.settings.selectedContentProperties, result.settings.selectedContentProperties);
    });

    test('getContentRecommendationBuilderWithDefaults returns builder with options from initializeRelewiseUI', async() => {
        const mockedRelewiseOptions = mockRelewiseOptions();
        mockedRelewiseOptions.selectedPropertiesSettings = {
            ...mockedRelewiseOptions.selectedPropertiesSettings,
            content: {
                displayName: true,
                dataKeys: ['CustomKey'],
            },
        };
        initializeRelewiseUI(mockedRelewiseOptions);

        const expected = new PersonalContentRecommendationBuilder(await getRelewiseContextSettings(displayedAtLocation))
            .setSelectedContentProperties(getSelectedContentProperties(mockedRelewiseOptions))
            .build();

        const result = (await getContentRecommendationBuilderWithDefaults<PersonalContentRecommendationBuilder>(
            options => new PersonalContentRecommendationBuilder(options),
            displayedAtLocation,
        )).build();

        assert.deepEqual(expected.settings.selectedContentProperties, result.settings.selectedContentProperties);
    });

    test('applies content filters and relevance modifiers before targeted configuration without invoking product callbacks', async() => {
        const options = mockRelewiseOptions();
        const globalFilters = (builder: FilterBuilder) => {
            builder.addContentDataFilter('ShopifyDomain', condition => condition.addEqualsCondition(DataValueFactory.string('store.myshopify.com')));
        };
        const targetedFilters = (builder: FilterBuilder) => {
            builder.addContentDataFilter('Type', condition => condition.addEqualsCondition(DataValueFactory.string('Article')));
        };
        const globalModifiers = (builder: RelevanceModifierBuilder) => {
            builder.addContentRecentlyViewedByUserRelevanceModifier(new Date('2026-01-01T00:00:00Z'), 1, 0.5);
        };
        const targetedModifiers = (builder: RelevanceModifierBuilder) => {
            builder.addContentRecentlyViewedByUserRelevanceModifier(new Date('2026-02-01T00:00:00Z'), 1, 0.25);
        };
        options.filters = {
            content: globalFilters,
            product: () => assert.fail('Content recommendations must not invoke product filters'),
        };
        options.relevanceModifiers = {
            content: globalModifiers,
            product: () => assert.fail('Content recommendations must not invoke product relevance modifiers'),
        };
        options.targets = {
            recommendationTargets: configurations => configurations.add({
                target: 'articles',
                configuration: {
                    filters: targetedFilters,
                    relevanceModifiers: targetedModifiers,
                },
            }),
        };
        initializeRelewiseUI(options);

        const request = (await getContentRecommendationBuilderWithDefaults(
            settings => new PersonalContentRecommendationBuilder(settings),
            displayedAtLocation,
            'articles',
        )).build();
        const expected = new PersonalContentRecommendationBuilder(await getRelewiseContextSettings(displayedAtLocation))
            .filters(globalFilters)
            .filters(targetedFilters)
            .relevanceModifiers(globalModifiers)
            .relevanceModifiers(targetedModifiers)
            .build();

        assert.deepEqual(request.filters, expected.filters);
        assert.deepEqual(request.relevanceModifiers, expected.relevanceModifiers);
    });
});
