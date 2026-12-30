<script setup lang="ts">
defineProps<{ from: string; to: string }>()
</script>

<template>
  <div class="grid gap-1.5 [overflow-wrap:anywhere]">
    <span class="relative pl-6 text-muted-foreground">
      <span class="absolute top-[.35em] left-0 z-1 size-2.5 rounded-full border-2 border-foreground bg-card" />
      <span class="absolute top-[.7em] -bottom-3 left-1 w-0.5 bg-foreground" />
      {{ from }}
    </span>
    <span class="relative pl-6 font-medium">
      <span class="absolute top-[.35em] left-0 z-1 size-2.5 rounded-[2px] bg-foreground" />
      {{ to }}
    </span>
  </div>
</template>
