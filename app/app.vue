<script setup lang="ts">
import 'vue-sonner/style.css'
useHead({ titleTemplate: t => (t ? `${t} · Words` : 'Words') })
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <NuxtRouteAnnouncer />
    <header class="border-b">
      <div class="mx-auto flex h-14 max-w-4xl items-center px-4">
        <NuxtLink to="/" class="text-base font-semibold tracking-tight">
          Words
        </NuxtLink>
      </div>
    </header>
    <main class="mx-auto max-w-4xl px-4 py-8">
      <NuxtPage />
    </main>
    <Toaster position="top-center" />
  </div>
</template>
