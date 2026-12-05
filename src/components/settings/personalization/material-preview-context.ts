import { createContext, useContext } from "react"
import type { MaterialStyle, StarTrailSettings } from "@/lib/material/registry"

export type MaterialPreviewContextValue = {
  value: MaterialStyle
  setValue: (value: MaterialStyle) => void
  starTrails: StarTrailSettings
  setStarTrails: (value: StarTrailSettings) => void
}

export const MaterialPreviewContext =
  createContext<MaterialPreviewContextValue | null>(null)

export function useMaterialPreview() {
  const context = useContext(MaterialPreviewContext)
  if (!context)
    throw new Error("Material preview must be used inside its provider")
  return context
}
