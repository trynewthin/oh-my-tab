import { createElement, Suspense, useState } from "react"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { getItemGridDimensions, occupancyMark } from "@/lib/grid/registry"
import type { TabSize } from "@/lib/grid/types"

import type {
  ApplicationNavigationGroup,
  ApplicationNavigationItem,
} from "@/components/app-window/app-navigation"
import AppSidebarLayout from "@/components/app-window/app-sidebar-layout"
import {
  starTrailSpeedRange,
  type MaterialStyle,
  type StarTrailSettings,
} from "@/lib/material/registry"
import { previewStarTrailDefaults } from "@/lib/material/config"
import type {
  SettingsNavNode,
  SettingsNavRoute,
  SettingsSection,
} from "@/lib/settings-sections"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { useSystemOverlayStore } from "@/stores/system-overlay-store"

import { MaterialPreviewContext } from "./personalization/material/material-preview-context"
import {
  availableSettingsNav,
  resolveSettingsSection,
  settingsIcon,
} from "./settings-routes"
import { settingsViews } from "./settings-views"
import "./settings-materials.css"

function TabSizeIcon({ size }: { size: TabSize }) {
  const { t } = useTranslation()
  const customized = useHomeSettingsStore(
    (state) => !!state.tabSizeStyles[size]
  )
  const { width, height } = getItemGridDimensions({ kind: "tab", size })
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      {customized && <title>{t("settings.tabs.customized")}</title>}
      <rect
        x={10 - width * 2}
        y={10 - height * 2}
        width={width * 4}
        height={height * 4}
        rx={1.5}
        stroke="currentColor"
        strokeWidth={1.5}
      />
      {customized && (
        <circle
          cx={17}
          cy={3}
          r={3}
          fill="var(--application-accent)"
          stroke="var(--popover)"
        />
      )}
    </svg>
  )
}

function settingsNavigation(
  t: TFunction,
  routes: readonly SettingsNavNode[]
): ApplicationNavigationGroup<SettingsSection>[] {
  const navigationItem = (
    route: SettingsNavRoute
  ): ApplicationNavigationItem<SettingsSection> => {
    if (route.tabSize) {
      const { width, height } = getItemGridDimensions({
        kind: "tab",
        size: route.tabSize,
      })
      return {
        id: route.id,
        label: t(route.labelKey, { size: occupancyMark(width, height) }),
        icon: <TabSizeIcon size={route.tabSize} />,
      }
    }
    const Icon = settingsIcon(route.icon)
    return {
      id: route.id,
      label: t(route.labelKey),
      children: route.submenu?.map(navigationItem),
      icon: Icon ? createElement(Icon, { "aria-hidden": true }) : undefined,
    }
  }
  return routes.map((node) => {
    const items = node.children ?? [node]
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
      surface={{ accent: accentColor }}
      sidebarStyle="panel"
      contentFlushBottom={
        section === "personalization-material" ||
        section === "personalization-folders" ||
        section.startsWith("personalization-tabs")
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
      <div data-settings-content className="contents">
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
