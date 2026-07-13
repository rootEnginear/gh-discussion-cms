export type ReactionKind =
  | "CONFUSED"
  | "EYES"
  | "HEART"
  | "HOORAY"
  | "LAUGH"
  | "ROCKET"
  | "THUMBS_DOWN"
  | "THUMBS_UP";

export const DEFAULT_REACTION_EMOJI = {
  CONFUSED: "😕",
  EYES: "👀",
  HEART: "❤️",
  HOORAY: "🎉",
  LAUGH: "😄",
  ROCKET: "🚀",
  THUMBS_DOWN: "👎",
  THUMBS_UP: "👍",
} as const satisfies Record<ReactionKind, string>;

export interface ReactionSummary {
  kind: ReactionKind;
  count: number;
}

export interface SourceContent {
  /** Raw Markdown authored on GitHub. It has not been sanitized by Threadform. */
  markdown: string;
  /** HTML returned by GitHub. Treat it as source data rather than a Threadform safety guarantee. */
  githubHtml: string;
}

export interface Author {
  login: string;
  /** Public profile name. This can be absent even when the Author exists. */
  displayName: string | null;
  avatarUrl: string;
  profileUrl: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  isAnswerable: boolean;
}

export interface PollOptionSnapshot {
  id: string;
  text: string;
  voteCount: number;
}

export interface PollSnapshot {
  id: string;
  question: string;
  totalVoteCount: number;
  /** Options remain in the order chosen by the Discussion Author. */
  options: PollOptionSnapshot[];
}

export interface EngagementSubject {
  reactions: ReactionSummary[];
  upvoteCount: number;
}

export interface PublishedComment<TContent = SourceContent> extends EngagementSubject {
  id: string;
  url: string;
  /** Null when GitHub can no longer resolve a deleted or unavailable account. */
  author: Author | null;
  content: TContent;
  createdAt: string;
  modifiedAt: string;
  isAnswer: boolean;
  replies: PublishedComment<TContent>[];
}

export interface PublishedPost<TContent = SourceContent> extends EngagementSubject {
  id: string;
  slug: string;
  title: string;
  url: string;
  /** Null when GitHub can no longer resolve a deleted or unavailable account. */
  author: Author | null;
  category: Category;
  labels: string[];
  topics: string[];
  content: TContent;
  datePublished: string;
  dateModified: string;
  isClosed: boolean;
  isLocked: boolean;
  comments: PublishedComment<TContent>[];
  poll: PollSnapshot | null;
}

export type DiagnosticCode = "duplicate_slug" | "invalid_slug" | "missing_slug";

export interface ThreadformDiagnostic {
  code: DiagnosticCode;
  message: string;
  discussionId: string;
  discussionTitle: string;
}

export interface ThreadformSnapshot<TContent = SourceContent> {
  generatedAt: string;
  repository: string;
  posts: PublishedPost<TContent>[];
  diagnostics: ThreadformDiagnostic[];
}

export type ValidationMode = "omit-invalid" | "strict";

export interface ThreadformLimits {
  graphqlPointsPerBuild: number;
  publishedPosts: number;
  sourceCommentsPerPost: number;
}

export type PostComparator = (left: PublishedPost, right: PublishedPost) => number;
export type CommentComparator = (
  left: PublishedComment,
  right: PublishedComment,
) => number;

export interface ThreadformSort {
  posts?: PostComparator;
  comments?: CommentComparator;
}

export type GraphqlRequest = <T>(
  query: string,
  variables: Record<string, unknown>,
) => Promise<T>;

export interface ThreadformConfig {
  /** GitHub repository in `owner/name` form. */
  repository: string;
  /** Explicitly injected GitHub token. Threadform never reads environment variables itself. */
  token: string;
  publishLabel?: string;
  topicLabelPrefix?: string | false;
  validation?: ValidationMode;
  limits?: Partial<ThreadformLimits>;
  sort?: ThreadformSort;
  /** Advanced injection point for tests or custom GitHub-compatible transports. */
  request?: GraphqlRequest;
}

export interface ThreadformClient {
  /** Performs fresh GitHub I/O. Threadform does not cache this result. */
  fetchSnapshot(): Promise<ThreadformSnapshot>;
}

export type UpvotePresentation = "hidden" | "reaction" | "separate";

export type EngagementItem =
  | { type: "reaction"; kind: ReactionKind; count: number }
  | { type: "upvote"; count: number };

export interface EngagementView {
  items: EngagementItem[];
  separateUpvoteCount: number | null;
}
