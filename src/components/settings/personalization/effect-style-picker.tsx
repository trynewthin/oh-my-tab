import { CaretDown, Check } from "@phosphor-icons/react"
import EffectSurface from "@/components/effects/effect-surface"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useTranslation } from "react-i18next"
import {
  homeMaterialStyles,
  materialRegistry,
  type HomeMaterial,
} from "@/lib/material/registry"

export default function EffectStylePicker({
  value,
  color,
  onChange,
  labelKey = "settings.effects.label",
}: {
  value: HomeMaterial
  color: string
  onChange: (value: HomeMaterial) => void
  labelKey?: string
}) {
  const { t } = useTranslation()
  const label = t(labelKey)

  return (
    <Popover>
      <PopoverTrigger
        aria-label={t("settings.effects.selectAria", { label })}
        render={
          <Button
            variant="outline"
            className="w-full min-w-0 justify-between"
          />
        }
      >
        <span className="truncate text-xs">
          {t(materialRegistry[value].labelKey)}
        </span>
        <CaretDown className="size-4 shrink-0 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="bottom"
        className="w-(--anchor-width) gap-2 p-2"
      >
        <div role="radiogroup" aria-label={label} className="grid gap-2">
          {homeMaterialStyles.map((style) => {
            const selected = style === value
            return (
              <button
                key={style}
                type="button"
                role="radio"
                aria-checked={selected}
                className="relative isolate h-9 w-full overflow-hidden rounded-(--ui-radius-control) border border-border/60 text-left shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => onChange(style)}
              >
                <EffectSurface
                  scope="preview"
                  thumbnail
                  effectStyle={style}
                  color={color}
                  textureId={`effect-option-${style}`}
                  coverage={100}
                />
                <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-between gap-1.5 px-3 text-sm font-medium">
                  <span className="min-w-0 truncate">
                    {t(materialRegistry[style].labelKey)}
                  </span>
                  {selected && (
                    <Check aria-hidden="true" className="size-4 shrink-0" />
                  )}
                </span>
              </button>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}
