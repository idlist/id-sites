import { appendNamespace, code } from '../utils'
import {
  generateDtsForMessages,
  generateDtsInCommon,
  generateJsInCommon,
  generateMessageFunctions,
} from './common'
import { defineGenerator } from './define'

export const generatorForStatic = defineGenerator({
  js(context) {
    const { messages, slotHandlers, supportedLocales } = context
    const tmplCommon = generateJsInCommon(supportedLocales)
    const tmplMessages = generateMessageFunctions(messages, slotHandlers, 'static')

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
