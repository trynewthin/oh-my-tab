import { useState, type ReactNode } from "react"
import { Tabs } from "@base-ui/react/tabs"
import { useTranslation } from "react-i18next"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverTitle,
} from "@/components/ui/popover"
import {
  DEFAULT_TAB_APPEARANCE,
  type TabAppearance,
} from "@/lib/tab-appearance"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import LayoutSection from "./tab-appearance/layout-section"
import BorderSection from "./tab-appearance/border-section"
import BackgroundSection from "./tab-appearance/background-section"
import TextSection from "./tab-appearance/text-section"
import IconSection from "./tab-appearance/icon-section"

const appearanceGroups = [
  "layout",
  "border",
  "background",
  "text",
  "icon",
] as const

export default function TabAppearanceControls({
  preview,
  backgroundControls,
  onResetBackground,
  onResetStyle,
  value: tabAppearance,
  onChange: setTabAppearance,
  defaults = DEFAULT_TAB_APPEARANCE,
}: {
  preview: ReactNode
  backgroundControls: ReactNode
  onResetBackground: () => void
  onResetStyle: () => void
  value: TabAppearance
  onChange: (patch: Partial<TabAppearance>) => void
  defaults?: TabAppearance
}) {
  const { t } = useTranslation()
  const color = useHomeSettingsStore((state) => state.color)
  const [resetOpen, setResetOpen] = useState(false)

  return (
    <Tabs.Root
      defaultValue="layout"
      className="-mb-5 flex h-[calc(100%+1.25rem)] min-h-0 flex-col gap-3 sm:-mb-6 sm:h-[calc(100%+1.5rem)]"
    >
      <div className="shrink-0 space-y-3">
        {preview}
        <div className="flex items-stretch gap-2">
          <Tabs.List
            aria-label={t("settings.tabs.appearance.title")}
            className="-ml-3 grid min-w-0 grid-cols-3 gap-x-1 text-sm sm:grid-cols-5"
          >
            {appearanceGroups.map((group) => (
              <Tabs.Tab
                key={group}
                value={group}
                className="relative min-w-0 rounded-sm px-3 py-2 text-center text-muted-foreground transition-colors outline-none after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-transparent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 data-active:text-foreground data-active:after:bg-current"
              >
                {t(`settings.tabs.appearance.groups.${group}`)}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          <Popover open={resetOpen} onOpenChange={setResetOpen}>
            <PopoverTrigger
              aria-label={t("settings.tabs.appearance.resetAll")}
              title={t("settings.tabs.appearance.resetAll")}
              render={
                <Button
                  type="button"
                  variant="ghost"
                  className="ml-auto h-auto shrink-0 gap-1.5 self-stretch border-0 px-2.5 text-xs font-normal text-muted-foreground"
                />
              }
            >
              <ArrowCounterClockwise className="size-3.5" />
              <span className="hidden sm:inline">
                {t("settings.tabs.appearance.resetAll")}
              </span>
            </PopoverTrigger>
            <PopoverContent align="end" className="max-w-[calc(100vw-2rem)]">
              <PopoverTitle>
                {t("settings.tabs.appearance.resetConfirmTitle")}
              </PopoverTitle>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setResetOpen(false)}
                >
                  {t("settings.common.cancel")}
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    onResetStyle()
                    setResetOpen(false)
                  }}
                >
                  {t("settings.tabs.appearance.resetConfirm")}
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      <LayoutSection
        value={tabAppearance}
        onChange={setTabAppearance}
        defaults={defaults}
        color={color}
      />
      <BorderSection
        value={tabAppearance}
        onChange={setTabAppearance}
        defaults={defaults}
      />
      <BackgroundSection
        value={tabAppearance}
        onChange={setTabAppearance}
        defaults={defaults}
        color={color}
        backgroundControls={backgroundControls}
        onResetBackground={onResetBackground}
      />
      <TextSection
        value={tabAppearance}
        onChange={setTabAppearance}
        defaults={defaults}
        color={color}
      />
      <IconSection
        value={tabAppearance}
        onChange={setTabAppearance}
        defaults={defaults}
        color={color}
      />
    </Tabs.Root>
  )
}
