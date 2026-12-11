import { useTranslation } from "react-i18next"
import type { WidgetFieldsProps } from "./use-utility-widget-draft"
import { Input } from "@/components/ui/input"
import { ChoiceField, Field } from "./editor-controls"

export function WeatherFields({ draft, patch }: WidgetFieldsProps<"weather">) {
  const { t } = useTranslation()
  return (
    <>
      <Field label={t("widgets.locationName")}>
        <Input
          maxLength={40}
          value={draft.locationName}
          onChange={(event) => patch({ locationName: event.target.value })}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("widgets.latitude")}>
          <Input
            type="number"
            step="any"
            min={-90}
            max={90}
            value={draft.latitude ?? ""}
            onChange={(event) =>
              patch({
                latitude:
                  event.target.value === "" ? null : event.target.valueAsNumber,
              })
            }
          />
        </Field>
        <Field label={t("widgets.longitude")}>
          <Input
            type="number"
            step="any"
            min={-180}
            max={180}
            value={draft.longitude ?? ""}
            onChange={(event) =>
              patch({
                longitude:
                  event.target.value === "" ? null : event.target.valueAsNumber,
              })
            }
          />
        </Field>
      </div>
      <ChoiceField
        label={t("widgets.temperatureUnit")}
        value={draft.unit}
        options={[
          { value: "celsius", label: "°C" },
          { value: "fahrenheit", label: "°F" },
        ]}
        onChange={(value) =>
          patch({
            unit: value === "fahrenheit" ? "fahrenheit" : "celsius",
          })
        }
      />
      <p className="utility-editor-help">{t("widgets.weatherPrivacy")}</p>
    </>
  )
}

export function RssFields({ draft, patch }: WidgetFieldsProps<"rss">) {
  const { t } = useTranslation()
  return (
    <>
      <Field label={t("widgets.feedUrl")}>
        <Input
          type="url"
          maxLength={2048}
          value={draft.feedUrl}
          placeholder="https://example.com/feed.xml"
          onChange={(event) => patch({ feedUrl: event.target.value })}
        />
      </Field>
      <p className="utility-editor-help">{t("widgets.rssPrivacy")}</p>
    </>
  )
}
