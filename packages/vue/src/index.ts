import { Fragment, h, type Component, type VNodeChild } from "vue";
import type {
  CodeBlockNode,
  ContentNode,
  ContentRoot,
} from "@threadform/markdown";

export interface VueInlineCodeProps { value: string }
export interface VueCodeBlockProps extends Omit<CodeBlockNode, "type"> {}
export interface VueDetailsSummaryProps {
  summary: VNodeChild;
  details: VNodeChild;
  open: boolean;
}
export interface VueTableProps {
  caption: VNodeChild;
  head: VNodeChild;
  body: VNodeChild;
}

export type ThreadformVueComponents = Record<string, Component | string | undefined> & {
  inlineCode?: Component;
  codeBlock?: Component;
  detailsSummary?: Component;
  table?: Component;
};

export interface VueRenderOptions { components?: ThreadformVueComponents }

export function renderContent(
  tree: ContentRoot,
  options: VueRenderOptions = {},
): VNodeChild {
  const components = options.components ?? {};
  const renderNodes = (nodes: ContentNode[], path: string): VNodeChild[] =>
    nodes.map((node, index) => renderNode(node, `${path}.${index}`));

  const renderNode = (node: ContentNode, key: string): VNodeChild => {
    switch (node.type) {
      case "root":
        return h(Fragment, { key }, renderNodes(node.children, key));
      case "text":
        return node.value;
      case "inlineCode": {
        const component = components.inlineCode;
        return component
          ? h(component, { key, value: node.value })
          : h("code", { key }, node.value);
      }
      case "codeBlock": {
        const component = components.codeBlock;
        return component
          ? h(component, { key, code: node.code, language: node.language, meta: node.meta })
          : h("pre", { key }, [
              h(
                "code",
                {
                  class: node.language ? `language-${node.language}` : undefined,
                  "data-meta": node.meta ?? undefined,
                },
                node.code,
              ),
            ]);
      }
      case "detailsSummary": {
        const summary = renderNodes(node.summary, `${key}.summary`);
        const details = renderNodes(node.details, `${key}.details`);
        const component = components.detailsSummary;
        return component
          ? h(component, { key, summary, details, open: node.open })
          : h("details", { key, open: node.open || undefined }, [
              h("summary", null, summary),
              ...details,
            ]);
      }
      case "table": {
        const caption = node.caption ? renderNode(node.caption, `${key}.caption`) : null;
        const head = node.head ? renderNode(node.head, `${key}.head`) : null;
        const body = renderNodes(node.body, `${key}.body`);
        const component = components.table;
        return component
          ? h(component, { key, caption, head, body })
          : h("table", { key }, [caption, head, ...body]);
      }
      case "element": {
        const component = components[node.tagName] ?? node.tagName;
        const children = renderNodes(node.children, key);
        return typeof component === "string"
          ? h(component, { key, ...node.properties }, children)
          : h(component, { key, ...node.properties }, { default: () => children });
      }
    }
  };

  return renderNode(tree, "threadform");
}
