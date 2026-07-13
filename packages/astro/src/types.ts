import type { AstroComponentFactory } from "astro/runtime/server/index.js";

export type ThreadformAstroComponents = Record<
  string,
  AstroComponentFactory | string | undefined
> & {
  inlineCode?: AstroComponentFactory;
  codeBlock?: AstroComponentFactory;
  detailsSummary?: AstroComponentFactory;
  table?: AstroComponentFactory;
};
