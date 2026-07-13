import type { DiagnosticCode } from "./types.js";

export type ParsedDiscussionTitle =
  | { ok: true; slug: string; title: string }
  | { ok: false; code: Extract<DiagnosticCode, "invalid_slug" | "missing_slug"> };

const TITLE_WITH_SLUG = /^(?<title>.+?)\s+\[(?<slug>[a-z0-9]+(?:-[a-z0-9]+)*)\]\s*$/u;

export function parseDiscussionTitle(rawTitle: string): ParsedDiscussionTitle {
  const match = TITLE_WITH_SLUG.exec(rawTitle);
  if (match?.groups?.title && match.groups.slug) {
    return {
      ok: true,
      title: match.groups.title.trim(),
      slug: match.groups.slug,
    };
  }

  return {
    ok: false,
    code: rawTitle.includes("[") || rawTitle.includes("]") ? "invalid_slug" : "missing_slug",
  };
}
