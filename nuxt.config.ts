import tailwindcss from '@tailwindcss/vite'

/**
 * Sent with every response. The CSP here only carries the directives that need no nonces; it stops
 * framing, <base> hijacking, plugins and forms posting elsewhere.
 */
const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': 'frame-ancestors \'none\'; base-uri \'self\'; form-action \'self\'; object-src \'none\'',
}

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@nuxt/icon/module', 'shadcn-nuxt', '@vueuse/nuxt', '@nuxtjs/supabase'],
  devtools: { enabled: true },
  app: {
    pageTransition: { name: 'page', mode: 'out-in' },
    layoutTransition: { name: 'layout', mode: 'out-in' },
  },
  css: ['~/assets/css/tailwind.css'],
  routeRules: {
    '/**': { headers: securityHeaders },
    // Everything under /api and /mcp is one user's private data.
    '/api/**': { headers: { ...securityHeaders, 'Cache-Control': 'no-store' } },
    '/mcp': { headers: { ...securityHeaders, 'Cache-Control': 'no-store' } },
  },
  compatibilityDate: '2025-07-15',
  vite: {
    plugins: [tailwindcss()],
  },
  shadcn: {
    prefix: '',
    componentDir: '@/components/ui',
  },
  supabase: {
    // Redirects are handled by app/middleware/auth.global.ts.
    redirect: false,
    // The database is reached through Drizzle on the server, not through the Supabase client.
    types: false,
  },
})
