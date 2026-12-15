import type { Messages, SlotHandlerRecord } from '..'
import { appendNamespace, code, codelines, joinText } from '../utils'
import { defineGenerator } from './define'

import {
  generateDtsMessages,
  generateDtsShared,
  generateJsMessageValue,
  generateJsShared,
} from './shared'

function generateJsMessages(
  messages: Messages,
  slotHandlers: SlotHandlerRecord,
  supportedLocales: Set<string>,
) {
  // The shape of the generated JS will be
  // Record<Locale, Record<key: string, VirtualMessage>>.

  const tmplLocalesRecord: Record<string, string[]> = {}

  for (const lang of supportedLocales.values()) {
    tmplLocalesRecord[lang] = []
  }

  for (const [key, langTokensRecord] of messages.entries()) {
    for (const lang of supportedLocales) {
      const tokens = langTokensRecord[lang]

      if (tokens == null) {
        tmplLocalesRecord[lang].push(codelines`
${key}: () => '${key}',
`)
        continue
      }

      const tmplValues = generateJsMessageValue(slotHandlers, key, tokens)

      tmplLocalesRecord[lang].push(codelines`
${key}: (params) => \`${joinText(tmplValues)}\`,
  `)
    }
  }

  const tmplLocales: string[] = []

  for (const lang of supportedLocales.values()) {
    tmplLocales.push(codelines`
'${lang}': {
  ${tmplLocalesRecord[lang]}
},
`)
  }

  return tmplLocales
}

export const generatorForStatic = defineGenerator({
  js(context) {
    const { messages, slotHandlers, supportedLocales } = context
    const tmplShards = generateJsShared(supportedLocales)
    const tmplMessages = generateJsMessages(messages, slotHandlers, supportedLocales)

    return code`
${tmplShards}

const messages = {
  ${tmplMessages}
}

export function useI18n(locale) {
  return {
    m: messages[locale],
  }
}
`
  },
  dts(context) {
    const {
      virtualModuleId,
      supportedLocalesPerInstance,
      messagesPerInstance,
      instanceMap,
      slotHandlers,
    } = context
    const dtsModules: string[] = []

    for (const instance of instanceMap.values()) {
      if (instance.type !== 'static') continue

      const id = appendNamespace(virtualModuleId, instance)
      const messages = messagesPerInstance.get(instance.namespace)!
      const supportedLocales = supportedLocalesPerInstance[instance.namespace]
      const dtsShards = generateDtsShared(supportedLocales)
      const dtsMessages = generateDtsMessages(messages, slotHandlers)

      dtsModules.push(code`
declare module '${id}' {
  ${dtsShards}

  interface UseVirtualI18nReturn {
    m: {
      ${dtsMessages}
    }
  }

  export function useI18n(locale: SupportedLocale): UseVirtualI18nReturn
}
`)
    }

    return dtsModules.join('\n')
  },
})
