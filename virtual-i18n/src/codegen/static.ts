import type { Messages, SlotHandlerRecord } from '..'
import { strSlot } from '../slots'
import { appendNamespace, code, codelines, joinText } from '../utils'
import { defineGenerator } from './define'
import { escapeBranches, escapeMessage, generateSharedDts, generateSharedJs } from './shared'

function generateMessagesJs(
  messages: Messages,
  slotHandlers: SlotHandlerRecord,
  supportedLocales: Set<string>,
) {
  // The shape of the generated JS will be
  // Record<Locale, Record<key: string, VirtualMessage>

  const tmplLocalesRecord: Record<string, string[]> = {}

  for (const lang of supportedLocales.values()) {
    tmplLocalesRecord[lang] = []
  }

  for (const [key, langTokensRecord] of messages.entries()) {
    for (const lang of supportedLocales) {
      const tokens = langTokensRecord[lang]
      const tmplValues: string[] = []

      if (tokens == null) {
        tmplLocalesRecord[lang].push(codelines`
${key}: () => '${key}',
`)
        continue
      }

      for (const token of tokens) {
        if (token.type === 'text') {
          const escapedMessage = escapeMessage(token.text)
          tmplValues.push(escapedMessage)
        }

        if (token.type === 'slot') {
          const handler = slotHandlers[token.slotType] ?? strSlot

          const tmplSlot = handler.generateCode({
            key,
            name: token.slotName,
            branches: escapeBranches(token.branches, token.slotName),
          })
          tmplValues.push(tmplSlot)
        }
      }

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

function generateMessagesDts(messages: Messages, slotHandlers: SlotHandlerRecord) {
  const dtsFunctions: string[] = []

  for (const [key, langTokensRecord] of messages.entries()) {
    const slotTypeMap = new Map<string, Set<string>>()

    for (const tokens of Object.values(langTokensRecord)) {
      for (const token of tokens) {
        if (token.type !== 'slot') continue

        const handler = slotHandlers[token.slotType] ?? strSlot
        const typeString = handler.generateType({
          branches: token.branches,
        })

        const slotType = slotTypeMap.getOrInsert(token.slotName, new Set())
        slotType.add(typeString)
      }
    }

    const paramsDefs = slotTypeMap.entries()
      .map(([name, types]) => `${name}: ${[...types].join(' | ')}`)
      .toArray()
      .join(', ')

    dtsFunctions.push(codelines`
${key}: ${paramsDefs ? `(params: { ${paramsDefs} })` : '()'} => string,
`)
  }

  return dtsFunctions
}

export const generatorForStatic = defineGenerator({
  js(context) {
    const { messages, slotHandlers, supportedLocales } = context
    const tmplShards = generateSharedJs(supportedLocales)
    const tmplMessages = generateMessagesJs(messages, slotHandlers, supportedLocales)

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
      const dtsShards = generateSharedDts(supportedLocales)
      const dtsMessages = generateMessagesDts(messages, slotHandlers)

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
