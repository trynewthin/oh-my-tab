import { useHomeSettingsStore } from "@/stores/home-settings-store"

export default function FolderBorder() {
  const radius = useHomeSettingsStore((state) => state.tabAppearance.radius)
  return (
    <div
      aria-hidden="true"
      data-folder-border
      className="pointer-events-none absolute inset-0 z-30"
      style={{
        borderRadius: radius,
        borderStyle: "solid",
        borderWidth: "var(--ui-tile-border-width)",
        borderColor: "var(--ui-border-tile)",
      }}
    />
  )
}
