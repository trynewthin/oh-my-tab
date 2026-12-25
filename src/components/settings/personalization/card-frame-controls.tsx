import { useTranslation } from "react-i18next"
import { useShallow } from "zustand/react/shallow"
import {
  resolveCardFrame,
  type CardFrame,
  type EditableCardScope,
} from "@/lib/appearance/card-frame"
import { uiDepthOptions, uiRadiusOptions } from "@/lib/appearance/ui-appearance"
import { tileAppearanceLevels } from "@/lib/appearance/tile-appearance"
import { tabShadowLevel } from "@/lib/appearance/tab-appearance-tiers"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import AppearanceTabs from "./appearance-tabs"
import ResetOption from "./reset-option"

export default function CardFrameControls({
  scope,
}: {
  scope?: EditableCardScope
}) {
  const { t } = useTranslation()
  const frame = useHomeSettingsStore(
    useShallow((state) => resolveCardFrame(state, scope))
  )
  const custom = useHomeSettingsStore((state) =>
    scope === "folder" ? state.folderFrame : scope && state.tabSizeStyles[scope]
  )
  const sharedShadow = useHomeSettingsStore((state) =>
    tabShadowLevel(state.tabAppearance, state.squareTabAppearance)
  )
  const setCommon = useHomeSettingsStore((state) => state.setCardFrame)
  const setFolder = useHomeSettingsStore((state) => state.setFolderFrame)
  const setTab = useHomeSettingsStore((state) => state.setTabSizeStyle)
  const setFolderShadow = useHomeSettingsStore((state) => state.setFolderShadow)
  const applyCommon = useHomeSettingsStore(
    (state) => state.applyUnifiedTabAppearance
  )

  function update(patch: Partial<CardFrame>) {
    if (!scope) setCommon(patch)
    else if (scope === "folder") setFolder(patch)
    else setTab(scope, patch)
  }

  const radius = t("settings.uiAppearance.radius")
  const border = t("settings.uiAppearance.border")
  const shadow = t("settings.uiAppearance.shadow")
  const customShadow = useHomeSettingsStore((state) =>
    scope === "folder"
      ? state.folderShadow !== "auto"
      : scope && state.tabSizeStyles[scope]?.shadow !== undefined
  )
  return (
    <>
      <AppearanceTabs
        label={radius}
        options={uiRadiusOptions}
        value={frame.radius}
        onChange={(radius) => update({ radius })}
        labelAction={
          custom?.radius !== undefined && (
            <ResetOption
              label={radius}
              onReset={() => update({ radius: undefined })}
            />
          )
        }
      />
      <AppearanceTabs
        label={border}
        options={uiDepthOptions}
        value={frame.border}
        onChange={(border) => update({ border })}
        labelAction={
          custom?.border !== undefined && (
            <ResetOption
              label={border}
              onReset={() => update({ border: undefined })}
            />
          )
        }
      />
      <AppearanceTabs
        label={shadow}
        options={tileAppearanceLevels}
        value={scope ? frame.shadow : sharedShadow}
        labelAction={
          scope &&
          customShadow && (
            <ResetOption
              label={shadow}
              onReset={() =>
                scope === "folder"
                  ? setFolderShadow("auto")
                  : setTab(scope, { shadow: undefined })
              }
            />
          )
        }
        onChange={(shadow) => {
          if (!scope) applyCommon({ strip: { shadow }, square: { shadow } })
          else if (scope === "folder") setFolderShadow(shadow)
          else setTab(scope, { shadow })
        }}
      />
    </>
  )
}
