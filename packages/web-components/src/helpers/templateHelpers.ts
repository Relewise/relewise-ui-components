import { DefaultTreeAdapterTypes, parseFragment } from 'parse5';

export type StringTransformationResult<T> = T extends string ? string : T;

function textContent(node: DefaultTreeAdapterTypes.Node): string {
    if ('value' in node) {
        return node.value;
    }

    return 'childNodes' in node ? node.childNodes.map(textContent).join('') : '';
}

export function stripHtmlClientSide<T>(value: T): StringTransformationResult<T> {
    if (typeof value !== 'string') {
        return value as StringTransformationResult<T>;
    }

    if (typeof document !== 'undefined') {
        // Parse into plain objects so untrusted markup never reaches a DOM sink.
        return textContent(parseFragment(value, { scriptingEnabled: false })) as StringTransformationResult<T>;
    }

    console.error('Relewise web component: stripHtmlClientSide can only be executed in a browser environment. Returning the raw string.');
    return value as StringTransformationResult<T>;
}

export const templateHelpers = {
    stripHtmlClientSide,
};

export type TemplateHelpers = typeof templateHelpers;
