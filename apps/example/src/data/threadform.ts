import { createThreadform, type ThreadformSnapshot } from "@threadform/core";
import { createMarkdownTransformer } from "@threadform/markdown";

const demoSnapshot = {
  generatedAt: "2026-07-14T00:00:00.000Z",
  repository: "rootEnginear/threadform",
  diagnostics: [],
  posts: [
    {
      id: "demo-discussion-1",
      slug: "github-discussions-into-a-blog",
      title: "Turning GitHub Discussions into a blog without inventing another CMS",
      url: "https://github.com/rootEnginear/threadform/discussions",
      author: {
        login: "rootEnginear",
        displayName: "rootEnginear",
        avatarUrl: "https://github.com/rootEnginear.png",
        profileUrl: "https://github.com/rootEnginear",
      },
      category: {
        id: "demo-category-notes",
        name: "Project notes",
        slug: "project-notes",
        isAnswerable: false,
      },
      labels: ["cms:state:published", "cms:topic:architecture", "cms:topic:github"],
      topics: ["architecture", "github"],
      content: {
        markdown: `
Threadform treats a GitHub Discussion as the source and gives the Dev one typed snapshot. The blog itself stays read-only; Readers return to GitHub to participate.

<threadform-note tone="plain">This callout is a post-only custom element admitted by the Markdown sanitizer and mapped by the Astro adapter.</threadform-note>

<details><summary>Why a snapshot?</summary>

Static builds keep credentials off the public site. An SSR host can cache the same result explicitly.

</details>

| GitHub owns | Threadform adds |
| --- | --- |
| identity and moderation | normalization and validation |
| comments and reactions | framework-neutral content |
| categories and labels | stable URLs and build snapshots |

Inline code like \`fetchSnapshot()\` stays lightweight, while fenced blocks receive language and metadata:

\`\`\`ts title="threadform.ts"
const snapshot = await createThreadform({
  repository: "owner/repo",
  token: process.env.GITHUB_TOKEN!,
}).fetchSnapshot()
\`\`\`
`,
        githubHtml: "<p>Demo GitHub-rendered HTML.</p>",
      },
      datePublished: "2026-07-14T00:00:00.000Z",
      dateModified: "2026-07-14T00:00:00.000Z",
      isClosed: false,
      isLocked: false,
      reactions: [
        { kind: "HEART", count: 8 },
        { kind: "ROCKET", count: 5 },
      ],
      upvoteCount: 4,
      comments: [
        {
          id: "demo-comment-1",
          url: "https://github.com/rootEnginear/threadform/discussions",
          author: {
            login: "octocat",
            displayName: "The Octocat",
            avatarUrl: "https://github.com/octocat.png",
            profileUrl: "https://github.com/octocat",
          },
          content: {
            markdown: "Does the adapter own the surrounding container?",
            githubHtml: "<p>Does the adapter own the surrounding container?</p>",
          },
          createdAt: "2026-07-14T01:00:00.000Z",
          modifiedAt: "2026-07-14T01:00:00.000Z",
          isAnswer: false,
          reactions: [{ kind: "EYES", count: 2 }],
          upvoteCount: 1,
          replies: [
            {
              id: "demo-reply-1",
              url: "https://github.com/rootEnginear/threadform/discussions",
              author: {
                login: "rootEnginear",
                displayName: "rootEnginear",
                avatarUrl: "https://github.com/rootEnginear.png",
                profileUrl: "https://github.com/rootEnginear",
              },
              content: {
                markdown: "No. Render the fragment inside any container you want.",
                githubHtml: "<p>No. Render the fragment inside any container you want.</p>",
              },
              createdAt: "2026-07-14T01:15:00.000Z",
              modifiedAt: "2026-07-14T01:15:00.000Z",
              isAnswer: true,
              reactions: [{ kind: "THUMBS_UP", count: 3 }],
              upvoteCount: 2,
              replies: [],
            },
          ],
        },
        {
          id: "demo-comment-deleted",
          url: "https://github.com/rootEnginear/threadform/discussions",
          author: null,
          content: {
            markdown: "The nullable Author fallback works too.",
            githubHtml: "<p>The nullable Author fallback works too.</p>",
          },
          createdAt: "2026-07-14T02:00:00.000Z",
          modifiedAt: "2026-07-14T02:00:00.000Z",
          isAnswer: false,
          reactions: [],
          upvoteCount: 0,
          replies: [],
        },
      ],
      poll: {
        id: "demo-poll",
        question: "Which adapter would you try first?",
        totalVoteCount: 12,
        options: [
          { id: "poll-svelte", text: "Svelte", voteCount: 6 },
          { id: "poll-astro", text: "Astro", voteCount: 3 },
          { id: "poll-react", text: "React", voteCount: 2 },
          { id: "poll-vue", text: "Vue", voteCount: 1 },
        ],
      },
    },
  ],
} satisfies ThreadformSnapshot;

const token = process.env.THREADFORM_GITHUB_TOKEN ?? process.env.GITHUB_TOKEN;
const sourceSnapshot = token
  ? await createThreadform({
      repository: process.env.THREADFORM_REPOSITORY ?? "rootEnginear/threadform",
      token,
      validation: "omit-invalid",
    }).fetchSnapshot()
  : demoSnapshot;

const markdown = createMarkdownTransformer({
  posts: {
    customElements: {
      "threadform-note": { attributes: ["tone"] },
    },
  },
});

export const snapshot = await markdown.transformSnapshot(sourceSnapshot);
export const usingDemoSnapshot = !token;
