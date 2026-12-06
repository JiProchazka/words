<script setup lang="ts">
useHead({ title: 'Settings' })
</script>

<template>
  <div class="space-y-8">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight">
        Settings
      </h1>
      <p class="text-sm text-muted-foreground">
        Saved for your account.
      </p>
    </div>

    <LanguagesCard />

    <ApiKeyCard />
  </div>
</template>
