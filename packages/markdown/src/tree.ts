import type {
  ContentElement,
  ContentNode,
  ContentRoot,
  TreeMapper,
  TreeVisitor,
} from "./types.js";

function childGroups(node: ContentNode): ContentNode[][] {
  switch (node.type) {
    case "root":
    case "element":
      return [node.children];
    case "detailsSummary":
      return [node.summary, node.details];
    case "table":
      return [
        node.caption ? [node.caption] : [],
        node.head ? [node.head] : [],
        node.body,
      ];
    default:
      return [];
  }
}

export function walkTree(tree: ContentRoot, visitor: TreeVisitor): void {
  const visit = (node: ContentNode, parent: ContentNode | null): void => {
    visitor(node, parent);
    for (const group of childGroups(node)) {
      for (const child of group) visit(child, node);
    }
  };
  visit(tree, null);
}

function mapChildren(
  children: ContentNode[],
  parent: ContentNode,
  mapper: TreeMapper,
): ContentNode[] {
  return children.flatMap((child) => {
    const mapped = mapNode(child, parent, mapper);
    return mapped ? (Array.isArray(mapped) ? mapped : [mapped]) : [];
  });
}

function mapNode(
  input: ContentNode,
  parent: ContentNode | null,
  mapper: TreeMapper,
): ContentNode | ContentNode[] | null {
  let node: ContentNode;
  switch (input.type) {
    case "root":
    case "element":
      node = { ...input, children: mapChildren(input.children, input, mapper) };
      break;
    case "detailsSummary":
      node = {
        ...input,
        summary: mapChildren(input.summary, input, mapper),
        details: mapChildren(input.details, input, mapper),
      };
      break;
    case "table": {
      const caption = input.caption
        ? mapNode(input.caption, input, mapper)
        : null;
      const head = input.head ? mapNode(input.head, input, mapper) : null;
      node = {
        ...input,
        caption:
          caption && !Array.isArray(caption) && caption.type === "element"
            ? (caption as ContentElement)
            : null,
        head:
          head && !Array.isArray(head) && head.type === "element"
            ? (head as ContentElement)
            : null,
        body: mapChildren(input.body, input, mapper),
      };
      break;
    }
    default:
      node = { ...input };
  }
  return mapper(node, parent);
}

export function mapTree(tree: ContentRoot, mapper: TreeMapper): ContentRoot {
  const mapped = mapNode(tree, null, mapper);
  if (!mapped || Array.isArray(mapped) || mapped.type !== "root") {
    throw new TypeError("The root mapper must return one ContentRoot.");
  }
  return mapped;
}

export function toPlainText(tree: ContentRoot): string {
  const parts: string[] = [];
  walkTree(tree, (node) => {
    if (node.type === "text") parts.push(node.value);
    if (node.type === "inlineCode") parts.push(node.value);
    if (node.type === "codeBlock") parts.push(node.code);
    if (
      node.type === "element" &&
      ["p", "li", "blockquote", "h1", "h2", "h3", "h4", "h5", "h6"].includes(
        node.tagName,
      )
    ) {
      parts.push("\n");
    }
  });
  return parts.join(" ").replace(/[ \t]*\n[ \t]*/gu, "\n").replace(/ {2,}/gu, " ").trim();
}
