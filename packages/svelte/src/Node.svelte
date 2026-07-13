<script lang="ts">
  import type { ContentNode } from "@threadform/markdown";
  import Node from "./Node.svelte";
  import type { ThreadformSvelteComponents } from "./types.js";

  let {
    node,
    components,
  }: { node: ContentNode; components: ThreadformSvelteComponents } = $props();
</script>

{#snippet nodes(children: ContentNode[])}
  {#each children as child, index (index)}
    <Node node={child} {components} />
  {/each}
{/snippet}

{#if node.type === "text"}
  {node.value}
{:else if node.type === "root"}
  {@render nodes(node.children)}
{:else if node.type === "inlineCode"}
  {@const Component = components.inlineCode}
  {#if Component}
    <Component value={node.value} />
  {:else}
    <code>{node.value}</code>
  {/if}
{:else if node.type === "codeBlock"}
  {@const Component = components.codeBlock}
  {#if Component}
    <Component code={node.code} language={node.language} meta={node.meta} />
  {:else}
    <pre><code class={node.language ? `language-${node.language}` : undefined} data-meta={node.meta ?? undefined}>{node.code}</code></pre>
  {/if}
{:else if node.type === "detailsSummary"}
  {@const Component = components.detailsSummary}
  {#snippet summary()}{@render nodes(node.summary)}{/snippet}
  {#snippet details()}{@render nodes(node.details)}{/snippet}
  {#if Component}
    <Component open={node.open} {summary} {details} />
  {:else}
    <details open={node.open}><summary>{@render summary()}</summary>{@render details()}</details>
  {/if}
{:else if node.type === "table"}
  {@const Component = components.table}
  {#snippet caption()}{#if node.caption}<Node node={node.caption} {components} />{/if}{/snippet}
  {#snippet head()}{#if node.head}<Node node={node.head} {components} />{/if}{/snippet}
  {#snippet body()}{@render nodes(node.body)}{/snippet}
  {#if Component}
    <Component {caption} {head} {body} />
  {:else}
    <table>{@render caption()}{@render head()}{@render body()}</table>
  {/if}
{:else if node.type === "element"}
  {@const Component = components[node.tagName]}
  {#if Component}
    <Component {...node.properties}>{@render nodes(node.children)}</Component>
  {:else}
    <svelte:element this={node.tagName} {...node.properties}>{@render nodes(node.children)}</svelte:element>
  {/if}
{/if}
