import type { InstanceMap, LocaleInstance, MessageContext, Messages, SlotHandlerRecord } from '..'

export interface JsGeneratorContext {
  instance: LocaleInstance
  messages: Messages
  slotHandlers: SlotHandlerRecord
  supportedLocales: Set<string>
}

export interface DtsGeneratorContext extends MessageContext {
  virtualModuleId: string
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
