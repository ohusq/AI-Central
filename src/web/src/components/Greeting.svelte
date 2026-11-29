<script>
  import { onMount } from "svelte";
  import { getGreeting } from "../lib/greetings.js";

  // Zero-width space keeps the greeting area from collapsing while the
  // weather-backed greeting is being picked.
  let text = "\u200B";

  onMount(async () => {
    text = await getGreeting();
  });
</script>

<div class="welcome-greeting" id="welcome-greeting">
  <div class="greeting-text">{text}</div>
  <div class="greeting-sub">AI Central</div>
</div>
