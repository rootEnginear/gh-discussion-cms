import type { Element, Root as HastRoot } from "hast";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema, type Options as Schema } from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import type {
  CodeBlockNode,
  ContentElement,
  ContentNode,
  ContentProperty,
  ContentRoot,
  MarkdownParseOptions,
} from "./types.js";

function addCodeMetadata() {
  return (tree: unknown): void => {
    const visit = (node: unknown): void => {
      if (!node || typeof node !== "object") return;
      const value = node as {
        type?: string;
        meta?: string | null;
        data?: { hProperties?: Record<string, unknown> };
        children?: unknown[];
      };
      if (value.type === "code" && value.meta) {
        value.data ??= {};
        value.data.hProperties = {
          ...value.data.hProperties,
          dataMeta: value.meta,
        };
      }
      value.children?.forEach(visit);
    };
    visit(tree);
  };
}

function sanitizerSchema(options: MarkdownParseOptions): Schema {
  const tagNames = new Set(defaultSchema.tagNames ?? []);
  tagNames.add("details");
  tagNames.add("summary");
  const attributes: NonNullable<Schema["attributes"]> = {
    ...defaultSchema.attributes,
    code: [...(defaultSchema.attributes?.code ?? []), "dataMeta"],
    details: [...(defaultSchema.attributes?.details ?? []), "open"],
  };

  for (const [tagName, rule] of Object.entries(options.customElements ?? {})) {
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/u.test(tagName)) {
      throw new TypeError(`Custom element ${JSON.stringify(tagName)} must contain a hyphen.`);
    }
    tagNames.add(tagName);
    attributes[tagName] = rule.attributes ?? [];
  }

  return {
    ...defaultSchema,
    tagNames: [...tagNames],
    attributes,
  };
}

function propertyValue(value: unknown): ContentProperty | null {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    const values = value.filter(
      (item): item is string | number => typeof item === "string" || typeof item === "number",
    );
    return values;
  }
  return null;
}

function properties(element: Element): Record<string, ContentProperty> {
  return Object.fromEntries(
    Object.entries(element.properties).flatMap(([key, value]) => {
      const normalized = propertyValue(value);
      return normalized === null ? [] : [[key, normalized]];
    }),
  );
}

function textValue(node: Element): string {
  const read = (child: Element["children"][number]): string => {
    if (child.type === "text") return child.value;
    if (child.type === "element") return child.children.map(read).join("");
    return "";
  };
  return node.children.map(read).join("");
}

function codeBlock(element: Element): CodeBlockNode | null {
  if (element.tagName !== "pre") return null;
  const code = element.children.find(
    (child): child is Element => child.type === "element" && child.tagName === "code",
  );
  if (!code) return null;
  const classes = Array.isArray(code.properties.className)
    ? code.properties.className.map(String)
    : typeof code.properties.className === "string"
      ? [code.properties.className]
      : [];
  const languageClass = classes.find((name) => name.startsWith("language-"));
  const meta = code.properties.dataMeta;
  return {
    type: "codeBlock",
    code: textValue(code).replace(/\n$/u, ""),
    language: languageClass ? languageClass.slice("language-".length) : null,
    meta: typeof meta === "string" ? meta : null,
  };
}

function convertElement(element: Element): ContentNode {
  const block = codeBlock(element);
  if (block) return block;
  if (element.tagName === "code") {
    return { type: "inlineCode", value: textValue(element) };
  }
  if (element.tagName === "details") {
    const summaryIndex = element.children.findIndex(
      (child) => child.type === "element" && child.tagName === "summary",
    );
    const summary = summaryIndex >= 0 ? element.children[summaryIndex] : null;
    return {
      type: "detailsSummary",
      open: element.properties.open === true || element.properties.open === "",
      summary:
        summary?.type === "element" ? summary.children.flatMap(convertNode) : [],
      details: element.children.flatMap((child, index) =>
        index === summaryIndex ? [] : convertNode(child),
      ),
    };
  }
  if (element.tagName === "table") {
    const children = element.children.flatMap(convertNode);
    const caption = children.find(
      (child): child is ContentElement => child.type === "element" && child.tagName === "caption",
    );
    const head = children.find(
      (child): child is ContentElement => child.type === "element" && child.tagName === "thead",
    );
    return {
      type: "table",
      caption: caption ?? null,
      head: head ?? null,
      body: children.filter((child) => child !== caption && child !== head),
    };
  }
  return {
    type: "element",
    tagName: element.tagName,
    properties: properties(element),
    children: element.children.flatMap(convertNode),
  };
}

function convertNode(node: HastRoot["children"][number]): ContentNode[] {
  if (node.type === "text") return [{ type: "text", value: node.value }];
  if (node.type === "element") return [convertElement(node)];
  return [];
}

export async function parseMarkdown(
  markdown: string,
  options: MarkdownParseOptions = {},
): Promise<ContentRoot> {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(addCodeMetadata)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSanitize, sanitizerSchema(options));
  const parsed = processor.parse(markdown);
  const tree = (await processor.run(parsed)) as HastRoot;
  return { type: "root", children: tree.children.flatMap(convertNode) };
}
