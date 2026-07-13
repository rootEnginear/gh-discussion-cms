import type { Component, Snippet } from "svelte";
export interface SvelteInlineCodeProps {
    value: string;
}
export interface SvelteCodeBlockProps {
    code: string;
    language: string | null;
    meta: string | null;
}
export interface SvelteDetailsSummaryProps {
    open: boolean;
    summary: Snippet;
    details: Snippet;
}
export interface SvelteTableProps {
    caption: Snippet;
    head: Snippet;
    body: Snippet;
}
export type ThreadformSvelteComponents = Record<string, Component<any> | undefined> & {
    inlineCode?: Component<SvelteInlineCodeProps>;
    codeBlock?: Component<SvelteCodeBlockProps>;
    detailsSummary?: Component<SvelteDetailsSummaryProps>;
    table?: Component<SvelteTableProps>;
};
//# sourceMappingURL=types.d.ts.map