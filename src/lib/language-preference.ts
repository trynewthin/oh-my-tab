export type LanguagePreference = "system" | "zh-CN" | "en"
export type AppLanguage = "zh-CN" | "en"

export const LANGUAGE_PREFERENCES = ["system", "zh-CN", "en"] as const
export const APP_LANGUAGES = ["zh-CN", "en"] as const
export const FALLBACK_LANGUAGE: AppLanguage = "zh-CN"

export function isLanguagePreference(
  value: unknown
): value is LanguagePreference {
  return (LANGUAGE_PREFERENCES as readonly unknown[]).includes(value)
}
