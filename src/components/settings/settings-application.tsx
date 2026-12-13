import { createElement, Suspense } from "react"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { getItemGridDimensions, occupancyMark } from "@/lib/grid/registry"
import type { TabSize } from "@/lib/grid/types"

import type {
  ApplicationNavigationGroup,
  ApplicationNavigationItem,
} from "@/components/app-window/app-navigation"
import AppSidebarLayout from "@/components/app-window/app-sidebar-layout"
import { useMaterialDefaults } from "@/components/effects/use-material-defaults"
import { isMaterialCustomized } from "@/lib/material/config"
import type { TunableMaterialStyle } from "@/lib/material/registry"
import type {
  SettingsNavNode,
  SettingsNavRoute,
  SettingsSection,
} from "@/lib/settings-sections"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { useSystemOverlayStore } from "@/stores/system-overlay-store"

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

function MaterialGlyph({ style }: { style: TunableMaterialStyle }) {
  switch (style) {
    case "burning":
      return (
        <>
          <rect
            x={3.5}
            y={11.5}
            width={3.5}
            height={3.5}
            rx={0.7}
            fill="currentColor"
            opacity={0.45}
          />
          <rect
            x={8.25}
            y={11.5}
            width={3.5}
            height={3.5}
            rx={0.7}
            fill="currentColor"
            opacity={0.75}
          />
          <rect
            x={13}
            y={11.5}
            width={3.5}
            height={3.5}
            rx={0.7}
            fill="currentColor"
          />
          <rect
            x={8.25}
            y={6.75}
            width={3.5}
            height={3.5}
            rx={0.7}
            fill="currentColor"
            opacity={0.55}
          />
          <rect
            x={13}
            y={6.75}
            width={3.5}
            height={3.5}
            rx={0.7}
            fill="currentColor"
            opacity={0.85}
          />
          <rect
            x={13}
            y={2.5}
            width={3.5}
            height={3.5}
            rx={0.7}
            fill="currentColor"
            opacity={0.4}
          />
        </>
      )
    case "burning-v2":
      return (
        <>
          <rect
            x={4}
            y={12}
            width={3.2}
            height={3.2}
            rx={0.7}
            fill="currentColor"
            opacity={0.45}
          />
          <rect
            x={8.4}
            y={12}
            width={3.2}
            height={3.2}
            rx={0.7}
            fill="currentColor"
          />
          <rect
            x={12.8}
            y={12}
            width={3.2}
            height={3.2}
            rx={0.7}
            fill="currentColor"
            opacity={0.75}
          />
          <rect
            x={8.4}
            y={7.6}
            width={3.2}
            height={3.2}
            rx={0.7}
            fill="currentColor"
            opacity={0.8}
          />
          <rect
            x={12.8}
            y={7.6}
            width={3.2}
            height={3.2}
            rx={0.7}
            fill="currentColor"
            opacity={0.45}
          />
          <circle cx={6} cy={6.2} r={1.3} fill="currentColor" opacity={0.7} />
          <circle cx={10.2} cy={4} r={1.1} fill="currentColor" />
        </>
      )
    case "topo-contour":
      return (
        <>
          <path
            d="M3 13.5C5.5 9.5 7 7 10.5 7.5C13.5 8 14.5 5 17 4"
            stroke="currentColor"
            strokeWidth={1.4}
            strokeLinecap="round"
          />
          <path
            d="M3 16.5C6.5 13 8.5 11 11.8 11.4C14.8 11.8 15.8 9.2 17 8.5"
            stroke="currentColor"
            strokeWidth={1.4}
            strokeLinecap="round"
            opacity={0.75}
          />
          <ellipse
            cx={12.8}
            cy={14.5}
            rx={2.6}
            ry={1.5}
            stroke="currentColor"
            strokeWidth={1.3}
            opacity={0.55}
          />
        </>
      )
    case "sun-caustics":
      return (
        <>
          <path
            d="M3.5 7C5.8 5 8 5 10 7C12 9 14.2 9 16.5 7"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
          />
          <path
            d="M3.5 11C5.8 9 8 9 10 11C12 13 14.2 13 16.5 11"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            opacity={0.75}
          />
          <path
            d="M3.5 15C5.8 13 8 13 10 15C12 17 14.2 17 16.5 15"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            opacity={0.48}
          />
        </>
      )
    case "liquid-glass":
      return (
        <>
          <rect
            x={3.5}
            y={4.5}
            width={13}
            height={11}
            rx={3.5}
            stroke="currentColor"
            strokeWidth={1.5}
          />
          <path
            d="M6.8 8L9.6 6.8M6.5 11.4L12.2 9.1"
            stroke="currentColor"
            strokeWidth={1.4}
            strokeLinecap="round"
            opacity={0.7}
          />
        </>
      )
    case "fair-isle":
      return (
        <>
          <path
            d="M10 3.5L15.5 10L10 16.5L4.5 10Z"
            stroke="currentColor"
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
          <path
            d="M10 7L12.5 10L10 13L7.5 10Z"
            fill="currentColor"
            opacity={0.75}
          />
        </>
      )
  }
}

function MaterialNavIcon({ style }: { style: TunableMaterialStyle }) {
  const { t } = useTranslation()
  const defaults = useMaterialDefaults()
  const customized = isMaterialCustomized(style, defaults)
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      {customized && <title>{t("settings.tabs.customized")}</title>}
      <MaterialGlyph style={style} />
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
    if (route.materialStyle) {
      return {
        id: route.id,
        label: t(route.labelKey),
        icon: <MaterialNavIcon style={route.materialStyle} />,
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
  const routes = availableSettingsNav()
  const section = resolveSettingsSection(requestedSection, routes)
  const View = settingsViews[section]

  return (
    <AppSidebarLayout
      applicationId="settings"
      size="extra-large"
      surface={{ accent: accentColor }}
      sidebarStyle="panel"
      contentFlushBottom={
        section.startsWith("personalization-material") ||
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
      onRouteChange={setSection}
      accentColor={accentColor}
    >
      <div data-settings-content className="contents">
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
      </div>
    </AppSidebarLayout>
  )
}
