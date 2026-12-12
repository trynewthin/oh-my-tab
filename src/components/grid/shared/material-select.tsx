import { useId } from "react"
import { useTranslation } from "react-i18next"
import SettingItem from "@/components/settings/shared/setting-item"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  homeMaterialStyles,
  materialRegistry,
  type HomeMaterial,
} from "@/lib/material/registry"

export default function MaterialSelect({
  value,
  onChange,
}: {
  value?: HomeMaterial
  onChange: (value?: HomeMaterial) => void
}) {
  const id = useId()
  const { t } = useTranslation()
  const follow = t("grid.editor.followGlobal")
  return (
    <SettingItem label={t("grid.editor.material")} htmlFor={id}>
      <Select<HomeMaterial | "global">
        value={value ?? "global"}
        onValueChange={(next) =>
          onChange(next === "global" ? undefined : (next ?? undefined))
        }
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue>
            {value ? t(materialRegistry[value].labelKey) : follow}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="global">{follow}</SelectItem>
          {homeMaterialStyles.map((style) => (
            <SelectItem key={style} value={style}>
              {t(materialRegistry[style].labelKey)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingItem>
  )
}
