<script>
  import { marked } from "marked";
  import hljs from "highlight.js";

  export let source = "";

  $: html = marked.parse(source, { breaks: true, gfm: true });

  function highlightCode(node) {
    const apply = () => {
      node.querySelectorAll("pre code").forEach((block) => {
        hljs.highlightElement(block);
      });
    };
    apply();
    return { update: apply };
  }
</script>

<div class="markdown-container" use:highlightCode={source}>
  {@html html}
</div>
