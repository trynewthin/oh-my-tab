import {
  BookmarkSimple,
  Checks,
  CircleHalf,
  FolderPlus,
  GearSix,
  GridFour,
  PencilSimple,
  Plus,
  type Icon,
} from "@phosphor-icons/react"
import type { SystemActionId } from "@/lib/system-actions"

export const systemActionIcons = {
  "toggle-theme": CircleHalf,
  "add-tab": BookmarkSimple,
  "add-folder": FolderPlus,
  "open-components": Plus,
  "tidy-grid": GridFour,
  "toggle-selection": Checks,
  "toggle-edit": PencilSimple,
  "open-settings": GearSix,
} as const satisfies Record<SystemActionId, Icon>
