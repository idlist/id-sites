import { appendNamespace, code } from '../utils'
import {
  generateDtsForMessages,
  generateDtsInCommon,
  generateJsInCommon,
  generateMessageFunctions,
} from './common'
import { defineGenerator } from './define'

export const generatorForVue = defineGenerator({
  js({ instance, messages, slotHandlers, supportedLocales }) {
    const tmplCommon = generateJsInCommon(supportedLocales)
    const tmplMessages = generateMessageFunctions(messages, slotHandlers, 'vue')
    const tmplLocale = instance.defaultLocale!

    return code`
import { ref } from 'vue'

${tmplCommon}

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
      const dtsCommon = generateDtsInCommon(supportedLocales)
      const dtsMessages = generateDtsForMessages(messages, slotHandlers)

      dtsModules.push(code`
declare module '${id}' {
  import type { Ref } from 'vue'

  ${dtsCommon}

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
