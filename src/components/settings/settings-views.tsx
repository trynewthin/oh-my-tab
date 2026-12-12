/* eslint-disable react-refresh/only-export-components -- exports a settings view map, not components */
import { lazy, type ReactElement } from "react"
import type { SettingsSection } from "@/lib/settings-sections"
const AboutSettings = lazy(() => import("./about/about-settings"))
const AppSettings = lazy(() => import("./general/app-settings"))
const GeneralSettings = lazy(() => import("./general/general-settings"))
const HomeSettings = lazy(() => import("./home/home-settings"))
const PopupSettings = lazy(() => import("./popup/popup-settings"))
const PersonalizationSettings = lazy(
  () => import("./personalization/personalization-settings")
)
const MaterialPane = lazy(
  () => import("./personalization/material/material-pane")
)
const SearchEngineSettings = lazy(
  () => import("./search/search-engine-settings")
)

export const settingsViews: Record<SettingsSection, () => ReactElement> = {
  "general-basic": () => <GeneralSettings />,
  "home-top": () => <HomeSettings />,
  "popup-appearance": () => <PopupSettings />,
  "search-engines": () => <SearchEngineSettings />,
  "general-apps": () => <AppSettings />,
  "personalization-appearance": () => (
    <PersonalizationSettings pane="appearance" />
  ),
  "personalization-material": () => <MaterialPane />,
  "personalization-tabs": () => <PersonalizationSettings pane="tabs" />,
  "personalization-tabs-square-small": () => (
    <PersonalizationSettings pane="tabs" size="square-small" />
  ),
  "personalization-tabs-square-medium": () => (
    <PersonalizationSettings pane="tabs" size="square-medium" />
  ),
  "personalization-tabs-small": () => (
    <PersonalizationSettings pane="tabs" size="small" />
  ),
  "personalization-tabs-medium": () => (
    <PersonalizationSettings pane="tabs" size="medium" />
  ),
  "personalization-tabs-square-large": () => (
    <PersonalizationSettings pane="tabs" size="square-large" />
  ),
  "personalization-folders": () => <PersonalizationSettings pane="folders" />,
  about: () => <AboutSettings />,
}
