import { describe, expect, it } from "vitest";
import {
  createThreadform,
  getAcceptedAnswer,
  getEngagementView,
  parseDiscussionTitle,
  ThreadformFetchError,
  ThreadformValidationError,
  type GraphqlRequest,
  type PublishedPost,
} from "../packages/core/src/index.js";

const pageInfo = { hasNextPage: false, endCursor: null };

function rawDiscussion(overrides: Record<string, unknown> = {}) {
  return {
    id: "D_1",
    number: 1,
    url: "https://github.com/acme/blog/discussions/1",
    title: "A typed blog [typed-blog]",
    body: "Hello",
    bodyHTML: "<p>Hello</p>",
    createdAt: "2025-01-01T00:00:00Z",
    publishedAt: "2025-01-02T00:00:00Z",
    lastEditedAt: null,
    closed: false,
    locked: true,
    upvoteCount: 4,
    author: {
      login: "octocat",
      name: null,
      avatarUrl: "https://avatars.example/octocat",
      url: "https://github.com/octocat",
    },
    category: { id: "C_1", name: "Notes", slug: "notes", isAnswerable: true },
    labels: {
      pageInfo,
      nodes: [{ name: "cms:state:published" }, { name: "cms:topic:typescript" }],
    },
    reactionGroups: [{ content: "HEART", reactors: { totalCount: 3 } }],
    poll: {
      id: "POLL_1",
      question: "Ship it?",
      totalVoteCount: 5,
      options: {
        pageInfo,
        nodes: [
          { id: "O_1", option: "Yes", totalVoteCount: 4 },
          { id: "O_2", option: "Later", totalVoteCount: 1 },
        ],
      },
    },
    ...overrides,
  };
}

function discussionsResponse(nodes: unknown[]) {
  return {
    repository: { discussions: { pageInfo, nodes } },
    rateLimit: { cost: 1 },
  };
}

function emptyComments() {
  return {
    repository: { discussion: { comments: { totalCount: 0, pageInfo, nodes: [] } } },
    rateLimit: { cost: 1 },
  };
}

function postResponse(discussion: ReturnType<typeof rawDiscussion>) {
  return { repository: { discussion }, rateLimit: { cost: 1 } };
}

describe("parseDiscussionTitle", () => {
  it("separates a readable title from its explicit slug", () => {
    expect(parseDiscussionTitle("A deliberately long title [stable-slug]")).toEqual({
      ok: true,
      title: "A deliberately long title",
      slug: "stable-slug",
    });
  });

  it("distinguishes missing and malformed suffixes", () => {
    expect(parseDiscussionTitle("No suffix")).toMatchObject({ code: "missing_slug" });
    expect(parseDiscussionTitle("Bad [Not Valid]")).toMatchObject({ code: "invalid_slug" });
  });
});

describe("fetchSnapshot", () => {
  it("aggregates deterministic validation errors before throwing", async () => {
    const request: GraphqlRequest = async () =>
      discussionsResponse([
        rawDiscussion({ id: "missing", title: "Missing" }),
        rawDiscussion({ id: "duplicate-1", title: "One [same]" }),
        rawDiscussion({ id: "duplicate-2", title: "Two [same]" }),
      ]) as never;

    const promise = createThreadform({
      repository: "acme/blog",
      token: "secret",
      request,
    }).fetchSnapshot();

    await expect(promise).rejects.toBeInstanceOf(ThreadformValidationError);
    await expect(promise).rejects.toMatchObject({
      diagnostics: [
        { code: "missing_slug", discussionId: "missing" },
        { code: "duplicate_slug", discussionId: "duplicate-1" },
        { code: "duplicate_slug", discussionId: "duplicate-2" },
      ],
    });
  });

  it("returns valid posts while omitting every duplicate conflict", async () => {
    const request: GraphqlRequest = async (query) => {
      if (query.includes("ThreadformDiscussions")) {
        return discussionsResponse([
          rawDiscussion(),
          rawDiscussion({ id: "duplicate-1", title: "One [same]" }),
          rawDiscussion({ id: "duplicate-2", title: "Two [same]" }),
        ]) as never;
      }
      if (query.includes("ThreadformPost")) return postResponse(rawDiscussion()) as never;
      if (query.includes("ThreadformComments")) return emptyComments() as never;
      throw new Error("Unexpected query");
    };

    const snapshot = await createThreadform({
      repository: "acme/blog",
      token: "secret",
      request,
      validation: "omit-invalid",
    }).fetchSnapshot();

    expect(snapshot.posts).toHaveLength(1);
    expect(snapshot.posts[0]).toMatchObject({
      id: "D_1",
      slug: "typed-blog",
      topics: ["typescript"],
      datePublished: "2025-01-02T00:00:00Z",
      dateModified: "2025-01-02T00:00:00Z",
      isLocked: true,
      author: { login: "octocat", displayName: null },
      reactions: [{ kind: "HEART", count: 3 }],
      upvoteCount: 4,
      poll: { question: "Ship it?", totalVoteCount: 5 },
    });
    expect(snapshot.diagnostics).toHaveLength(2);
  });

  it("sorts comments chronologically and excludes minimized subtrees", async () => {
    const comment = (overrides: Record<string, unknown>) => ({
      id: "comment",
      url: "https://github.com/comment",
      body: "Comment",
      bodyHTML: "<p>Comment</p>",
      createdAt: "2025-02-02T00:00:00Z",
      publishedAt: null,
      lastEditedAt: null,
      isAnswer: false,
      isMinimized: false,
      upvoteCount: 0,
      author: null,
      reactionGroups: [],
      replies: { totalCount: 0, pageInfo, nodes: [] },
      ...overrides,
    });
    const request: GraphqlRequest = async (query, variables) => {
      if (query.includes("ThreadformDiscussions")) {
        return discussionsResponse([rawDiscussion({ poll: null })]) as never;
      }
      if (query.includes("ThreadformPost")) {
        return postResponse(rawDiscussion({ poll: null })) as never;
      }
      if (query.includes("ThreadformComments")) {
        return {
          repository: {
            discussion: {
              comments: {
                totalCount: 3,
                pageInfo,
                nodes: [
                  comment({ id: "late" }),
                  comment({
                    id: "hidden",
                    isMinimized: true,
                    replies: {
                      totalCount: 1,
                      pageInfo,
                      nodes: [comment({ id: "hidden-reply" })],
                    },
                  }),
                  comment({
                    id: "early",
                    createdAt: "2025-02-01T00:00:00Z",
                    replies: { totalCount: 1 },
                  }),
                ],
              },
            },
          },
          rateLimit: { cost: 1 },
        } as never;
      }
      if (query.includes("ThreadformReplies")) {
        const parentId = variables.id;
        return {
          node: {
            replies: {
              pageInfo,
              nodes:
                parentId === "early"
                  ? [
                      comment({
                        id: "answer",
                        createdAt: "2025-02-01T01:00:00Z",
                        isAnswer: true,
                        replies: { totalCount: 1 },
                      }),
                    ]
                  : [
                      comment({
                        id: "nested",
                        createdAt: "2025-02-01T02:00:00Z",
                        replies: { totalCount: 0 },
                      }),
                    ],
            },
          },
          rateLimit: { cost: 1 },
        } as never;
      }
      throw new Error("Unexpected query");
    };

    const snapshot = await createThreadform({
      repository: "acme/blog",
      token: "secret",
      request,
    }).fetchSnapshot();
    const post = snapshot.posts[0]!;
    expect(post.comments.map(({ id }) => id)).toEqual(["early", "late"]);
    expect(post.comments[0]!.replies.map(({ id }) => id)).toEqual(["answer"]);
    expect(post.comments[0]!.replies[0]!.replies.map(({ id }) => id)).toEqual([
      "nested",
    ]);
    expect(getAcceptedAnswer(post)?.id).toBe("answer");
  });

  it("redacts the injected token from fetch errors", async () => {
    const request: GraphqlRequest = async () => {
      throw new Error("authorization failed for ultra-secret-token");
    };
    const promise = createThreadform({
      repository: "acme/blog",
      token: "ultra-secret-token",
      request,
    }).fetchSnapshot();
    await expect(promise).rejects.toBeInstanceOf(ThreadformFetchError);
    await expect(promise).rejects.not.toThrow(/ultra-secret-token/u);
  });
});

describe("engagement helpers", () => {
  it("keeps an upvote semantically distinct when shown in the reaction row", () => {
    expect(
      getEngagementView(
        { reactions: [{ kind: "EYES", count: 2 }], upvoteCount: 3 },
        "reaction",
      ),
    ).toEqual({
      items: [
        { type: "reaction", kind: "EYES", count: 2 },
        { type: "upvote", count: 3 },
      ],
      separateUpvoteCount: null,
    });
  });
});
