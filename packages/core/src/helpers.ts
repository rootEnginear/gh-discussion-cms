import type {
  EngagementSubject,
  EngagementView,
  PublishedComment,
  PublishedPost,
  UpvotePresentation,
} from "./types.js";

export function getAcceptedAnswer<TContent>(
  post: PublishedPost<TContent>,
): PublishedComment<TContent> | null {
  const visit = (
    comments: PublishedComment<TContent>[],
  ): PublishedComment<TContent> | null => {
    for (const comment of comments) {
      if (comment.isAnswer) return comment;
      const nested = visit(comment.replies);
      if (nested) return nested;
    }
    return null;
  };

  return visit(post.comments);
}

export function getEngagementView(
  subject: EngagementSubject,
  upvotes: UpvotePresentation = "separate",
): EngagementView {
  const items: EngagementView["items"] = subject.reactions.map((reaction) => ({
    type: "reaction",
    ...reaction,
  }));

  if (upvotes === "reaction" && subject.upvoteCount > 0) {
    items.push({ type: "upvote", count: subject.upvoteCount });
  }

  return {
    items,
    separateUpvoteCount: upvotes === "separate" ? subject.upvoteCount : null,
  };
}
