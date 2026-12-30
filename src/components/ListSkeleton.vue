<template>
  <div class="grid gap-3" aria-hidden="true">
    <div v-for="n in 4" :key="n" class="h-20 rounded-xl bg-muted motion-safe:animate-pulse" />
  </div>
</template>
