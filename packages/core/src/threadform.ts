import { graphql } from "@octokit/graphql";
import {
  ThreadformConfigError,
  ThreadformFetchError,
  ThreadformLimitError,
  ThreadformValidationError,
} from "./errors.js";
import {
  COMMENTS_QUERY,
  DISCUSSION_QUERY,
  DISCUSSIONS_QUERY,
  LABELS_QUERY,
  POLL_OPTIONS_QUERY,
  REPLIES_QUERY,
} from "./github.js";
import { parseDiscussionTitle } from "./slug.js";
import type {
  Author,
  Category,
  GraphqlRequest,
  PollOptionSnapshot,
  PollSnapshot,
  PublishedComment,
  PublishedPost,
  ReactionKind,
  ReactionSummary,
  ThreadformClient,
  ThreadformConfig,
  ThreadformDiagnostic,
  ThreadformLimits,
  ThreadformSnapshot,
} from "./types.js";

const DEFAULT_LIMITS: ThreadformLimits = {
  graphqlPointsPerBuild: 100,
  publishedPosts: 100,
  sourceCommentsPerPost: 250,
};

const REACTION_KINDS = new Set<ReactionKind>([
  "CONFUSED",
  "EYES",
  "HEART",
  "HOORAY",
  "LAUGH",
  "ROCKET",
  "THUMBS_DOWN",
  "THUMBS_UP",
]);

interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

interface RawAuthor {
  login: string;
  name?: string | null;
  avatarUrl: string;
  url: string;
}

interface RawReactionGroup {
  content: string;
  reactors: { totalCount: number };
}

interface RawLabelConnection {
  pageInfo: PageInfo;
  nodes: Array<{ name: string } | null>;
}

interface RawPollOption {
  id: string;
  option: string;
  totalVoteCount: number;
}

interface RawPoll {
  id: string;
  question: string;
  totalVoteCount: number;
  options: {
    pageInfo: PageInfo;
    nodes: Array<RawPollOption | null>;
  };
}

interface RawDiscussion {
  id: string;
  number: number;
  url: string;
  title: string;
  body: string;
  bodyHTML: string;
  createdAt: string;
  publishedAt: string | null;
  lastEditedAt: string | null;
  closed: boolean;
  locked: boolean;
  upvoteCount: number;
  author: RawAuthor | null;
  category: Category;
  reactionGroups: RawReactionGroup[] | null;
  poll: RawPoll | null;
}

interface RawDiscussionSummary {
  id: string;
  number: number;
  title: string;
  labels: RawLabelConnection;
}

interface RawComment {
  id: string;
  url: string;
  body: string;
  bodyHTML: string;
  createdAt: string;
  publishedAt: string | null;
  lastEditedAt: string | null;
  isAnswer: boolean;
  isMinimized: boolean;
  upvoteCount: number;
  author: RawAuthor | null;
  reactionGroups: RawReactionGroup[] | null;
  replies?: { totalCount: number };
}

interface RawCommentConnection {
  totalCount?: number;
  pageInfo: PageInfo;
  nodes: Array<RawComment | null>;
}

interface CostResponse {
  rateLimit?: { cost?: number };
}

interface CommentsResponse extends CostResponse {
  repository: { discussion: { comments: RawCommentConnection } | null } | null;
}

interface DiscussionsResponse extends CostResponse {
  repository: {
    discussions: { pageInfo: PageInfo; nodes: Array<RawDiscussionSummary | null> };
  } | null;
}

interface DiscussionResponse extends CostResponse {
  repository: { discussion: RawDiscussion | null } | null;
}

interface RepliesResponse extends CostResponse {
  node: { replies: RawCommentConnection } | null;
}

interface Candidate {
  discussion: RawDiscussionSummary;
  slug: string;
  title: string;
  labels: string[];
}

function parseRepository(repository: string): { owner: string; name: string } {
  const parts = repository.split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new ThreadformConfigError(
      `Expected repository in "owner/name" form; received ${JSON.stringify(repository)}.`,
    );
  }
  return { owner: parts[0], name: parts[1] };
}

function normalizeAuthor(author: RawAuthor | null): Author | null {
  if (!author) return null;
  return {
    login: author.login,
    displayName: author.name ?? null,
    avatarUrl: author.avatarUrl,
    profileUrl: author.url,
  };
}

function normalizeReactions(groups: RawReactionGroup[] | null): ReactionSummary[] {
  return (groups ?? []).flatMap((group) => {
    if (!REACTION_KINDS.has(group.content as ReactionKind)) {
      throw new ThreadformFetchError(
        `GitHub returned an unsupported reaction kind: ${group.content}.`,
      );
    }
    if (group.reactors.totalCount <= 0) return [];
    return [{ kind: group.content as ReactionKind, count: group.reactors.totalCount }];
  });
}

function normalizeComment(raw: RawComment, replies: PublishedComment[]): PublishedComment {
  const createdAt = raw.publishedAt ?? raw.createdAt;
  return {
    id: raw.id,
    url: raw.url,
    author: normalizeAuthor(raw.author),
    content: { markdown: raw.body, githubHtml: raw.bodyHTML },
    createdAt,
    modifiedAt: raw.lastEditedAt ?? createdAt,
    isAnswer: raw.isAnswer,
    reactions: normalizeReactions(raw.reactionGroups),
    upvoteCount: raw.upvoteCount,
    replies,
  };
}

function diagnosticFor(
  discussion: RawDiscussionSummary,
  code: ThreadformDiagnostic["code"],
  slug?: string,
): ThreadformDiagnostic {
  const messages = {
    missing_slug: `Published Discussion title must end with an explicit slug such as "Title [stable-slug]".`,
    invalid_slug: `Published Discussion title has an invalid slug suffix; use lowercase letters, digits, and single hyphens.`,
    duplicate_slug: `Published Discussion slug ${JSON.stringify(slug)} is not unique.`,
  } as const;
  return {
    code,
    message: messages[code],
    discussionId: discussion.id,
    discussionTitle: discussion.title,
  };
}

function defaultPostSort(left: PublishedPost, right: PublishedPost): number {
  return right.datePublished.localeCompare(left.datePublished);
}

function defaultCommentSort(left: PublishedComment, right: PublishedComment): number {
  return left.createdAt.localeCompare(right.createdAt);
}

export function createThreadform(config: ThreadformConfig): ThreadformClient {
  const repository = parseRepository(config.repository);
  if (!config.request && !config.token) {
    throw new ThreadformConfigError("A GitHub token must be injected explicitly.");
  }

  const limits = { ...DEFAULT_LIMITS, ...config.limits };
  for (const [name, value] of Object.entries(limits)) {
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new ThreadformConfigError(`${name} must be a positive integer.`);
    }
  }

  const publishLabel = config.publishLabel ?? "cms:state:published";
  const topicLabelPrefix = config.topicLabelPrefix ?? "cms:topic:";
  const validation = config.validation ?? "strict";
  const request: GraphqlRequest =
    config.request ??
    (graphql.defaults({
      headers: { authorization: `bearer ${config.token}` },
    }) as GraphqlRequest);

  let pointsUsed = 0;

  const run = async <T extends CostResponse>(
    query: string,
    variables: Record<string, unknown>,
  ): Promise<T> => {
    let response: T;
    try {
      response = await request<T>(query, variables);
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : "Unknown GitHub error";
      const safeMessage = config.token
        ? rawMessage.split(config.token).join("[redacted]")
        : rawMessage;
      throw new ThreadformFetchError(`GitHub request failed: ${safeMessage}`);
    }

    pointsUsed += response.rateLimit?.cost ?? 1;
    if (pointsUsed > limits.graphqlPointsPerBuild) {
      throw new ThreadformLimitError(
        "graphqlPointsPerBuild",
        limits.graphqlPointsPerBuild,
        pointsUsed,
      );
    }
    return response;
  };

  const fetchAllLabels = async (discussion: RawDiscussionSummary): Promise<string[]> => {
    const names = discussion.labels.nodes.flatMap((label) => (label ? [label.name] : []));
    let pageInfo = discussion.labels.pageInfo;
    while (pageInfo.hasNextPage) {
      const response = await run<
        CostResponse & { node: { labels: RawLabelConnection } | null }
      >(LABELS_QUERY, { id: discussion.id, after: pageInfo.endCursor });
      if (!response.node) {
        throw new ThreadformFetchError(
          `Discussion ${discussion.id} disappeared while labels were being fetched.`,
        );
      }
      names.push(...response.node.labels.nodes.flatMap((label) => (label ? [label.name] : [])));
      pageInfo = response.node.labels.pageInfo;
    }
    return names;
  };

  const fetchDiscussion = async (
    discussion: RawDiscussionSummary,
  ): Promise<RawDiscussion> => {
    const response: DiscussionResponse = await run<DiscussionResponse>(DISCUSSION_QUERY, {
      ...repository,
      number: discussion.number,
    });
    const detail = response.repository?.discussion;
    if (!detail || detail.id !== discussion.id) {
      throw new ThreadformFetchError(
        `Discussion ${discussion.id} disappeared while its post data was being fetched.`,
      );
    }
    return detail;
  };

  const fetchPoll = async (raw: RawPoll | null): Promise<PollSnapshot | null> => {
    if (!raw) return null;
    const options: PollOptionSnapshot[] = raw.options.nodes.flatMap((option) =>
      option ? [{ id: option.id, text: option.option, voteCount: option.totalVoteCount }] : [],
    );
    let pageInfo = raw.options.pageInfo;
    while (pageInfo.hasNextPage) {
      const response = await run<
        CostResponse & {
          node: { options: { pageInfo: PageInfo; nodes: Array<RawPollOption | null> } } | null;
        }
      >(POLL_OPTIONS_QUERY, { id: raw.id, after: pageInfo.endCursor });
      if (!response.node) {
        throw new ThreadformFetchError(`Poll ${raw.id} disappeared while it was being fetched.`);
      }
      options.push(
        ...response.node.options.nodes.flatMap((option) =>
          option ? [{ id: option.id, text: option.option, voteCount: option.totalVoteCount }] : [],
        ),
      );
      pageInfo = response.node.options.pageInfo;
    }
    return {
      id: raw.id,
      question: raw.question,
      totalVoteCount: raw.totalVoteCount,
      options,
    };
  };

  const fetchReplies = async (
    parent: RawComment,
    sourceCount: { value: number },
  ): Promise<PublishedComment[]> => {
    if (parent.isMinimized || !parent.replies?.totalCount) return [];
    const rawReplies: RawComment[] = [];
    let after: string | null = null;
    let hasNextPage = true;
    while (hasNextPage) {
      const response: RepliesResponse = await run<RepliesResponse>(REPLIES_QUERY, {
        id: parent.id,
        after,
      });
      if (!response.node) {
        throw new ThreadformFetchError(
          `Comment ${parent.id} disappeared while replies were being fetched.`,
        );
      }
      rawReplies.push(...response.node.replies.nodes.flatMap((reply) => (reply ? [reply] : [])));
      hasNextPage = response.node.replies.pageInfo.hasNextPage;
      after = response.node.replies.pageInfo.endCursor;
    }

    const replies: PublishedComment[] = [];
    for (const rawReply of rawReplies) {
      sourceCount.value += 1;
      if (sourceCount.value > limits.sourceCommentsPerPost) {
        throw new ThreadformLimitError(
          "sourceCommentsPerPost",
          limits.sourceCommentsPerPost,
          sourceCount.value,
        );
      }
      if (rawReply.isMinimized) continue;
      replies.push(
        normalizeComment(rawReply, await fetchReplies(rawReply, sourceCount)),
      );
    }
    return replies.sort(config.sort?.comments ?? defaultCommentSort);
  };

  const fetchComments = async (discussion: RawDiscussion): Promise<PublishedComment[]> => {
    const variables = { ...repository, number: discussion.number };
    const rawComments: RawComment[] = [];
    let after: string | null = null;
    let hasNextPage = true;
    const sourceCount = { value: 0 };

    while (hasNextPage) {
      const response: CommentsResponse = await run<CommentsResponse>(COMMENTS_QUERY, {
        ...variables,
        after,
      });
      const connection: RawCommentConnection | undefined =
        response.repository?.discussion?.comments;
      if (!connection) {
        throw new ThreadformFetchError(
          `Discussion ${discussion.id} disappeared while comments were being fetched.`,
        );
      }
      if ((connection.totalCount ?? 0) > limits.sourceCommentsPerPost) {
        throw new ThreadformLimitError(
          "sourceCommentsPerPost",
          limits.sourceCommentsPerPost,
          connection.totalCount ?? 0,
        );
      }
      for (const comment of connection.nodes) {
        if (!comment) continue;
        sourceCount.value += 1;
        if (sourceCount.value > limits.sourceCommentsPerPost) {
          throw new ThreadformLimitError(
            "sourceCommentsPerPost",
            limits.sourceCommentsPerPost,
            sourceCount.value,
          );
        }
        rawComments.push(comment);
      }
      hasNextPage = connection.pageInfo.hasNextPage;
      after = connection.pageInfo.endCursor;
    }

    const comments: PublishedComment[] = [];
    for (const rawComment of rawComments) {
      if (rawComment.isMinimized) continue;
      const replies = await fetchReplies(rawComment, sourceCount);
      comments.push(normalizeComment(rawComment, replies));
    }
    return comments.sort(config.sort?.comments ?? defaultCommentSort);
  };

  const fetchSnapshot = async (): Promise<ThreadformSnapshot> => {
    pointsUsed = 0;
    const discussions: RawDiscussionSummary[] = [];
    let after: string | null = null;
    let hasNextPage = true;

    while (hasNextPage) {
      const response: DiscussionsResponse = await run<DiscussionsResponse>(
        DISCUSSIONS_QUERY,
        { ...repository, after },
      );
      if (!response.repository) {
        throw new ThreadformFetchError(
          `Repository ${config.repository} was not found or Discussions are unavailable.`,
        );
      }
      discussions.push(
        ...response.repository.discussions.nodes.flatMap((discussion) =>
          discussion ? [discussion] : [],
        ),
      );
      hasNextPage = response.repository.discussions.pageInfo.hasNextPage;
      after = response.repository.discussions.pageInfo.endCursor;
    }

    const diagnostics: ThreadformDiagnostic[] = [];
    const candidates: Candidate[] = [];
    for (const discussion of discussions) {
      const labels = await fetchAllLabels(discussion);
      if (!labels.includes(publishLabel)) continue;
      const parsed = parseDiscussionTitle(discussion.title);
      if (!parsed.ok) {
        diagnostics.push(diagnosticFor(discussion, parsed.code));
        continue;
      }
      candidates.push({ discussion, labels, slug: parsed.slug, title: parsed.title });
    }

    const bySlug = new Map<string, Candidate[]>();
    for (const candidate of candidates) {
      const matches = bySlug.get(candidate.slug) ?? [];
      matches.push(candidate);
      bySlug.set(candidate.slug, matches);
    }
    const duplicateIds = new Set<string>();
    for (const [slug, matches] of bySlug) {
      if (matches.length < 2) continue;
      for (const match of matches) {
        duplicateIds.add(match.discussion.id);
        diagnostics.push(diagnosticFor(match.discussion, "duplicate_slug", slug));
      }
    }

    if (validation === "strict" && diagnostics.length > 0) {
      throw new ThreadformValidationError(diagnostics);
    }

    const validCandidates = candidates.filter(
      (candidate) => !duplicateIds.has(candidate.discussion.id),
    );
    if (validCandidates.length > limits.publishedPosts) {
      throw new ThreadformLimitError(
        "publishedPosts",
        limits.publishedPosts,
        validCandidates.length,
      );
    }

    const posts: PublishedPost[] = [];
    for (const candidate of validCandidates) {
      const { labels } = candidate;
      const discussion = await fetchDiscussion(candidate.discussion);
      const datePublished = discussion.publishedAt ?? discussion.createdAt;
      const topics =
        topicLabelPrefix === false
          ? []
          : labels.flatMap((label) =>
              label.startsWith(topicLabelPrefix) && label.length > topicLabelPrefix.length
                ? [label.slice(topicLabelPrefix.length)]
                : [],
            );
      posts.push({
        id: discussion.id,
        slug: candidate.slug,
        title: candidate.title,
        url: discussion.url,
        author: normalizeAuthor(discussion.author),
        category: discussion.category,
        labels,
        topics,
        content: { markdown: discussion.body, githubHtml: discussion.bodyHTML },
        datePublished,
        dateModified: discussion.lastEditedAt ?? datePublished,
        isClosed: discussion.closed,
        isLocked: discussion.locked,
        reactions: normalizeReactions(discussion.reactionGroups),
        upvoteCount: discussion.upvoteCount,
        comments: await fetchComments(discussion),
        poll: await fetchPoll(discussion.poll),
      });
    }

    posts.sort(config.sort?.posts ?? defaultPostSort);
    return {
      generatedAt: new Date().toISOString(),
      repository: config.repository,
      posts,
      diagnostics,
    };
  };

  return { fetchSnapshot };
}
