import { Tabs } from "@base-ui/react/tabs"
import {
  ArrowCounterClockwise,
  ArrowRight,
  FrameCorners,
  Rows,
  SidebarSimple,
  Sliders,
  Stack,
} from "@phosphor-icons/react"
import { useId, useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import {
  materialRegistry,
  materialStyles,
  supportsMaterial,
  type MaterialStyle,
} from "@/lib/material/registry"
import {
  backgroundMaskLimits,
  defaultSettingsPanelOpacity,
  hasSettingsMaterialOverrides,
  hasSettingsPanelOverrides,
  maxSettingsPanelBlur,
  patchSettingsMaterialParameters,
  resetSettingsMaterialsPatch,
  resolveSettingsBackgroundMask,
  settingsMaterialTargets,
  settingsPanelMaterial,
  type SettingsMaterialParameters,
  type SettingsMaterialSlot,
} from "@/lib/ui-appearance"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { useThemeStore } from "@/stores/theme-store"
import { settingsControlClassName } from "../shared/control-styles"
import SettingItem from "../shared/setting-item"
import SettingRange from "../shared/setting-range"
import SettingSection from "../shared/setting-section"
import { SettingsMaterialParametersFields } from "./settings-material-parameters"
import {
  SettingsMaterialSwatchGrid,
  type SettingsMaterialSwatchOption,
} from "./settings-material-swatch"

type SurfaceTab = "background" | "sidebar" | "panel" | "control"

const maskControls = [
  { key: "strength", label: "settings.material.maskStrength", unit: "%" },
  { key: "blur", label: "settings.material.maskBlur", unit: "px" },
] as const

export default function SettingsMaterialOptions() {
  const { t } = useTranslation()
  const id = useId()
  const [activeSurface, setActiveSurface] = useState<SurfaceTab>("background")
  const [resetOpen, setResetOpen] = useState(false)
  const color = useHomeSettingsStore((state) => state.color)
  const appearance = useThemeStore((state) => state.settingsAppearance)
  const update = useThemeStore((state) => state.setSettingsAppearance)

  const backgroundMaterial = appearance?.backgroundMaterial ?? "none"
  const sidebarMaterial = appearance?.sidebarMaterial ?? "none"
  const controlMaterial = appearance?.controlMaterial ?? "none"
  const panelOpacity = appearance?.panelOpacity ?? defaultSettingsPanelOpacity
  const panelBlur = appearance?.panelBlur ?? 0
  const hasOverrides = hasSettingsMaterialOverrides(appearance)
  const hasPanelOverrides = hasSettingsPanelOverrides(appearance)
  const titlePanelLabel = t("settings.material.panelTitleBackground")

  const hasSlotParameters = (slot: SettingsMaterialSlot) => {
    const params = appearance?.materialParameters?.[slot]
    return Boolean(
      params && Object.values(params).some((value) => value !== undefined)
    )
  }

  const patchParameters = (
    slot: SettingsMaterialSlot,
    patch: SettingsMaterialParameters
  ) => {
    const current =
      useThemeStore.getState().settingsAppearance?.materialParameters
    update({
      materialParameters: patchSettingsMaterialParameters(current, slot, patch),
    })
  }

  const resetMaterialParameters = (
    slot: SettingsMaterialSlot,
    material: Exclude<MaterialStyle, "none">
  ) => {
    patchParameters(slot, { [material]: undefined })
  }

  const itemsFor = (
    slot: SettingsMaterialSlot
  ): SettingsMaterialSwatchOption[] => {
    const items: SettingsMaterialSwatchOption[] = [
      { value: "none", label: t(materialRegistry.none.labelKey) },
    ]
    if (slot === "sidebar") {
      items.push({
        value: settingsPanelMaterial,
        label: t("settings.material.followSettingsPanel"),
      })
    }
    for (const style of materialStyles) {
      if (
        style !== "none" &&
        supportsMaterial(style, settingsMaterialTargets[slot])
      ) {
        items.push({ value: style, label: t(materialRegistry[style].labelKey) })
      }
    }
    return items
  }

  const surfaceTabs = [
    {
      id: "background" as const,
      label: t("settings.material.background"),
      icon: FrameCorners,
      summary: t(materialRegistry[backgroundMaterial].labelKey),
      customized:
        backgroundMaterial !== "none" ||
        appearance?.backgroundMask !== undefined ||
        hasSlotParameters("background"),
    },
    {
      id: "sidebar" as const,
      label: t("settings.material.sidebar"),
      icon: SidebarSimple,
      summary:
        sidebarMaterial === settingsPanelMaterial
          ? t("settings.material.followSettingsPanel")
          : t(materialRegistry[sidebarMaterial].labelKey),
      customized: sidebarMaterial !== "none" || hasSlotParameters("sidebar"),
    },
    {
      id: "panel" as const,
      label: t("settings.material.settingsPanel"),
      icon: Rows,
      summary:
        panelBlur > 0
          ? t("settings.material.panelSummary", {
              opacity: panelOpacity,
              blur: panelBlur,
            })
          : `${panelOpacity}%`,
      customized: hasPanelOverrides,
    },
    {
      id: "control" as const,
      label: t("settings.material.control"),
      icon: Sliders,
      summary: t(materialRegistry[controlMaterial].labelKey),
      customized: controlMaterial !== "none" || hasSlotParameters("control"),
    },
  ]

  const backgroundMask = resolveSettingsBackgroundMask(
    backgroundMaterial,
    appearance?.backgroundMask
  )

  return (
    <SettingSection
      title={t("settings.nav.personalizationMaterial")}
      icon={<Stack />}
      actions={
        <Popover open={resetOpen} onOpenChange={setResetOpen}>
          <PopoverTrigger
            disabled={!hasOverrides}
            render={
              <Button
                type="button"
                variant="outline"
                className={settingsControlClassName}
              />
            }
          >
            <ArrowCounterClockwise aria-hidden="true" />
            {t("settings.material.reset")}
          </PopoverTrigger>
          <PopoverContent align="end" className="max-w-[calc(100vw-2rem)]">
            <PopoverTitle>
              {t("settings.material.resetSettingsMaterialsTitle")}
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
                  update(resetSettingsMaterialsPatch)
                  setResetOpen(false)
                }}
              >
                {t("settings.tabs.appearance.resetConfirm")}
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      }
    >
      <Tabs.Root
        value={activeSurface}
        onValueChange={(value) => {
          if (
            value === "background" ||
            value === "sidebar" ||
            value === "panel" ||
            value === "control"
          ) {
            setActiveSurface(value)
          }
        }}
        className="space-y-4"
      >
        <Tabs.List
          aria-label={t("settings.material.surfaceLayers")}
          className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
        >
          {surfaceTabs.map((tab) => {
            const Icon = tab.icon
            return (
              <Tabs.Tab
                key={tab.id}
                value={tab.id}
                className="group relative flex min-w-0 cursor-pointer flex-col items-start gap-0.5 rounded-(--ui-radius-control) border border-ui-border-control bg-background/70 px-3 py-2 text-left backdrop-blur-sm transition-colors outline-none hover:bg-background/90 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring dark:bg-card/65 dark:hover:bg-card/85 data-active:border-primary/60 data-active:bg-background data-active:text-foreground data-active:shadow-(--ui-shadow-control) dark:data-active:bg-input"
              >
                <span className="flex w-full items-center gap-1.5 text-xs font-medium">
                  <Icon
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-muted-foreground group-data-active:text-primary"
                  />
                  <span className="truncate">{tab.label}</span>
                  {tab.customized && (
                    <span
                      aria-hidden="true"
                      className="ml-auto size-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                  )}
                </span>
                <span className="w-full truncate text-[11px] leading-tight text-muted-foreground">
                  {tab.summary}
                </span>
              </Tabs.Tab>
            )
          })}
        </Tabs.List>

        <Tabs.Panel value="background" className="space-y-4 outline-none">
          <SettingsMaterialSwatchGrid
            slot="background"
            label={t("settings.material.background")}
            value={backgroundMaterial}
            items={itemsFor("background")}
            appearance={appearance}
            onChange={(next) => {
              if (next !== settingsPanelMaterial) {
                update({ backgroundMaterial: next })
              }
            }}
          />
          {backgroundMaterial !== "none" && (
            <>
              <div className="space-y-3 border-t border-ui-border-panel pt-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-medium text-muted-foreground">
                    {t("settings.material.backgroundMask")}
                  </h4>
                  {appearance?.backgroundMask !== undefined && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-muted-foreground"
                      onClick={() => update({ backgroundMask: undefined })}
                    >
                      <ArrowCounterClockwise aria-hidden="true" />
                      {t("settings.material.resetMask")}
                    </Button>
                  )}
                </div>
                {maskControls.map(({ key, label, unit }) => {
                  const controlId = `${id}-mask-${key}`
                  return (
                    <SettingItem
                      key={key}
                      label={t(label)}
                      htmlFor={controlId}
                      wide
                    >
                      <SettingRange
                        id={controlId}
                        label={t(label)}
                        min={0}
                        max={backgroundMaskLimits[key]}
                        value={backgroundMask[key]}
                        unit={unit}
                        accentColor={color}
                        onChange={(next) =>
                          update({
                            backgroundMask: { ...backgroundMask, [key]: next },
                          })
                        }
                      />
                    </SettingItem>
                  )
                })}
              </div>
              <div className="border-t border-ui-border-panel pt-3">
                <SettingsMaterialParametersFields
                  slot="background"
                  material={backgroundMaterial}
                  appearance={appearance}
                  onPatch={(patch) => patchParameters("background", patch)}
                  onReset={() =>
                    resetMaterialParameters("background", backgroundMaterial)
                  }
                />
              </div>
            </>
          )}
        </Tabs.Panel>

        <Tabs.Panel value="sidebar" className="space-y-4 outline-none">
          <SettingsMaterialSwatchGrid
            slot="sidebar"
            label={t("settings.material.sidebar")}
            value={sidebarMaterial}
            items={itemsFor("sidebar")}
            appearance={appearance}
            onChange={(next) => update({ sidebarMaterial: next })}
          />
          {sidebarMaterial === settingsPanelMaterial ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-(--ui-radius-control) border border-ui-border-panel bg-background/55 px-3.5 py-2.5 text-xs text-muted-foreground dark:bg-card/55">
              <span>
                {t("settings.material.followPanelSummary", {
                  opacity: panelOpacity,
                  blur: panelBlur,
                })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={settingsControlClassName}
                onClick={() => setActiveSurface("panel")}
              >
                {t("settings.material.editSettingsPanel")}
                <ArrowRight aria-hidden="true" />
              </Button>
            </div>
          ) : (
            sidebarMaterial !== "none" && (
              <div className="border-t border-ui-border-panel pt-3">
                <SettingsMaterialParametersFields
                  slot="sidebar"
                  material={sidebarMaterial}
                  appearance={appearance}
                  onPatch={(patch) => patchParameters("sidebar", patch)}
                  onReset={() =>
                    resetMaterialParameters("sidebar", sidebarMaterial)
                  }
                />
              </div>
            )
          )}
        </Tabs.Panel>

        <Tabs.Panel value="panel" className="space-y-3 outline-none">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-medium text-muted-foreground">
              {t("settings.material.settingsPanel")}
            </h4>
            {hasPanelOverrides && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground"
                onClick={() =>
                  update({
                    panelOpacity: undefined,
                    panelBlur: undefined,
                    panelTitleBackground: undefined,
                  })
                }
              >
                <ArrowCounterClockwise aria-hidden="true" />
                {t("settings.material.resetParameters")}
              </Button>
            )}
          </div>
          <SettingItem
            label={t("settings.material.panelOpacity")}
            htmlFor={`${id}-panelOpacity`}
            wide
          >
            <SettingRange
              id={`${id}-panelOpacity`}
              label={t("settings.material.panelOpacity")}
              min={0}
              max={100}
              value={panelOpacity}
              unit="%"
              accentColor={color}
              onChange={(next) => update({ panelOpacity: next })}
            />
          </SettingItem>
          <SettingItem
            label={t("settings.material.panelBlur")}
            htmlFor={`${id}-panelBlur`}
            wide
          >
            <SettingRange
              id={`${id}-panelBlur`}
              label={t("settings.material.panelBlur")}
              min={0}
              max={maxSettingsPanelBlur}
              value={panelBlur}
              unit="px"
              accentColor={color}
              onChange={(next) => update({ panelBlur: next })}
            />
          </SettingItem>
          <SettingItem label={titlePanelLabel} labelId={`${id}-panel-title`}>
            <Switch
              aria-labelledby={`${id}-panel-title`}
              checked={appearance?.panelTitleBackground ?? false}
              className="justify-self-end"
              onCheckedChange={(panelTitleBackground) =>
                update({ panelTitleBackground })
              }
            />
          </SettingItem>
        </Tabs.Panel>

        <Tabs.Panel value="control" className="space-y-4 outline-none">
          <SettingsMaterialSwatchGrid
            slot="control"
            label={t("settings.material.control")}
            value={controlMaterial}
            items={itemsFor("control")}
            appearance={appearance}
            onChange={(next) => {
              if (next !== settingsPanelMaterial) {
                update({ controlMaterial: next })
              }
            }}
          />
          {controlMaterial !== "none" && (
            <div className="border-t border-ui-border-panel pt-3">
              <SettingsMaterialParametersFields
                slot="control"
                material={controlMaterial}
                appearance={appearance}
                onPatch={(patch) => patchParameters("control", patch)}
                onReset={() =>
                  resetMaterialParameters("control", controlMaterial)
                }
              />
            </div>
          )}
        </Tabs.Panel>
      </Tabs.Root>
    </SettingSection>
  )
}
