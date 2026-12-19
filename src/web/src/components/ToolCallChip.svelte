<script>
  import ToolIcon from "./ToolIcon.svelte";

  export let name;
  export let args = {};
  export let status = "busy";
  export let detail = "";

  $: shownDetail = detail || (args?.query ? `\u201C${args.query}\u201D` : "");
</script>

<div class="tool-call" class:busy={status === "busy"} class:success={status === "success"} class:error={status === "error"}>
  <span class="tool-call-icon"><ToolIcon name={name} /></span>
  <span class="tool-call-name">{name}</span>
  <span class="tool-call-detail">{shownDetail}</span>
</div>
