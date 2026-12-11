import type { HomeSettings } from "@/lib/home"

export type SetHomeSettings = (
  update:
    Partial<HomeSettings> | ((state: HomeSettings) => Partial<HomeSettings>)
) => void
