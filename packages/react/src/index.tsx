import {
  Fragment,
  createElement,
  type ComponentType,
  type ElementType,
  type ReactNode,
} from "react";
import type {
  CodeBlockNode,
  ContentNode,
  ContentProperty,
  ContentRoot,
} from "@threadform/markdown";

export interface ReactInlineCodeProps {
  value: string;
}

export interface ReactCodeBlockProps extends Omit<CodeBlockNode, "type"> {}

export interface ReactDetailsSummaryProps {
  summary: ReactNode;
  details: ReactNode;
  open: boolean;
}

export interface ReactTableProps {
  caption: ReactNode;
  head: ReactNode;
  body: ReactNode;
}

export type ThreadformReactComponents = Record<
  string,
  ElementType | ComponentType<Record<string, unknown>> | undefined
> & {
  inlineCode?: ComponentType<ReactInlineCodeProps>;
  codeBlock?: ComponentType<ReactCodeBlockProps>;
  detailsSummary?: ComponentType<ReactDetailsSummaryProps>;
  table?: ComponentType<ReactTableProps>;
};

export interface ReactRenderOptions {
  components?: ThreadformReactComponents;
}

function props(properties: Record<string, ContentProperty>): Record<string, unknown> {
  return { ...properties };
}

export function renderContent(
  tree: ContentRoot,
  options: ReactRenderOptions = {},
): ReactNode {
  const components = options.components ?? {};

  const renderNodes = (nodes: ContentNode[], path: string): ReactNode[] =>
    nodes.map((node, index) => renderNode(node, `${path}.${index}`));

  const renderNode = (node: ContentNode, key: string): ReactNode => {
    switch (node.type) {
      case "root":
        return createElement(Fragment, { key }, renderNodes(node.children, key));
      case "text":
        return node.value;
      case "inlineCode": {
        const Component = components.inlineCode ?? "code";
        return createElement(Component, { key, value: node.value }, node.value);
      }
      case "codeBlock": {
        if (components.codeBlock) {
          return createElement(components.codeBlock, {
            key,
            code: node.code,
            language: node.language,
            meta: node.meta,
          });
        }
        return createElement(
          "pre",
          { key },
          createElement(
            "code",
            {
              className: node.language ? `language-${node.language}` : undefined,
              "data-meta": node.meta ?? undefined,
            },
            node.code,
          ),
        );
      }
      case "detailsSummary": {
        const summary = renderNodes(node.summary, `${key}.summary`);
        const details = renderNodes(node.details, `${key}.details`);
        if (components.detailsSummary) {
          return createElement(components.detailsSummary, {
            key,
            summary,
            details,
            open: node.open,
          });
        }
        return createElement(
          "details",
          { key, open: node.open || undefined },
          createElement("summary", null, summary),
          details,
        );
      }
      case "table": {
        const caption = node.caption ? renderNode(node.caption, `${key}.caption`) : null;
        const head = node.head ? renderNode(node.head, `${key}.head`) : null;
        const body = renderNodes(node.body, `${key}.body`);
        if (components.table) {
          return createElement(components.table, { key, caption, head, body });
        }
        return createElement("table", { key }, caption, head, body);
      }
      case "element": {
        const Component = components[node.tagName] ?? node.tagName;
        return createElement(
          Component,
          { key, ...props(node.properties) },
          renderNodes(node.children, key),
        );
      }
    }
  };

  return renderNode(tree, "threadform");
}
