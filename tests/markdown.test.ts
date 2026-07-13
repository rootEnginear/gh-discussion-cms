import { describe, expect, it } from "vitest";
import {
  createMarkdownTransformer,
  mapTree,
  parseMarkdown,
  toPlainText,
  walkTree,
  type ContentNode,
} from "../packages/markdown/src/index.js";
import type { ThreadformSnapshot } from "../packages/core/src/index.js";

const richMarkdown = `
# Heading

Inline \`const value = 1\`.

\`\`\`ts title="demo.ts"
const answer = 42
\`\`\`

<details open><summary>More</summary>Safe details.</details>

| Name | Value |
| --- | ---: |
| answer | 42 |

<script>alert('nope')</script>
`;

describe("parseMarkdown", () => {
  it("creates sanitized semantic nodes for rich GFM", async () => {
    const tree = await parseMarkdown(richMarkdown);
    const types: string[] = [];
    walkTree(tree, (node) => types.push(node.type));
    expect(types).toContain("inlineCode");
    expect(types).toContain("codeBlock");
    expect(types).toContain("detailsSummary");
    expect(types).toContain("table");
    const block = tree.children.find((node) => node.type === "codeBlock");
    expect(block).toMatchObject({ language: "ts", meta: 'title="demo.ts"' });
    expect(JSON.stringify(tree)).not.toContain("script");
  });

  it("admits custom elements only through an explicit sanitizer extension", async () => {
    const markdown = '<notice-box tone="kind" onclick="bad()">Hello</notice-box>';
    const defaultTree = await parseMarkdown(markdown);
    expect(JSON.stringify(defaultTree)).not.toContain("notice-box");

    const customTree = await parseMarkdown(markdown, {
      customElements: { "notice-box": { attributes: ["tone"] } },
    });
    expect(JSON.stringify(customTree)).toContain("notice-box");
    expect(JSON.stringify(customTree)).toContain("tone");
    expect(JSON.stringify(customTree)).not.toContain("onclick");
  });

  it("walks, maps, and extracts text without a framework", async () => {
    const tree = await parseMarkdown("Hello **world**");
    let visits = 0;
    walkTree(tree, () => visits++);
    const mapped = mapTree(tree, (node): ContentNode =>
      node.type === "text" ? { ...node, value: node.value.toUpperCase() } : node,
    );
    expect(visits).toBeGreaterThan(2);
    expect(toPlainText(mapped)).toBe("HELLO WORLD");
  });
});

describe("createMarkdownTransformer", () => {
  it("does not inherit post custom elements into Reader comments", async () => {
    const content = {
      markdown: "<notice-box>Notice</notice-box>",
      githubHtml: "<notice-box>Notice</notice-box>",
    };
    const snapshot: ThreadformSnapshot = {
      generatedAt: "2025-01-01T00:00:00Z",
      repository: "acme/blog",
      diagnostics: [],
      posts: [
        {
          id: "post",
          slug: "post",
          title: "Post",
          url: "https://github.com/post",
          author: null,
          category: { id: "cat", name: "General", slug: "general", isAnswerable: false },
          labels: [],
          topics: [],
          content,
          datePublished: "2025-01-01T00:00:00Z",
          dateModified: "2025-01-01T00:00:00Z",
          isClosed: false,
          isLocked: false,
          reactions: [],
          upvoteCount: 0,
          poll: null,
          comments: [
            {
              id: "comment",
              url: "https://github.com/comment",
              author: null,
              content,
              createdAt: "2025-01-01T01:00:00Z",
              modifiedAt: "2025-01-01T01:00:00Z",
              isAnswer: false,
              reactions: [],
              upvoteCount: 0,
              replies: [],
            },
          ],
        },
      ],
    };
    const parsed = await createMarkdownTransformer({
      posts: { customElements: { "notice-box": {} } },
    }).transformSnapshot(snapshot);
    expect(JSON.stringify(parsed.posts[0]!.content.tree)).toContain("notice-box");
    expect(JSON.stringify(parsed.posts[0]!.comments[0]!.content.tree)).not.toContain(
      "notice-box",
    );
  });
});
