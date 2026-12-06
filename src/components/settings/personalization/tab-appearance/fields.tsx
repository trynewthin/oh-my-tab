import type { ReactNode } from "react"
import { Tabs } from "@base-ui/react/tabs"
import { useTranslation } from "react-i18next"
import ColorPicker from "@/components/ui/color-picker"
import AppearanceResetButton from "@/components/settings/personalization/appearance-reset-button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { DEFAULT_TAB_APPEARANCE } from "@/lib/tab-appearance"
import { settingsControlClassName } from "@/components/settings/shared/control-styles"

export type Option<T extends string = string> = { value: T; labelKey: string }

export function SelectField<T extends string>({
  id,
  value,
  options,
  onChange,
}: {
  id: string
  value: T
  options: readonly Option<T>[]
  onChange: (value: T) => void
}) {
  const { t } = useTranslation()
  const selected = options.find((option) => option.value === value)

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        const option = options.find((candidate) => candidate.value === next)
        if (option) onChange(option.value)
      }}
    >
      <SelectTrigger
        id={id}
        className={`w-full min-w-0 ${settingsControlClassName}`}
      >
        <SelectValue>{selected ? t(selected.labelKey) : value}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {t(option.labelKey)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function ColorModeField({
  id,
  label,
  value,
  inheritValue,
  inheritLabelKey,
  onChange,
}: {
  id: string
  label: string
  value: string
  inheritValue: "theme" | "item"
  inheritLabelKey: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation()
  const custom = /^#[0-9a-f]{6}$/i.test(value)
  const fallback = DEFAULT_TAB_APPEARANCE.backgroundEndColor

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Select
        value={custom ? "custom" : inheritValue}
        onValueChange={(next) => {
          if (next === "custom") onChange(custom ? value : fallback)
          else if (next === inheritValue) onChange(inheritValue)
        }}
      >
        <SelectTrigger
          id={id}
          className={`w-full min-w-0 ${settingsControlClassName}`}
        >
          <SelectValue>
            {custom
              ? t("settings.tabs.appearance.colorCustom")
              : t(inheritLabelKey)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={inheritValue}>{t(inheritLabelKey)}</SelectItem>
          <SelectItem value="custom">
            {t("settings.tabs.appearance.colorCustom")}
          </SelectItem>
        </SelectContent>
      </Select>
      {custom && (
        <ColorPicker
          label={label}
          value={value}
          onChange={onChange}
          className={settingsControlClassName}
        />
      )}
    </div>
  )
}

export function AppearanceGroup({
  value,
  resetLabel,
  onReset,
  children,
}: {
  value: string
  resetLabel: string
  onReset: () => void
  children: ReactNode
}) {
  return (
    <Tabs.Panel
      value={value}
      className="-mr-4 min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto overscroll-contain pr-4 outline-none sm:-mr-6 sm:pr-6"
    >
      <div className="flex min-h-full flex-col gap-3 pt-2 pb-5 sm:pb-6">
        <div className="space-y-3">{children}</div>
        <AppearanceResetButton label={resetLabel} onReset={onReset} />
      </div>
    </Tabs.Panel>
  )
}
