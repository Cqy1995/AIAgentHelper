import { defineNitroConfig } from 'nitropack/config'

export default defineNitroConfig({
  compatibilityDate: '2026-04-10',
  srcDir: 'server',
  devServer: {
    port: 3001,
  },
  routeRules: {
    '/api/**': {
      cors: true,
    },
  },
})
