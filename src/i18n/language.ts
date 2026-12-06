import {
  FALLBACK_LANGUAGE,
  type AppLanguage,
  type LanguagePreference,
} from "@/lib/language-preference"

export {
  APP_LANGUAGES,
  FALLBACK_LANGUAGE,
  LANGUAGE_PREFERENCES,
  isLanguagePreference,
  type AppLanguage,
  type LanguagePreference,
} from "@/lib/language-preference"

// `navigator.languages` is ordered by preference; `navigator.language`
// is the fallback.
export function browserLanguages(): readonly string[] {
  if (typeof navigator === "undefined") return []
  const languages = navigator.languages
  if (languages?.length) return languages
  return navigator.language ? [navigator.language] : []
}

// Only simplified Chinese and English; traditional variants (zh-TW, zh-HK,
// zh-Hant) and unknown languages fall back to zh-CN.
export function resolveAppLanguage(
  preference: LanguagePreference,
  languages: readonly string[] = browserLanguages()
): AppLanguage {
  if (preference !== "system") return preference
  for (const language of languages) {
    const subtag = language.toLowerCase().replace(/_/g, "-").split("-")[0]
    if (subtag === "en") return "en"
    if (subtag === "zh") return "zh-CN"
  }
  return FALLBACK_LANGUAGE
}
