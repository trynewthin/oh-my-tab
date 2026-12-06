import type { TabAppearance } from "@/lib/tab-appearance"

export type AppearanceSectionProps = {
  value: TabAppearance
  onChange: (patch: Partial<TabAppearance>) => void
  defaults: Readonly<TabAppearance>
}

export const appearance = "settings.tabs.appearance"
