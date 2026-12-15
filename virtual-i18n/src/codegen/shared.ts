import type { Messages, SlotHandlerRecord } from '..'
import { strSlot } from '../slots'
import type { Token } from '../tokenizer'
import { codelines } from '../utils'

export function escapeMessage(message: string): string {
  return message
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\$\{/g, '\\${')
}

export function escapeBranches(
  branches: Record<string, string>,
  name: string,
): Record<string, string> {
  const escapedBranches: Record<string, string> = {}

  for (const [branchName, branchString] of Object.entries(branches)) {
    escapedBranches[branchName] = escapeMessage(branchString)
      .replace(/#/g, () => `\${params.${name}}`)
  }

  return escapedBranches
}

export function generateJsShared(supportedLocales: Set<string>) {
  const localeValues = supportedLocales.values()
    .map(lang => `'${lang}'`)
    .toArray()
    .join(', ')

  return codelines`
export const allLocales = new Set([${localeValues}])

export const supportedLocales = new Set([${localeValues}])

export function toMessage(stringOrMessage) {
  if (typeof stringOrMessage === 'string') {
    return stringOrMessage
  } else {
    return stringOrMessage()
  }
}`
}

export function generateJsMessageValue(
  slotHandlers: SlotHandlerRecord,
  key: string,
  tokens: Token[],
) {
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

  return tmplValues
}

export function generateDtsShared(supportedLocales: Set<string>) {
  const localeTypes = supportedLocales.values()
    .map(lang => `'${lang}'`)
    .toArray()
    .join(' | ') || 'never'

  return codelines`
export type VirtualMessage = () => string

export type SupportedLocale = ${localeTypes}

export const allLocales: Set<SupportedLocale>

export const supportedLocales: Set<string>

export function toMessage(stringOrMessage: string | VirtualMessage): string
`
}

export function generateDtsMessages(messages: Messages, slotHandlers: SlotHandlerRecord) {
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
