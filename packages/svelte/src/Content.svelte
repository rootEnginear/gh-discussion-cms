<script lang="ts">
  import type { ContentRoot } from "@threadform/markdown";
  import Node from "./Node.svelte";
  import type { ThreadformSvelteComponents } from "./types.js";

  let {
    tree,
    components = {},
  }: { tree: ContentRoot; components?: ThreadformSvelteComponents } = $props();
</script>

{#each tree.children as node, index (`root.${index}`)}
  <Node {node} {components} />
{/each}
