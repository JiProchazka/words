<script setup lang="ts">
const supabase = useSupabaseClient()
const email = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

// The login page watches `useSupabaseUser()` and navigates once the session is set.
async function submit() {
  loading.value = true
  error.value = ''
  const { error: err } = await supabase.auth.signInWithPassword({
    email: email.value.trim(),
    password: password.value,
  })
  loading.value = false
  if (err) error.value = err.message
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Login to your account</CardTitle>
      <CardDescription>
        Enter your email below to login to your account
      </CardDescription>
    </CardHeader>
    <CardContent>
      <form @submit.prevent="submit">
        <FieldGroup>
          <Field>
            <FieldLabel for="email">
              Email
            </FieldLabel>
            <Input
              id="email"
              v-model="email"
              type="email"
              placeholder="m@example.com"
              autocomplete="email"
              required
            />
          </Field>
          <Field>
            <FieldLabel for="password">
              Password
            </FieldLabel>
            <Input
              id="password"
              v-model="password"
              type="password"
              autocomplete="current-password"
              required
            />
          </Field>
          <Field>
            <FieldError v-if="error">
              {{ error }}
            </FieldError>
            <Button type="submit" :disabled="loading">
              {{ loading ? 'Logging in…' : 'Login' }}
            </Button>
          </Field>
        </FieldGroup>
      </form>
    </CardContent>
  </Card>
</template>
