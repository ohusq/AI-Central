<script>
  import { permissionRequest, resolvePermission } from "../lib/tools.js";
  import ToolIcon from "./ToolIcon.svelte";
</script>

<div class="permission-overlay" class:active={!!$permissionRequest}>
  {#if $permissionRequest}
    <div class="permission-modal">
      <div class="perm-header">&#x26A0; Permission Required</div>
      <div class="perm-body">
        <div class="perm-row">
          <span class="perm-label">Tool:</span>
          <span class="perm-tool">
            <span class="perm-tool-icon"><ToolIcon name={$permissionRequest.toolName} /></span>
            <span id="perm-tool-name" class="perm-value">{$permissionRequest.toolName}</span>
          </span>
        </div>
        <div class="perm-row">
          <span class="perm-label">Description:</span>
          <span id="perm-tool-desc" class="perm-value">{$permissionRequest.description}</span>
        </div>
        <div class="perm-row perm-args-row">
          <span class="perm-label">Arguments:</span>
          <code id="perm-tool-args" class="perm-code">{JSON.stringify($permissionRequest.args, null, 2)}</code>
        </div>
      </div>
      <div class="perm-note">
        This tool requires approval before it can execute. Always Allow saves
        this decision for future sessions.
      </div>
      <div class="perm-actions">
        <button class="perm-btn perm-deny" on:click={() => resolvePermission("deny")}>Deny</button>
        <button class="perm-btn perm-once" on:click={() => resolvePermission("once")}>Allow Once</button>
        <button class="perm-btn perm-always" on:click={() => resolvePermission("always")}>Always Allow</button>
      </div>
    </div>
  {/if}
</div>
