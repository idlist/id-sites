import type { Messages, SlotHandlerRecord } from '..'
import { strSlot } from '../slots'
import { appendNamespace, code, codelines, joinText } from '../utils'
import { escapeBranches, escapeMessage, generateDtsInCommon, generateJsInCommon } from './common'
import { defineGenerator } from './define'

function generateMessageFunctions(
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
  switch (locale) {
    ${tmplBranches}
    default: return '${key}'
  }
},
`)
  }

  return tmplFunctions
}

function generateDtsForMessages(messages: Messages, slotHandlers: SlotHandlerRecord) {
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
    const tmplCommon = generateJsInCommon(supportedLocales)
    const tmplMessages = generateMessageFunctions(messages, slotHandlers)

    // Generated code for type: 'static' is for SSG,
    // so the cost of creating a new closure on each `useI18n()` call is at build time.
    // This is optimizable, but I'm keeping current design so that the code is simpler
    // and I can reuse the generation of the message functions.
    return code`
${tmplCommon}

export function useI18n(locale) {
  return {
    m: {
      ${tmplMessages}
    }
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
      const dtsCommon = generateDtsInCommon(supportedLocales)
      const dtsMessages = generateDtsForMessages(messages, slotHandlers)

      dtsModules.push(code`
declare module '${id}' {
  ${dtsCommon}

  interface MessageCollection {
    m: {
      ${dtsMessages}
    }
  }

  export function useI18n(locale: SupportedLocale): MessageCollection
}
`)
    }

    return dtsModules.join('\n')
  },
})
