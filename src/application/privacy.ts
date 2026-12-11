import { suggestionOrigins } from "@/lib/search/search-suggestions"
import { remoteUrl } from "@/lib/widgets/model"
import { usePrivacyStore, type NetworkFeature } from "@/stores/privacy-store"

export const NETWORK_ORIGINS = {
  suggestions: suggestionOrigins,
  icons: ["https://a.favicon.im/*", "https://icons.duckduckgo.com/*"],
} satisfies Record<NetworkFeature, string[]>
export const extensionApi = () =>
  (
    globalThis as typeof globalThis & {
      chrome?: {
        permissions?: {
          request: (value: { origins: string[] }) => Promise<boolean>
          remove: (value: { origins: string[] }) => Promise<boolean>
          contains: (value: { origins: string[] }) => Promise<boolean>
        }
        search?: {
          query: (value: {
            text: string
            disposition: "NEW_TAB" | "CURRENT_TAB"
          }) => Promise<void>
        }
      }
    }
  ).chrome

export async function setNetworkFeature(
  feature: NetworkFeature,
  enabled: boolean
) {
  const permissions = extensionApi()?.permissions
  const origins = NETWORK_ORIGINS[feature]
  if (enabled && permissions && !(await permissions.request({ origins })))
    return false
  usePrivacyStore.setState({ [feature]: enabled })
  if (!enabled && permissions) await permissions.remove({ origins })
  return true
}
export async function networkAllowed(feature: NetworkFeature) {
  if (!usePrivacyStore.getState()[feature]) return false
  const permissions = extensionApi()?.permissions
  return (
    !permissions || permissions.contains({ origins: NETWORK_ORIGINS[feature] })
  )
}

export const supportsBrowserSearch = () =>
  typeof extensionApi()?.search?.query === "function"

export async function applyNetworkChoices(choices: {
  suggestions: boolean
  icons: boolean
}) {
  const permissions = extensionApi()?.permissions
  const features: NetworkFeature[] = ["suggestions", "icons"]
  const origins = features.flatMap((feature) =>
    choices[feature] ? NETWORK_ORIGINS[feature] : []
  )
  const granted =
    !origins.length || !permissions || (await permissions.request({ origins }))
  const next = {
    suggestions: granted && choices.suggestions,
    icons: granted && choices.icons,
  }
  usePrivacyStore.setState(next)
  const removed = features.flatMap((feature) =>
    next[feature] ? [] : NETWORK_ORIGINS[feature]
  )
  if (permissions && removed.length)
    await permissions.remove({ origins: removed })
  return granted
}

export const canSelectBrowserSearch = () =>
  import.meta.env.DEV || supportsBrowserSearch()

/** Request one exact HTTPS origin from a direct widget click. */
export async function requestWidgetOrigin(origin: string) {
  const normalized = remoteUrl(origin)
  if (!normalized || new URL(normalized).origin !== origin) return false
  const permissions = extensionApi()?.permissions
  return permissions ? permissions.request({ origins: [`${origin}/*`] }) : true
}
