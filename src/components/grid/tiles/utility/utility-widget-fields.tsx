import { useTranslation } from "react-i18next"
import type { UtilityWidgetItem } from "@/lib/widgets/types"
import { useUtilityWidgetDraft } from "./use-utility-widget-draft"
import {
  ClockFields,
  CountdownFields,
  PomodoroFields,
  WorldClockFields,
} from "./time-widget-fields"
import { WeatherFields, RssFields } from "./remote-widget-fields"
import { NoteFields, PhotoFields } from "./content-widget-fields"
import { WorkdayFields } from "./workday-fields"
import "./editor.css"

function WidgetFields({
  draft,
  patch,
  setError,
}: ReturnType<typeof useUtilityWidgetDraft>) {
  switch (draft.kind) {
    case "clock":
      return <ClockFields draft={draft} patch={patch} />
    case "countdown":
      return <CountdownFields draft={draft} patch={patch} />
    case "note":
      return <NoteFields draft={draft} patch={patch} />
    case "workday":
      return <WorkdayFields draft={draft} patch={patch} />
    case "pomodoro":
      return <PomodoroFields draft={draft} patch={patch} />
    case "weather":
      return <WeatherFields draft={draft} patch={patch} />
    case "photo":
      return <PhotoFields draft={draft} patch={patch} setError={setError} />
    case "rss":
      return <RssFields draft={draft} patch={patch} />
    case "world-clock":
      return <WorldClockFields draft={draft} patch={patch} />
  }
}

export default function UtilityWidgetFields({
  item,
}: {
  item: UtilityWidgetItem
}) {
  const { t } = useTranslation()
  const state = useUtilityWidgetDraft(item)

  return (
    <div className="utility-editor-fields">
      <WidgetFields {...state} />
      {(item.kind === "weather" || item.kind === "rss") && (
        <p className="utility-editor-help">{t("widgets.previewOnly")}</p>
      )}
      {state.error && (
        <p role="status" className="utility-editor-error">
          {t(`widgets.errors.${state.error}`)}
        </p>
      )}
    </div>
  )
}
