import { useTranslation } from "react-i18next"
import type { WidgetFieldsProps } from "./use-utility-widget-draft"
import { useId } from "react"
import SettingItem from "@/components/settings/shared/setting-item"
import TimePicker from "@/components/ui/time-picker"

export function WorkdayFields({ draft, patch }: WidgetFieldsProps<"workday">) {
  const { t } = useTranslation()
  const workdayId = useId()
  return (
    <>
      <SettingItem
        label={t("widgets.workday.startTime")}
        htmlFor={`${workdayId}-start`}
      >
        <TimePicker
          id={`${workdayId}-start`}
          hourLabel={t("widgets.workday.startHour")}
          minuteLabel={t("widgets.workday.startMinute")}
          value={draft.startTime}
          onChange={(startTime) => patch({ startTime })}
        />
      </SettingItem>
      <SettingItem
        label={t("widgets.workday.endTime")}
        htmlFor={`${workdayId}-end`}
        description={t("widgets.workday.help")}
      >
        <TimePicker
          id={`${workdayId}-end`}
          hourLabel={t("widgets.workday.endHour")}
          minuteLabel={t("widgets.workday.endMinute")}
          value={draft.endTime}
          onChange={(endTime) => patch({ endTime })}
        />
      </SettingItem>
    </>
  )
}
