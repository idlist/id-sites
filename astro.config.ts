import { satteri, satteriHeadingIdsPlugin as headingIds } from '@astrojs/markdown-satteri'
import mdx from '@astrojs/mdx'
import sitemap from '@astrojs/sitemap'
import vue from '@astrojs/vue'
import virtualI18n from '@idlist/vue-virtual-i18n'
import { defineConfig } from 'astro/config'
import path from 'node:path'
import markdown from 'unplugin-vue-markdown/vite'
import svgLoader from 'vite-svg-loader'
import { callouts, externalLinks, headingAnchors, wrapTable } from './satteri-plugins'

const licenseNotice = `
// Check the licenses of bundled dependencies at: https://idl.ist/third-party-licenses.md
`.trim()

function toAbsolute(relative: string) {
  return path.resolve(import.meta.dirname, relative)
}

function simplifyName(name: string) {
  return name.replace(/astro_astro_type_script_index_(\d+)_lang/, '$1')
}

// https://astro.build/config
export default defineConfig({
  site: 'https://idl.ist',
  build: {
    format: 'directory',
  },
  server: {
    host: true,
  },
  markdown: {
    shikiConfig: {
      theme: 'one-light',
    },
    processor: satteri({
      features: {
        attributes: true,
      },
      hastPlugins: [
        externalLinks,
        headingIds(),
        headingAnchors,
        wrapTable,
        callouts,
      ],
    }),
  },
  vite: {
    resolve: {
      alias: {
        '@assets': toAbsolute('src/assets'),
      },
    },
    build: {
      license: {
        fileName: 'third-party-licenses.md',
      },
      rolldownOptions: {
        output: {
          postBanner: licenseNotice,
          assetFileNames: '_astro/assets/[name].[hash].[extname]',
        },
      },
    },
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: {
              entryFileNames: (info) => `_astro/js/${simplifyName(info.name)}.[hash].js`,
              chunkFileNames: (info) => `_astro/js/${simplifyName(info.name)}.[hash].js`,
              assetFileNames: '_astro/assets/[name].[hash].[extname]',
            },
          },
        },
      },
    },
    plugins: [
      svgLoader({ svgo: false }),
      virtualI18n({
        folder: './src/home/locales',
        defaultLocale: 'en',
        instances: [
          {
            namespace: 'notes',
            type: 'static',
            folder: './src/layouts/locales',
          },
        ],
        dtsEmitPath: './src/virtual-i18n.d.ts',
      }),
      markdown({
        include: [/\.vmd$/],
      }),
    ],
  },
  integrations: [
    vue({ include: [/\.vue$/, /\.vmd$/] }),
    mdx(),
    sitemap(),
  ],
})
