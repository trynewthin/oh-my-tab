import {
  cardFrameOverridesSchema,
  type CardFrame,
} from "@/lib/appearance/card-frame"
import { z } from "zod"
import {
  DEFAULT_FOLDER_BORDER,
  sanitizeFolderBorder,
  validFolderBorder,
} from "@/lib/appearance/folder-border"
import {
  folderShadowOptions,
  type FolderShadow,
} from "@/lib/appearance/tile-appearance"

export const DEFAULT_FOLDER_RADIUS = 16
export const MAX_FOLDER_RADIUS = 48

export const folderFields = {
  folderFrame: cardFrameOverridesSchema.optional(),
  folderStyle: z.enum(["linked", "noise", "classic", "none"]),
  folderRadius: z.number().min(0).max(MAX_FOLDER_RADIUS).optional(),
  folderBorder: z
    .custom<Parameters<typeof sanitizeFolderBorder>[0]>(validFolderBorder)
    .optional(),
  folderShadow: z.enum(folderShadowOptions).optional(),
}

export type FolderStyle = z.infer<typeof folderFields.folderStyle>

export const defaultFolderStyle = {
  folderFrame: {} as Partial<CardFrame>,
  folderStyle: "linked" as FolderStyle,
  folderBorder: DEFAULT_FOLDER_BORDER,
  folderShadow: "auto" as FolderShadow,
}

export function clampFolderRadius(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(MAX_FOLDER_RADIUS, Math.max(0, value))
    : DEFAULT_FOLDER_RADIUS
}

export function sanitizeFolderSettings(
  saved: Partial<Record<keyof typeof folderFields, unknown>> | null,
  radius: number
) {
  return {
    folderFrame:
      cardFrameOverridesSchema.safeParse(saved?.folderFrame).data ?? {},
    folderStyle:
      folderFields.folderStyle.safeParse(saved?.folderStyle).data ??
      defaultFolderStyle.folderStyle,
    folderRadius: radius,
    folderBorder: sanitizeFolderBorder(saved?.folderBorder),
    folderShadow:
      folderFields.folderShadow.safeParse(saved?.folderShadow).data ??
      defaultFolderStyle.folderShadow,
  }
}
