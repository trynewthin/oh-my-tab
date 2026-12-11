import { useTranslation } from "react-i18next"
import type { WidgetFieldsProps } from "./use-utility-widget-draft"
import { useId } from "react"
import SettingItem from "@/components/settings/shared/setting-item"
import { Button } from "@/components/ui/button"
import DatePicker from "@/components/ui/date-picker"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { localDateKey, MAX_WORLD_CLOCKS } from "@/lib/widgets/model"
import { Field, SwitchField } from "./editor-controls"

export function ClockFields({ draft, patch }: WidgetFieldsProps<"clock">) {
  const { t } = useTranslation()
  const clockId = useId()
  return (
    <>
      <SettingItem
        label={t("widgets.clockEffect")}
        htmlFor={`${clockId}-effect`}
      >
        <Select
          value={draft.effect}
          onValueChange={(effect) => {
            if (effect === "plain" || effect === "dots") patch({ effect })
          }}
        >
          <SelectTrigger id={`${clockId}-effect`} className="w-full">
            <SelectValue>
              {t(
                draft.effect === "dots"
                  ? "widgets.clockDots"
                  : "widgets.clockPlain"
              )}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="plain">{t("widgets.clockPlain")}</SelectItem>
            <SelectItem value="dots">{t("widgets.clockDots")}</SelectItem>
          </SelectContent>
        </Select>
      </SettingItem>
      <SettingItem
        label={t("widgets.timeZone")}
        htmlFor={`${clockId}-zone`}
        description={t("widgets.timeZoneHelp")}
      >
        <Input
          id={`${clockId}-zone`}
          value={draft.timeZone}
          maxLength={100}
          placeholder={t("widgets.deviceTimeZone")}
          onChange={(event) => patch({ timeZone: event.target.value })}
        />
      </SettingItem>
    </>
  )
}

export function CountdownFields({
  draft,
  patch,
}: WidgetFieldsProps<"countdown">) {
  const { t } = useTranslation()
  const eventFieldId = useId()
  return (
    <>
      <SettingItem
        label={t("widgets.eventTitle")}
        htmlFor={`${eventFieldId}-title`}
      >
        <Input
          id={`${eventFieldId}-title`}
          required
          maxLength={40}
          value={draft.event?.title ?? ""}
          onChange={(event) =>
            patch({
              event: {
                title: event.target.value,
                date: draft.event?.date ?? localDateKey(),
              },
            })
          }
        />
      </SettingItem>
      <SettingItem
        label={t("widgets.date")}
        htmlFor={`${eventFieldId}-date`}
        description={t("widgets.countdownHelp")}
      >
        <DatePicker
          id={`${eventFieldId}-date`}
          value={new Date(`${draft.event?.date ?? localDateKey()}T00:00:00`)}
          onChange={(date) =>
            patch({
              event: {
                title: draft.event?.title ?? "",
                date: localDateKey(date),
              },
            })
          }
        />
      </SettingItem>
    </>
  )
}

export function PomodoroFields({
  draft,
  patch,
}: WidgetFieldsProps<"pomodoro">) {
  const { t } = useTranslation()
  const durationId = useId()
  const breakDurationId = useId()
  const loopId = useId()
  return (
    <>
      <SettingItem
        label={t("widgets.durationMinutes")}
        htmlFor={durationId}
        description={t("widgets.pomodoroHelp")}
      >
        <Input
          id={durationId}
          type="number"
          required
          min={1}
          max={180}
          step={1}
          value={draft.minutes}
          onChange={(event) => patch({ minutes: event.target.valueAsNumber })}
        />
      </SettingItem>
      <SettingItem
        label={t("widgets.breakMinutes")}
        htmlFor={breakDurationId}
        description={t("widgets.breakHelp")}
      >
        <Input
          id={breakDurationId}
          type="number"
          required
          min={0}
          max={180}
          step={1}
          value={draft.breakMinutes}
          onChange={(event) =>
            patch({ breakMinutes: event.target.valueAsNumber })
          }
        />
      </SettingItem>
      <SettingItem
        label={t("widgets.loop")}
        htmlFor={loopId}
        description={t("widgets.loopHelp")}
      >
        <Switch
          id={loopId}
          checked={draft.loop ?? false}
          onCheckedChange={(loop) => patch({ loop })}
          className="justify-self-end data-checked:bg-foreground [&_[data-slot=switch-thumb]]:bg-background"
        />
      </SettingItem>
    </>
  )
}

export function WorldClockFields({
  draft,
  patch,
}: WidgetFieldsProps<"world-clock">) {
  const { t } = useTranslation()
  return (
    <>
      {draft.zones.map((zone, index) => (
        <fieldset key={zone.id} className="utility-editor-group">
          <legend className="px-1 text-xs">
            {t("widgets.zoneIndex", { index: index + 1 })}
          </legend>
          <Field label={t("widgets.cityLabel")}>
            <Input
              required
              maxLength={40}
              value={zone.label}
              onChange={(event) =>
                patch({
                  zones: draft.zones.map((value) =>
                    value.id === zone.id
                      ? { ...value, label: event.target.value }
                      : value
                  ),
                })
              }
            />
          </Field>
          <Field label={t("widgets.timeZone")}>
            <Input
              required
              maxLength={100}
              placeholder="Asia/Tokyo"
              value={zone.timeZone}
              onChange={(event) =>
                patch({
                  zones: draft.zones.map((value) =>
                    value.id === zone.id
                      ? { ...value, timeZone: event.target.value }
                      : value
                  ),
                })
              }
            />
          </Field>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={draft.zones.length === 1}
            onClick={() =>
              patch({
                zones: draft.zones.filter((value) => value.id !== zone.id),
              })
            }
          >
            {t("widgets.remove")}
          </Button>
        </fieldset>
      ))}
      <Button
        type="button"
        variant="outline"
        disabled={draft.zones.length >= MAX_WORLD_CLOCKS}
        onClick={() =>
          patch({
            zones: [
              ...draft.zones,
              {
                id: crypto.randomUUID(),
                label: "UTC",
                timeZone: "UTC",
              },
            ],
          })
        }
      >
        {t("widgets.addZone")}
      </Button>
      <SwitchField
        label={t("widgets.hour12")}
        checked={draft.hour12}
        onChange={(hour12) => patch({ hour12 })}
      />
      <p className="utility-editor-help">{t("widgets.timeZoneHelp")}</p>
    </>
  )
}
