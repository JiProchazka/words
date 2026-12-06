<script setup lang="ts">
import { ChevronsUpDownIcon, LogOutIcon, SettingsIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const user = useSupabaseUser()
const supabase = useSupabaseClient()

const email = computed(() => user.value?.email ?? '')

async function logout() {
  await supabase.auth.signOut()
  await navigateTo('/login')
}
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="ghost" class="gap-2" aria-label="User menu">
        <span class="max-w-48 truncate text-sm font-medium">{{ email }}</span>
        <ChevronsUpDownIcon class="size-4 text-muted-foreground" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" :side-offset="4" class="min-w-48">
      <DropdownMenuItem as-child>
        <NuxtLink to="/settings">
          <SettingsIcon />
          Settings
        </NuxtLink>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem @select="logout">
        <LogOutIcon />
        Logout
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
