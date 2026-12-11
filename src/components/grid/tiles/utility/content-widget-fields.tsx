import { useTranslation } from "react-i18next"
import type { WidgetFieldsProps } from "./use-utility-widget-draft"
import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NOTE_MAX_LENGTH } from "@/lib/widgets/model"
import { prepareWidgetPhoto } from "@/lib/widgets/photo"
import { ChoiceField, Field } from "./editor-controls"

export function NoteFields({ draft, patch }: WidgetFieldsProps<"note">) {
  const { t } = useTranslation()
  return (
    <Field label={t("grid.component.note.label")}>
      <Textarea
        aria-label={t("grid.component.note.label")}
        value={draft.text}
        maxLength={NOTE_MAX_LENGTH}
        rows={6}
        onChange={(event) => patch({ text: event.target.value })}
      />
    </Field>
  )
}

export function PhotoFields({
  draft,
  patch,
  setError,
}: WidgetFieldsProps<"photo"> & {
  setError: (error: "photoInvalid" | null) => void
}) {
  const { t } = useTranslation()
  const [uploading, setUploading] = useState(false)
  const uploadSequence = useRef(0)

  useEffect(
    () => () => {
      uploadSequence.current += 1
    },
    []
  )

  async function selectPhoto(file?: File) {
    if (!file) return
    const sequence = ++uploadSequence.current
    setUploading(true)
    setError(null)
    try {
      const image = await prepareWidgetPhoto(file)
      if (uploadSequence.current === sequence) patch({ image })
    } catch {
      if (uploadSequence.current === sequence) setError("photoInvalid")
    } finally {
      if (uploadSequence.current === sequence) setUploading(false)
    }
  }

  return (
    <>
      <Field label={t("widgets.photoFile")}>
        <Input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={uploading}
          onChange={(event) => {
            void selectPhoto(event.target.files?.[0])
            event.target.value = ""
          }}
        />
      </Field>
      <p className="utility-editor-help">
        {t(uploading ? "widgets.processingPhoto" : "widgets.photoHelp")}
      </p>
      {draft.image && (
        <>
          <Button
            type="button"
            variant="outline"
            disabled={uploading}
            onClick={() => patch({ image: "" })}
          >
            {t("widgets.removePhoto")}
          </Button>
        </>
      )}
      <Field label={t("widgets.caption")}>
        <Input
          value={draft.caption}
          maxLength={120}
          onChange={(event) => patch({ caption: event.target.value })}
        />
      </Field>
      <ChoiceField
        label={t("widgets.photoFit")}
        value={draft.fit}
        options={[
          { value: "cover", label: t("widgets.cover") },
          { value: "contain", label: t("widgets.contain") },
        ]}
        onChange={(value) =>
          patch({ fit: value === "contain" ? "contain" : "cover" })
        }
      />
    </>
  )
}
