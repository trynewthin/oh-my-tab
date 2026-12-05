import {
  createElement,
  Suspense,
  useMemo,
  useState,
  type CSSProperties,
} from "react"
import { useTranslation } from "react-i18next"

import AppSidebarLayout, {
  type ApplicationNavigationGroup,
  type ApplicationNavigationItem,
} from "@/components/application/app-sidebar-layout"
import { controlMaterialImage } from "@/components/effects/control-material-image"
import {
  previewStarTrailDefaults,
  resolveMaterials,
} from "@/lib/material/config"
import {
  starTrailSpeedRange,
  type MaterialStyle,
  type StarTrailSettings,
} from "@/lib/material/registry"
import { useMaterialDefaults } from "@/components/effects/use-material-defaults"
import { MaterialPreviewContext } from "./personalization/material-preview-context"
import type { SettingsSection } from "@/lib/settings-sections"
import {
  defaultSettingsPanelOpacity,
  settingsMaterialTargets,
  settingsPanelMaterial,
} from "@/lib/ui-appearance"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { useSystemOverlayStore } from "@/stores/system-overlay-store"
import { useThemeStore } from "@/stores/theme-store"

import {
  availableSettingsNav,
  resolveSettingsSection,
  settingsIcon,
  type SettingsNavNode,
} from "./settings-routes"
import { settingsViews } from "./settings-views"
import SettingsMaterialSurface from "./settings-material-surface"
import "./settings-materials.css"

function settingsNavigation(
  t: (key: string) => string,
  routes: SettingsNavNode[]
): ApplicationNavigationGroup<SettingsSection>[] {
  const navigationItem = (
    route: SettingsNavNode
  ): ApplicationNavigationItem<SettingsSection> => {
    const Icon = settingsIcon(route.icon)
    return {
      id: route.id as SettingsSection,
      label: t(route.labelKey),
      icon: Icon ? createElement(Icon, { "aria-hidden": true }) : undefined,
      children: route.children?.map(navigationItem),
    }
  }
  return routes.map((node) => {
    const items = node.children?.length ? node.children : [node]
    return {
      id: node.id,
      label: node.children?.length ? t(node.labelKey) : undefined,
      items: items.map(navigationItem),
    }
  })
}

export default function SettingsApplication({
  onClose,
}: {
  onClose: () => void
}) {
  const { t } = useTranslation()
  const requestedSection = useSystemOverlayStore(
    (state) => state.settingsSection
  )
  const setSection = useSystemOverlayStore((state) => state.setSettingsSection)
  const accentColor = useHomeSettingsStore((state) => state.color)
  const tabTexture = useHomeSettingsStore((state) => state.tabTexture)
  const appearance = useThemeStore((state) => state.settingsAppearance)
  const sidebarMaterial = appearance?.sidebarMaterial
  const controlParameters = appearance?.materialParameters?.control
  const defaults = useMaterialDefaults()
  const controlMaterial = appearance?.controlMaterial ?? "none"
  const controlImage = useMemo(
    () =>
      controlMaterialImage(
        resolveMaterials(
          settingsMaterialTargets.control,
          defaults,
          controlParameters
        )[controlMaterial],
        accentColor
      ),
    [controlMaterial, accentColor, defaults, controlParameters]
  )
  const routes = availableSettingsNav()
  const section = resolveSettingsSection(requestedSection, routes)
  const View = settingsViews[section]
  const [materialPreview, setMaterialPreview] =
    useState<MaterialStyle>(tabTexture)
  const [starTrails, setStarTrails] = useState<StarTrailSettings>(
    previewStarTrailDefaults
  )

  return (
    <AppSidebarLayout
      applicationId="settings"
      size="extra-large"
      appearance={appearance}
      windowStyle={
        {
          "--settings-control-image": controlImage,
          "--settings-panel-opacity": `${appearance?.panelOpacity ?? defaultSettingsPanelOpacity}%`,
          "--settings-panel-blur": appearance?.panelBlur
            ? `blur(${appearance.panelBlur}px)`
            : undefined,
          "--settings-title-panel-opacity": appearance?.panelTitleBackground
            ? `${Math.max(defaultSettingsPanelOpacity, appearance.panelOpacity ?? 0)}%`
            : undefined,
        } as CSSProperties
      }
      background={
        appearance?.backgroundMaterial &&
        appearance.backgroundMaterial !== "none" ? (
          <SettingsMaterialSurface
            placement="background"
            material={appearance.backgroundMaterial}
            backgroundMask={appearance.backgroundMask}
            parameters={appearance.materialParameters?.background}
          />
        ) : undefined
      }
      sidebarBackground={
        sidebarMaterial && sidebarMaterial !== "none" ? (
          <SettingsMaterialSurface
            placement="sidebar"
            material={sidebarMaterial}
            parameters={appearance?.materialParameters?.sidebar}
            panelOpacity={appearance?.panelOpacity}
            panelBlur={appearance?.panelBlur}
          />
        ) : undefined
      }
      sidebarStyle="panel"
      contentFlushBottom={section === "personalization-material"}
      sidebarTranslucent={
        sidebarMaterial === "liquid-glass" ||
        sidebarMaterial === settingsPanelMaterial
      }
      sidebarFooter={{
        id: "about",
        label: t("settings.nav.about"),
        icon: (
          <>
            <img
              src={`${import.meta.env.BASE_URL}icons/mark-32.png`}
              alt=""
              className="size-5 dark:hidden"
              width={20}
              height={20}
            />
            <img
              src={`${import.meta.env.BASE_URL}icons/mark-dark-32.png`}
              alt=""
              className="hidden size-5 dark:block"
              width={20}
              height={20}
            />
          </>
        ),
      }}
      onClose={onClose}
      title={t("settings.dialog.title")}
      description={t("settings.dialog.description")}
      closeLabel={t("settings.common.close")}
      closeAriaLabel={t("settings.dialog.closeAria")}
      navigationAriaLabel={t("settings.sidebar.categoriesAria")}
      navigationProgressAriaLabel={t("settings.dialog.sidebarScrollProgress")}
      navigation={settingsNavigation(t, routes)}
      activeRoute={section}
      onRouteChange={(route) => {
        if (route === "personalization-material") {
          setMaterialPreview(tabTexture)
        }
        setSection(route)
      }}
      accentColor={accentColor}
    >
      <div
        data-settings-content
        data-settings-title-panels={
          appearance?.panelTitleBackground ? "" : undefined
        }
        className="contents"
      >
        <MaterialPreviewContext.Provider
          value={{
            value: materialPreview,
            setValue: setMaterialPreview,
            starTrails,
            setStarTrails: ({ speed, mode }) => {
              if (Number.isFinite(speed)) {
                setStarTrails({
                  mode,
                  speed: Math.min(
                    starTrailSpeedRange.max,
                    Math.max(starTrailSpeedRange.min, speed)
                  ),
                })
              }
            },
          }}
        >
          <Suspense
            fallback={
              <div role="status" className="space-y-4 p-1">
                <span className="sr-only">{t("shell.apps.loading")}</span>
                <div className="h-8 w-1/3 rounded-(--ui-radius-control) bg-muted" />
                <div className="h-24 rounded-(--ui-radius-panel) bg-muted" />
              </div>
            }
          >
            <View />
          </Suspense>
        </MaterialPreviewContext.Provider>
      </div>
    </AppSidebarLayout>
  )
}
