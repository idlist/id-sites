import type { InstanceMap, LocaleInstance, MessageContext, Messages, SlotHandlerRecord } from '..'

interface JsGeneratorContext {
  instance: LocaleInstance
  messages: Messages
  slotHandlers: SlotHandlerRecord
  supportedLocales: Set<string>
}

interface DtsGeneratorContext {
  virtualModuleId: string
  context: MessageContext
  instanceMap: InstanceMap
  slotHandlers: SlotHandlerRecord
}

export interface CodeGenerator {
  js: (context: JsGeneratorContext) => string
  dts: (context: DtsGeneratorContext) => string
}

export function defineGenerator(generator: CodeGenerator) {
  return generator
}
