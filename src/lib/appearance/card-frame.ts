import { z } from "zod"
import {
  defaultUiAppearance,
  uiDepthOptions,
  uiRadiusOptions,
} from "@/lib/appearance/ui-appearance"
import { isSquareTabSize, type TabSize } from "@/lib/grid/types"
import type {
  FolderShadow,
  TileAppearanceLevel,
} from "@/lib/appearance/tile-appearance"

export const cardFrameSchema = z.strictObject({
  radius: z.enum(uiRadiusOptions),
  border: z.enum(uiDepthOptions),
})
export const cardFrameOverridesSchema = cardFrameSchema.partial()
export type CardFrame = z.infer<typeof cardFrameSchema>
export const defaultCardFrame: Readonly<CardFrame> = {
  radius: defaultUiAppearance,
  border: defaultUiAppearance,
}
export type CardScope = TabSize | "folder"

export function cardScope(
  item: { kind: string; size?: string } | null | undefined
): CardScope | undefined {
  if (item?.kind === "folder") return "folder"
  if (
    item?.kind === "tab" &&
    (item.size === "small" ||
      item.size === "medium" ||
      isSquareTabSize(item.size))
  )
    return item.size
}

type FrameSettings = {
  cardFrame: CardFrame
  folderFrame: Partial<CardFrame>
  folderShadow: FolderShadow
  tabAppearance: { shadow: TileAppearanceLevel }
  squareTabAppearance: { shadow: TileAppearanceLevel }
  tabSizeStyles: Partial<
    Record<TabSize, Partial<CardFrame> & { shadow?: TileAppearanceLevel }>
  >
}

export function resolveCardFrame(home: FrameSettings, scope?: CardScope) {
  const folder = scope === "folder"
  const overrides = folder
    ? home.folderFrame
    : scope && home.tabSizeStyles[scope]
  const baseShadow = isSquareTabSize(scope)
    ? home.squareTabAppearance.shadow
    : home.tabAppearance.shadow
  const shadow = folder
    ? home.folderShadow === "auto"
      ? baseShadow
      : home.folderShadow
    : ((scope && home.tabSizeStyles[scope]?.shadow) ?? baseShadow)
  return {
    radius: overrides?.radius ?? home.cardFrame.radius,
    border: overrides?.border ?? home.cardFrame.border,
    shadow,
  }
}

// The previous UI used these theme levels for all cards. Capture them once
// instead of consulting the theme each time a card is rendered.
export function legacyCardFrame(theme: Record<string, unknown>): CardFrame {
  return {
    radius:
      cardFrameSchema.shape.radius.safeParse(theme.uiRadius).data ??
      defaultCardFrame.radius,
    border:
      cardFrameSchema.shape.border.safeParse(theme.uiBorder).data ??
      defaultCardFrame.border,
  }
}
