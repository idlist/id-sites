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
