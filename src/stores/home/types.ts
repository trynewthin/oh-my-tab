import type { HomeSettings } from "@/lib/home-settings"

export type SetHomeSettings = (
  update:
    Partial<HomeSettings> | ((state: HomeSettings) => Partial<HomeSettings>)
) => void
