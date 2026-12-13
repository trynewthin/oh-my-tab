import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { useTranslation } from "react-i18next"

export default function ResetOption({
  label,
  onReset,
}: {
  label: string
  onReset: () => void
}) {
  const { t } = useTranslation()
  const action = t("settings.tabs.resetOption", { label })
  return (
    <button
      type="button"
      title={action}
      aria-label={action}
      onClick={onReset}
      className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ArrowCounterClockwise className="size-3.5" />
    </button>
  )
}
