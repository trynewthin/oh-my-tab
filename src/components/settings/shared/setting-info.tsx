import type { ReactNode } from "react"
import { Info } from "@phosphor-icons/react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export default function SettingInfo({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  const infoLabel = t("settings.common.info", { label })
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        closeDelay={100}
        aria-label={infoLabel}
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            className="rounded-full text-muted-foreground"
          />
        }
      >
        <Info className="size-4" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-80 max-w-[calc(100vw-2rem)] gap-3 p-3"
        aria-label={infoLabel}
      >
        <div className="text-xs leading-5 text-muted-foreground">
          {children}
        </div>
      </PopoverContent>
    </Popover>
  )
}
