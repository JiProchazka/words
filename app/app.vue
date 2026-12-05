<script setup lang="ts">
import 'vue-sonner/style.css'
useHead({ titleTemplate: t => (t ? `${t} · Words` : 'Words') })
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <Toaster position="top-center" />
</template>
