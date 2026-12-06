export const tileAppearanceLevels = [
  "none",
  "small",
  "medium",
  "large",
] as const
export type TileAppearanceLevel = (typeof tileAppearanceLevels)[number]
export const folderShadowOptions = ["auto", ...tileAppearanceLevels] as const
export type FolderShadow = (typeof folderShadowOptions)[number]
