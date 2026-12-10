import { css } from 'lit';

// Shared by the product and content recommendation bases; no slider runtime is needed.
export const recommendationSliderStyles = css`
    :host([slider]) {
        min-width: 0;
        grid-auto-rows: auto;
    }

    :host([slider]) .rw-recommendation-grid {
        --_slider-columns: var(--relewise-recommendation-grid-columns, 4);
        --_slider-gap: var(--relewise-recommendation-grid-gap, 1em);
        grid-template-columns: none;
        grid-auto-flow: column;
        grid-auto-columns: calc((100% - (var(--_slider-columns) - 1) * var(--_slider-gap)) / var(--_slider-columns));
        gap: var(--_slider-gap);
        min-width: 0;
        overflow-x: auto;
        scroll-snap-type: x mandatory;
        scroll-behavior: smooth;
    }

    :host([slider]) .rw-recommendation-grid > * {
        min-width: 0;
        scroll-snap-align: start;
    }

    @media (max-width: 768px) {
        :host([slider]) .rw-recommendation-grid {
            --_slider-columns: calc(var(--relewise-recommendation-grid-mobile-columns, 2) + 0.35);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        :host([slider]) .rw-recommendation-grid {
            scroll-behavior: auto;
        }
    }

    @supports selector(::scroll-button(*)) {
        :host([slider][slider-controls]) .rw-recommendation-grid {
            scrollbar-width: none;
        }

        :host([slider][slider-controls]) .rw-recommendation-layout {
            position: relative;
            padding-block-end: 3.25rem;
        }

        :host([slider][slider-controls]) .rw-recommendation-grid::scroll-button(*) {
            position: absolute;
            z-index: 1;
            inset-block-end: 0;
            padding: 0;
            border: 0;
            border-radius: 50%;
            inline-size: 2.75rem;
            block-size: 2.75rem;
            background-color: var(--relewise-recommendation-slider-control-background, white);
            background-image:
                linear-gradient(var(--_slider-chevron-upper), transparent 40%, currentColor 40% 60%, transparent 60%),
                linear-gradient(var(--_slider-chevron-lower), transparent 40%, currentColor 40% 60%, transparent 60%);
            background-size: 0.5rem 0.5rem;
            background-position: center calc(50% - 0.25rem), center calc(50% + 0.25rem);
            background-repeat: no-repeat;
            box-shadow: 0 2px 8px rgb(0 0 0 / 12%);
            color: var(--relewise-recommendation-slider-control-color, #212427);
            cursor: pointer;
        }

        :host([slider][slider-controls]) .rw-recommendation-grid::scroll-button(inline-start) {
            content: '' / var(--relewise-recommendation-slider-previous-label, 'Previous recommendations');
            --_slider-chevron-upper: 135deg;
            --_slider-chevron-lower: 45deg;
            inset-inline-start: 0;
        }

        :host([slider][slider-controls]) .rw-recommendation-grid::scroll-button(inline-end) {
            content: '' / var(--relewise-recommendation-slider-next-label, 'Next recommendations');
            --_slider-chevron-upper: 45deg;
            --_slider-chevron-lower: 135deg;
            inset-inline-end: 0;
        }

        :host([slider][slider-controls]) .rw-recommendation-grid::scroll-button(*):disabled {
            opacity: 0.35;
            cursor: default;
        }

        :host([slider][slider-controls]) .rw-recommendation-grid::scroll-button(*):hover:enabled {
            background-color: var(--relewise-recommendation-slider-control-hover-background, #e5e7eb);
        }

        :host([slider][slider-controls]) .rw-recommendation-grid::scroll-button(*):focus-visible {
            outline: 2px solid currentColor;
            outline-offset: 2px;
        }

        :host([slider][slider-controls]) .rw-recommendation-grid:dir(rtl)::scroll-button(inline-start) {
            --_slider-chevron-upper: 45deg;
            --_slider-chevron-lower: 135deg;
        }

        :host([slider][slider-controls]) .rw-recommendation-grid:dir(rtl)::scroll-button(inline-end) {
            --_slider-chevron-upper: 135deg;
            --_slider-chevron-lower: 45deg;
        }

        @supports (anchor-name: --rw-recommendation-slider) and (anchor-scope: --rw-recommendation-slider) {
            :host([slider][slider-controls]) .rw-recommendation-layout {
                anchor-scope: --rw-recommendation-slider;
                padding-block-end: 0;
            }

            :host([slider][slider-controls]) .rw-recommendation-grid {
                anchor-name: --rw-recommendation-slider;
            }

            :host([slider][slider-controls]) .rw-recommendation-grid::scroll-button(*) {
                inset-block-start: anchor(--rw-recommendation-slider center);
                inset-block-end: auto;
                translate: 0 -50%;
            }

            :host([slider][slider-controls]) .rw-recommendation-grid::scroll-button(inline-start) {
                inset-inline-start: 0.5rem;
            }

            :host([slider][slider-controls]) .rw-recommendation-grid::scroll-button(inline-end) {
                inset-inline-end: 0.5rem;
            }
        }

        @media (max-width: 768px) {
            :host([slider][slider-controls]) .rw-recommendation-layout {
                padding-block-end: 0;
            }

            :host([slider][slider-controls]) .rw-recommendation-grid::scroll-button(*) {
                content: none;
            }
        }
    }

    @supports (scroll-marker-group: after) {
        :host([slider][slider-markers]) .rw-recommendation-grid {
            scroll-marker-group: after;
            scrollbar-width: none;
        }

        :host([slider][slider-markers]) .rw-recommendation-grid::scroll-marker-group {
            display: flex;
            /* Native size containment prevents the dots from giving the group a height. */
            min-block-size: 0.75rem;
            flex-wrap: wrap;
            justify-content: center;
            gap: 0.5rem;
            padding: 0.25rem;
        }

        :host([slider][slider-markers]) .rw-recommendation-grid > *::scroll-marker {
            content: '';
            inline-size: 0.75rem;
            block-size: 0.75rem;
            border-radius: 50%;
            background: var(--relewise-recommendation-slider-control-color, #212427);
            opacity: 0.35;
        }

        :host([slider][slider-markers]) .rw-recommendation-grid > *::scroll-marker:target-current {
            opacity: 1;
        }

        :host([slider][slider-markers]) .rw-recommendation-grid > *::scroll-marker:focus-visible {
            outline: 2px solid currentColor;
            outline-offset: 2px;
        }
    }
`;
