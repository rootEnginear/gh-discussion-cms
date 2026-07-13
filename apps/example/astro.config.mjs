import { defineConfig } from "astro/config";

const [owner, repository] = (process.env.GITHUB_REPOSITORY ?? "/").split("/");
const isProjectPages = Boolean(owner && repository && repository !== `${owner}.github.io`);

export default defineConfig({
  site:
    process.env.SITE_URL ??
    (owner ? `https://${owner}.github.io` : "https://threadform.example"),
  base: process.env.BASE_PATH ?? (isProjectPages ? `/${repository}` : "/"),
});
