import { defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'id-sites',
    compatibilityDate: '2026-12-14',
    assets: {
      basePath: './dist',
    },
  },
})
