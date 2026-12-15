import type { Messages, SlotHandlerRecord } from '..'
import { strSlot } from '../slots'
import { appendNamespace, code, codelines, joinText } from '../utils'
import { defineGenerator } from './define'
import { escapeBranches, escapeMessage, generateSharedDts, generateSharedJs } from './shared'

function generateMessagesJs(
  messages: Messages,
  slotHandlers: SlotHandlerRecord,
) {
  const tmplFunctions: string[] = []

  for (const [key, langTokensRecord] of messages.entries()) {
    const tmplBranches: string[] = []

    for (const [lang, tokens] of Object.entries(langTokensRecord)) {
      const tmplValues: string[] = []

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

      tmplBranches.push(codelines`
case '${lang}': return \`${joinText(tmplValues)}\`
`)
    }

    tmplFunctions.push(codelines`
${key}: (params) => {
  switch (locale.value) {
    ${tmplBranches}
    default: return '${key}'
  }
},
`)
  }

  return tmplFunctions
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

export const generatorForVue = defineGenerator({
  js(context) {
    const { instance, messages, slotHandlers, supportedLocales } = context
    const tmplShared = generateSharedJs(supportedLocales)
    const tmplMessages = generateMessagesJs(messages, slotHandlers)
    const tmplLocale = instance.defaultLocale!

    return code`
import { ref } from 'vue'

${tmplShared}

export const locale = ref('${tmplLocale}')

export const m = {
  ${tmplMessages}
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
      if (instance.type !== 'vue') continue

      const id = appendNamespace(virtualModuleId, instance)
      const messages = messagesPerInstance.get(instance.namespace)!
      const supportedLocales = supportedLocalesPerInstance[instance.namespace]
      const dtsShards = generateSharedDts(supportedLocales)
      const dtsMessages = generateMessagesDts(messages, slotHandlers)

      dtsModules.push(code`
declare module '${id}' {
  import type { Ref } from 'vue'

  ${dtsShards}

  export const locale: Ref<SupportedLocale>

  export const m: {
    ${dtsMessages}
  }
}
`)
    }

    return dtsModules.join('\n')
  },
})
