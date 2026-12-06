import { storageOptions } from "@/lib/storage"
import { create } from "zustand"
import { persist } from "zustand/middleware"

export type NetworkFeature = "suggestions" | "icons"

type PrivacyState = {
  suggestions: boolean
  icons: boolean
  browserSearch: boolean
  setBrowserSearch: (value: boolean) => void
}
export const usePrivacyStore = create<PrivacyState>()(
  persist(
    (set) => ({
      suggestions: false,
      icons: false,
      browserSearch: true,
      setBrowserSearch: (browserSearch) => set({ browserSearch }),
    }),
    {
      ...storageOptions(),
      name: "omt.privacy",
    }
  )
)
