<script>
  import { getToolIcon } from "../lib/toolIcons.js";

  export let name;
</script>

<span class="tool-icon" aria-hidden="true">{@html getToolIcon(name)}</span>
