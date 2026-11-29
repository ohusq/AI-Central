<script>
  import { getInfo } from "../lib/tools.js";

  export let name;
  export let args = {};
  export let status = "busy";
  export let detail = "";

  $: icon = getInfo(name)?.icon || "?";
  $: shownDetail = detail || (args?.query ? `\u201C${args.query}\u201D` : "");
</script>

<div class="tool-call" class:busy={status === "busy"} class:success={status === "success"} class:error={status === "error"}>
  <span class="tool-call-icon">{icon}</span>
  <span class="tool-call-name">{name}</span>
  <span class="tool-call-detail">{shownDetail}</span>
</div>
