<script setup lang="ts">
import { Button } from '@/components/ui/button'

const supabase = useSupabaseClient()

async function logout() {
  await supabase.auth.signOut()
  // The auth middleware sends us to /login as soon as the user is gone.
  await navigateTo('/login')
}
</script>

<template>
  <div class="min-h-screen bg-background text-foreground">
    <header class="border-b">
      <div class="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
        <NuxtLink to="/" class="text-base font-semibold tracking-tight">
          Words
        </NuxtLink>
        <Button variant="ghost" size="sm" @click="logout">
          Logout
        </Button>
      </div>
    </header>
    <main class="mx-auto max-w-4xl px-4 py-8">
      <slot />
    </main>
  </div>
</template>
