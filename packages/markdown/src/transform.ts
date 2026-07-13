import type {
  PublishedComment,
  PublishedPost,
  SourceContent,
  ThreadformSnapshot,
} from "@threadform/core";
import { parseMarkdown } from "./parse.js";
import type {
  MarkdownParseOptions,
  MarkdownTransformer,
  MarkdownTransformerOptions,
  ParsedComment,
  ParsedContent,
  ParsedPost,
  ParsedSnapshot,
} from "./types.js";

async function parseContent(
  content: SourceContent,
  options: MarkdownParseOptions,
): Promise<ParsedContent> {
  return { ...content, tree: await parseMarkdown(content.markdown, options) };
}

async function parseComment(
  comment: PublishedComment,
  options: MarkdownParseOptions,
): Promise<ParsedComment> {
  return {
    ...comment,
    content: await parseContent(comment.content, options),
    replies: await Promise.all(comment.replies.map((reply) => parseComment(reply, options))),
  };
}

async function parsePost(
  post: PublishedPost,
  postOptions: MarkdownParseOptions,
  commentOptions: MarkdownParseOptions,
): Promise<ParsedPost> {
  return {
    ...post,
    content: await parseContent(post.content, postOptions),
    comments: await Promise.all(
      post.comments.map((comment) => parseComment(comment, commentOptions)),
    ),
  };
}

export function createMarkdownTransformer(
  options: MarkdownTransformerOptions = {},
): MarkdownTransformer {
  const postOptions = options.posts ?? {};
  const commentOptions = options.comments ?? {};
  return {
    async transformSnapshot(snapshot: ThreadformSnapshot): Promise<ParsedSnapshot> {
      return {
        ...snapshot,
        posts: await Promise.all(
          snapshot.posts.map((post) => parsePost(post, postOptions, commentOptions)),
        ),
      };
    },
  };
}
