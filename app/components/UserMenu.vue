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

// The login token can be up to an hour old, so ask Supabase once for the current display name.
const freshName = useState('user-display-name', () => '')
onMounted(async () => {
  if (freshName.value || !user.value) return
  const { data } = await supabase.auth.getUser()
  freshName.value = data.user?.user_metadata?.display_name ?? ''
})
const name = computed(() => freshName.value || user.value?.user_metadata?.display_name || email.value)

async function logout() {
  freshName.value = ''
  await supabase.auth.signOut()
  await navigateTo('/login')
}
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="ghost" class="h-auto gap-3 py-1.5" aria-label="User menu">
        <span class="grid max-w-48 text-left text-sm leading-tight">
          <span class="truncate font-medium">{{ name }}</span>
          <span class="truncate text-xs text-muted-foreground">{{ email }}</span>
        </span>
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
