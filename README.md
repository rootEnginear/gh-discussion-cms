# Threadform

Turn GitHub Discussions into typed content.

Threadform is a build-time transformer, not a second CMS. GitHub remains authoritative for authorship, dates, categories, labels, moderation, comments, polls, reactions, and upvotes. Threadform fetches one complete, JSON-serializable snapshot that a Dev can cache, reshape, and render in any frontend.

> Threadform is licensed under the [MIT License](./LICENSE).

## Packages

| Package | Responsibility |
| --- | --- |
| `@threadform/core` | Fetch, paginate, validate, normalize, sort, and expose helpers |
| `@threadform/markdown` | Parse raw Markdown into a sanitized serializable tree |
| `@threadform/react` | Render one tree as native React nodes |
| `@threadform/vue` | Render one tree as native Vue nodes |
| `@threadform/svelte` | Render one tree with Svelte 5 components and snippets |
| `@threadform/astro` | Render one tree with Astro components and slots |

Adapters render fragments only. They do not fetch, cache, create routes, add a container, style content, render comments or polls, or ship client-side state.

## Authoring contract

1. Open a GitHub Discussion. There is no separate Threadform draft state.
2. End its title with a stable explicit slug: `A readable title [stable-slug]`.
3. Choose a native Discussion category.
4. Optionally add topic labels such as `cms:topic:typescript`.
5. Add `cms:state:published` when it should enter the next snapshot.

Removing the Publish Label removes the post from the next build. Closing or locking a Discussion does not unpublish it. By default malformed and duplicate slugs are collected and fail the build together; `validation: "omit-invalid"` keeps valid posts and returns diagnostics instead. Every duplicate conflict is omitted.

## Fetch one complete snapshot

```ts
import { createThreadform } from "@threadform/core"

const threadform = createThreadform({
  repository: "owner/repository",
  token: process.env.GITHUB_TOKEN!,
  publishLabel: "cms:state:published",
  topicLabelPrefix: "cms:topic:", // false disables derived topics
  validation: "strict",
})

const snapshot = await threadform.fetchSnapshot()
```

`fetchSnapshot()` always performs fresh GitHub I/O. It does not cache. A static build naturally keeps the returned object for that build; an SSR host must cache or persist it using the host framework. The default safety limits are:

```ts
limits: {
  graphqlPointsPerBuild: 100,
  publishedPosts: 100,
  sourceCommentsPerPost: 250,
}
```

Reaching a limit fails rather than returning a partial snapshot. Posts are newest-first by Published Date. Comments and replies are chronological within their sibling group. Both comparators can be replaced in `sort`.

The snapshot includes raw Markdown and GitHub-rendered HTML, nullable Author metadata, category and label/topic data, closed/locked state, comments and replies, accepted-answer markers, aggregate reactions/upvotes, and optional poll data. It never includes reactor or voter identities.

Useful helpers include `getAcceptedAnswer(post)`, `getEngagementView(subject, mode)`, the typed `ReactionKind` union, and the separate `DEFAULT_REACTION_EMOJI` map.

## Add the safe Markdown tree

```ts
import { createMarkdownTransformer } from "@threadform/markdown"

const markdown = createMarkdownTransformer({
  posts: {
    customElements: {
      "project-callout": { attributes: ["tone"] },
    },
  },
  // Reader-authored comments do not inherit post custom elements.
})

const parsed = await markdown.transformSnapshot(snapshot)
```

Standard post and comment Markdown supports sanitized GFM, tables, `<details>/<summary>`, inline code, and fenced code blocks. Raw HTML passes through a strict allowlist. Custom elements require an explicit sanitizer extension; comments must opt in separately.

The JSON tree distinguishes `inlineCode`, `codeBlock`, `detailsSummary`, and `table`. Code blocks carry `{ code, language, meta }`. `walkTree`, `mapTree`, and `toPlainText` work without a framework.

Raw Markdown and GitHub HTML remain source representations, not Threadform safety guarantees. Use the sanitized tree for untrusted rendering unless the host deliberately applies another security policy.

## Map native components

React and Vue expose a `renderContent(tree, { components })` function:

```tsx
import { renderContent } from "@threadform/react"

const components = {
  p: ({ children }) => <MyParagraph>{children}</MyParagraph>,
  codeBlock: ({ code, language, meta }) => (
    <MyHighlighter {code} {language} {meta} />
  ),
  detailsSummary: ({ summary, details, open }) => (
    <MyDetails {summary} {details} {open} />
  ),
}

export function Post({ tree }) {
  return <div className="prose">{renderContent(tree, { components })}</div>
}
```

Missing mappings fall back to ordinary native elements. Svelte exports a wrapperless `<Content>` component whose compound values use named snippets. Astro exports `<Content>` with default slots for ordinary elements and named `summary`, `details`, `caption`, `head`, and `body` slots for compound components.

Post and comment registries are intentionally separate at the application level:

```astro
---
import { Content } from "@threadform/astro"
import PostParagraph from "./PostParagraph.astro"
import CommentParagraph from "./CommentParagraph.astro"

const postComponents = { p: PostParagraph }
const commentComponents = { p: CommentParagraph }
---

<div class="post-prose"><Content tree={post.content.tree} components={postComponents} /></div>
<div class="comment-prose"><Content tree={comment.content.tree} components={commentComponents} /></div>
```

Extract and reuse one registry when both should look the same.

## Example and documentation site

[`apps/example`](./apps/example) is an Astro blog that uses the workspace packages themselves. Without credentials it builds a committed fixture demonstrating custom elements, tables, details, code blocks, polls, comments/replies, reactions, upvotes, an accepted answer, and a deleted Author. With credentials it fetches the repository configured by the host:

```sh
THREADFORM_GITHUB_TOKEN=github_pat_... \
THREADFORM_REPOSITORY=owner/repository \
pnpm dev
```

The example derives descriptions from the sanitized tree, emits canonical/Open Graph metadata and `BlogPosting` JSON-LD, and links all interaction back to GitHub.

## Rebuild automation (disabled)

[`rebuild-pages.yml.example`](./.github/workflows/rebuild-pages.yml.example) documents manual and hourly GitHub Pages rebuilds. It is not active: the filename is not `.yml`, and every workflow line is commented out. This intentionally bounds rebuild volume even if Readers spam comments or reactions.

To enable it, review the limits and Pages settings, remove the comment prefix, and rename it to `rebuild-pages.yml`. The schedule catches reactions because GitHub Actions has Discussion/comment events but no equivalent reaction event. The template uses the current official Pages flow: `configure-pages`, `upload-pages-artifact`, then `deploy-pages`.

## Development

```sh
pnpm install
pnpm test
pnpm typecheck
pnpm build
```

The domain language is in [`CONTEXT.md`](./CONTEXT.md), with decisions in [`docs/adr`](./docs/adr).
