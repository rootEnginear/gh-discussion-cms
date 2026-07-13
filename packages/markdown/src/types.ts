import type {
  PublishedComment,
  PublishedPost,
  SourceContent,
  ThreadformSnapshot,
} from "@threadform/core";

export type ContentProperty = string | number | boolean | Array<string | number>;

export interface ContentRoot {
  type: "root";
  children: ContentNode[];
}

export interface ContentText {
  type: "text";
  value: string;
}

export interface ContentElement {
  type: "element";
  tagName: string;
  properties: Record<string, ContentProperty>;
  children: ContentNode[];
}

export interface InlineCodeNode {
  type: "inlineCode";
  value: string;
}

export interface CodeBlockNode {
  type: "codeBlock";
  code: string;
  language: string | null;
  meta: string | null;
}

export interface DetailsSummaryNode {
  type: "detailsSummary";
  open: boolean;
  summary: ContentNode[];
  details: ContentNode[];
}

export interface TableNode {
  type: "table";
  caption: ContentElement | null;
  head: ContentElement | null;
  body: ContentNode[];
}

export type ContentNode =
  | CodeBlockNode
  | ContentElement
  | ContentRoot
  | ContentText
  | DetailsSummaryNode
  | InlineCodeNode
  | TableNode;

export interface ParsedContent extends SourceContent {
  tree: ContentRoot;
}

export type ParsedComment = PublishedComment<ParsedContent>;
export type ParsedPost = PublishedPost<ParsedContent>;
export type ParsedSnapshot = ThreadformSnapshot<ParsedContent>;

export interface CustomElementRule {
  /** Attribute names admitted by the sanitizer for this element. */
  attributes?: string[];
}

export interface MarkdownParseOptions {
  /**
   * Explicit sanitizer extensions for custom HTML elements. Standard safe GFM
   * elements need no configuration.
   */
  customElements?: Record<string, CustomElementRule>;
}

export interface MarkdownTransformerOptions {
  /** Custom syntax admitted for Discussion post bodies. */
  posts?: MarkdownParseOptions;
  /** Custom syntax admitted for Reader-authored comments; empty by default. */
  comments?: MarkdownParseOptions;
}

export interface MarkdownTransformer {
  transformSnapshot(snapshot: ThreadformSnapshot): Promise<ParsedSnapshot>;
}

export type TreeVisitor = (node: ContentNode, parent: ContentNode | null) => void;
export type TreeMapper = (
  node: ContentNode,
  parent: ContentNode | null,
) => ContentNode | ContentNode[] | null;
