<script setup lang="ts">
import LoginForm from '@/components/LoginForm.vue'

definePageMeta({ layout: 'blank' })
useHead({ title: 'Login' })

// Once Supabase sets the session (after a successful login), leave this page.
const user = useSupabaseUser()
watch(user, (u) => {
  if (u) navigateTo('/')
}, { immediate: true })
</script>

<template>
  <div class="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
    <div class="w-full max-w-sm">
      <LoginForm />
    </div>
  </div>
</template>
