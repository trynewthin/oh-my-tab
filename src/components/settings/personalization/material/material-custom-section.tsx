import { CaretDown } from "@phosphor-icons/react"
import { useId, useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { cn } from "@/lib/utils"

export default function MaterialCustomSection({
  title,
  customized = false,
  defaultOpen = false,
  children,
}: {
  title?: string
  customized?: boolean
  defaultOpen?: boolean
  children: ReactNode
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(defaultOpen)
  const bodyId = useId()
  const label = title ?? t("settings.material.customParameters")

  return (
    <div
      data-settings-panel
      data-material-custom-section
      className="overflow-hidden rounded-(--ui-radius-panel) border"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-3 text-left text-sm font-medium transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-(--ui-padding-panel)"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span>{label}</span>
          {customized && (
            <span className="inline-flex items-center rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-medium text-primary">
              {t("settings.material.tuned")}
            </span>
          )}
        </span>
        <CaretDown
          aria-hidden="true"
          weight="bold"
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>
      <div
        id={bodyId}
        hidden={!open}
        className={cn(
          "border-t border-ui-border-panel p-3 sm:p-(--ui-padding-panel)",
          open && "flex min-w-0 flex-col gap-4"
        )}
      >
        {open && children}
      </div>
    </div>
  )
}
