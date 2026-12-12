import { useHomeGridGeometry } from "@/hooks/use-home-grid-geometry"
import { GridFour } from "@phosphor-icons/react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  GRID_COMPONENT_COLUMNS,
  GRID_SCALE_STEP,
  isGridComponentColumnCount,
  resolveGridGeometry,
  MAX_GRID_SCALE,
  MIN_GRID_SCALE,
} from "@/lib/grid/grid-layout"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import { useTranslation } from "react-i18next"
import SettingItem from "../shared/setting-item"
import SettingRange from "../shared/setting-range"
import SettingSection from "../shared/setting-section"

export default function GridPane() {
  const { t } = useTranslation()
  const wideGridColumns = useHomeSettingsStore((state) => state.wideGridColumns)
  const narrowGridColumns = useHomeSettingsStore(
    (state) => state.narrowGridColumns
  )
  const setWideGridColumns = useHomeSettingsStore(
    (state) => state.setWideGridColumns
  )
  const setNarrowGridColumns = useHomeSettingsStore(
    (state) => state.setNarrowGridColumns
  )
  const {
    availableWidth,
    componentColumns,
    scale,
    userScale,
    widthLimit,
    narrow,
    metrics,
  } = useHomeGridGeometry()
  const capped = scale < userScale - 1e-4
  // A compact two-column grid can still be using the wide preference.
  const useNarrow =
    narrow ||
    (metrics.compact &&
      resolveGridGeometry(availableWidth, wideGridColumns, 1, userScale).narrow)
  const candidates = capped
    ? GRID_COMPONENT_COLUMNS.filter((count) => count < componentColumns)
    : []
  const suggestion =
    candidates.findLast(
      (count) =>
        resolveGridGeometry(availableWidth, count, count, userScale).scale >=
        userScale - 1e-4
    ) ?? candidates.at(-1)
  const setGridScale = useHomeSettingsStore((state) => state.setGridScale)
  const settings = [
    {
      id: "home-grid-wide-columns",
      label: t("settings.home.gridWideColumns"),
      hint: t("settings.home.gridWideColumnsHint"),
      value: wideGridColumns,
      options: GRID_COMPONENT_COLUMNS,
      setValue: setWideGridColumns,
    },
    {
      id: "home-grid-narrow-columns",
      label: t("settings.home.gridNarrowColumns"),
      hint: t("settings.home.gridNarrowColumnsHint"),
      value: narrowGridColumns,
      options: GRID_COMPONENT_COLUMNS.filter(
        (columns) => columns <= wideGridColumns
      ),
      setValue: setNarrowGridColumns,
    },
  ] as const

  return (
    <SettingSection title={t("settings.home.gridTitle")} icon={<GridFour />}>
      <SettingItem
        label={t("settings.home.gridScale")}
        htmlFor="home-grid-scale"
        description={t("settings.home.gridScaleHint")}
      >
        <SettingRange
          id="home-grid-scale"
          label={t("settings.home.gridScale")}
          min={MIN_GRID_SCALE}
          max={MAX_GRID_SCALE}
          step={GRID_SCALE_STEP}
          value={userScale}
          limit={capped ? widthLimit : null}
          onChange={setGridScale}
          editable={false}
          formatValue={(value) => `${Math.round(value * 100)}%`}
        />
      </SettingItem>
      {capped && (
        <div
          role="status"
          className="-mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs leading-5 text-muted-foreground"
        >
          <span>
            {t("settings.home.gridScaleLimit", {
              count: componentColumns,
              actual: Math.round(scale * 100),
            })}
          </span>
          {suggestion && (
            <button
              type="button"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
              onClick={() =>
                (useNarrow ? setNarrowGridColumns : setWideGridColumns)(
                  suggestion
                )
              }
            >
              {t("settings.home.gridSwitchColumns", { count: suggestion })}
            </button>
          )}
        </div>
      )}
      {settings.map((setting) => (
        <SettingItem
          key={setting.id}
          label={setting.label}
          htmlFor={setting.id}
          description={setting.hint}
        >
          <Select
            value={String(setting.value)}
            onValueChange={(value) => {
              const columns = Number(value)
              if (isGridComponentColumnCount(columns)) setting.setValue(columns)
            }}
          >
            <SelectTrigger id={setting.id} className="w-full min-w-0">
              <SelectValue>
                {t("settings.home.gridColumns", {
                  count: setting.value,
                })}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {setting.options.map((columns) => (
                <SelectItem key={columns} value={String(columns)}>
                  {t("settings.home.gridColumns", { count: columns })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingItem>
      ))}
    </SettingSection>
  )
}
