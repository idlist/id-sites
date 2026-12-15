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
) {
  const tmplFunctions: string[] = []

  for (const [key, langTokensRecord] of messages.entries()) {
    const tmplBranches: string[] = []

    for (const [lang, tokens] of Object.entries(langTokensRecord)) {
      const tmplValues = generateJsMessageValue(slotHandlers, key, tokens)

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

export const generatorForVue = defineGenerator({
  js(context) {
    const { instance, messages, slotHandlers, supportedLocales } = context
    const tmplShared = generateJsShared(supportedLocales)
    const tmplMessages = generateJsMessages(messages, slotHandlers)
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
      const dtsShards = generateDtsShared(supportedLocales)
      const dtsMessages = generateDtsMessages(messages, slotHandlers)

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
