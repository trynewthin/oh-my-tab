import { create } from "zustand"

// Only the live home grid publishes measurements. Editor previews are independent.
export const useGridViewportStore = create<{
  availableWidth: number
  viewportWidth: number
  viewportHeight: number
}>(() => ({ availableWidth: 0, viewportWidth: 0, viewportHeight: 0 }))
