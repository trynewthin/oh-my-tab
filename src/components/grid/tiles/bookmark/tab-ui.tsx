import { Globe } from "@phosphor-icons/react"
import type { TabItem } from "@/lib/grid/types"
import type { TabAppearance } from "@/lib/appearance/tab-appearance"
import { useTabStyle } from "@/components/grid/shared/use-tab-style"
import TabContent from "@/components/grid/shared/tab-content"
import TabIcon from "@/components/grid/shared/tab-icon"

export default function TabUI({
  item,
  preview = false,
  previewUrl = item.url,
  compact = false,
  appearance: appearanceOverride,
  iconBaseSize,
}: {
  item: TabItem
  preview?: boolean
  previewUrl?: string
  compact?: boolean
  appearance?: TabAppearance
  iconBaseSize?: number
}) {
  const {
    appearance: savedAppearance,
    coverage,
    showHost,
    texture,
  } = useTabStyle(item.size)
  const appearance = appearanceOverride ?? savedAppearance
  const fill =
    appearance.backgroundColor === "item"
      ? item.color
      : appearance.backgroundColor
  const mode = appearance.backgroundMode
  const hasFill = mode !== "transparent" && appearance.backgroundOpacity > 0
  const hasMaterial = coverage > 0 && (item.texture ?? texture) !== "none"
  const background = {
    textured: hasMaterial && (!hasFill || appearance.backgroundOpacity < 100),
    color: hasFill
      ? mode === "default"
        ? undefined
        : fill
      : hasMaterial
        ? item.color
        : undefined,
    endColor:
      hasFill && mode === "gradient"
        ? appearance.backgroundEndColor
        : undefined,
    themed:
      !hasFill || mode === "default" || appearance.backgroundOpacity < 100,
  }
  const content = (
    <TabContent
      name={item.name}
      host={
        showHost && URL.canParse(previewUrl)
          ? new URL(previewUrl).hostname
          : undefined
      }
      size={item.size}
      compact={compact}
      appearance={appearance}
      iconBaseSize={iconBaseSize}
      icon={
        <TabIcon
          background={background}
          fallback={
            !item.url ? <Globe className="size-full opacity-50" /> : undefined
          }
          url={item.url}
          src={item.icon}
          className="h-full w-full"
          imageStyle={{
            objectFit: appearance.iconFit,
            borderRadius: `${appearance.iconRadius}%`,
          }}
        />
      }
    />
  )
  if (preview) return content
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={item.name}
      title={item.name}
      className="absolute inset-0 z-10 block rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      {content}
    </a>
  )
}
