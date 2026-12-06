// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    rules: {
      // Optional props are typed with TypeScript; an explicit `undefined` default adds nothing.
      'vue/require-default-prop': 'off',
    },
  },
  // Vendored shadcn-vue registry components: kept as published so they can be updated with the CLI.
  { ignores: ['app/components/ui/**'] },
)
