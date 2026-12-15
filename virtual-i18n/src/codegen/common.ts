import type { LocaleInstance, Messages, SlotHandlerRecord } from '..'
import { strSlot } from '../slots'
import { codelines, joinText } from '../utils'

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

const switchTargets: Record<LocaleInstance['type'], string> = {
  vue: 'locale.value',
  static: 'locale',
}

export function generateJsInCommon(supportedLocales: Set<string>) {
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

export function generateMessageFunctions(
  messages: Messages,
  slotHandlers: SlotHandlerRecord,
  type: LocaleInstance['type'],
) {
  const target = switchTargets[type]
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
  switch (${target}) {
    ${tmplBranches}
    default: return '${key}'
  }
},
`)
  }

  return tmplFunctions
}

export function generateDtsInCommon(supportedLocales: Set<string>) {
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

export function generateDtsForMessages(messages: Messages, slotHandlers: SlotHandlerRecord) {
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
