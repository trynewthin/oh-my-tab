export default function FolderBorder() {
  return (
    <div
      aria-hidden="true"
      data-folder-border
      className="pointer-events-none absolute inset-0 z-30 rounded-(--ui-radius-tile)"
      style={{
        borderStyle: "solid",
        borderWidth: "var(--ui-tile-border-width)",
        borderColor: "var(--ui-border-tile)",
      }}
    />
  )
}
