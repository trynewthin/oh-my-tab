import { useRef, useState } from "react"
import {
  isUtilityWidget,
  type UtilityWidgetItem,
  type UtilityWidgetKind,
} from "@/lib/widgets/types"
import { validGridItem } from "@/lib/grid/validation"
import { applyUtilityConfiguration, localDateKey } from "@/lib/widgets/model"
import { useTabGridStore } from "@/stores/tab-grid-store"
import { updateUtilityWidget } from "@/application/widget-actions"

export type WidgetFieldsProps<Kind extends UtilityWidgetKind> = {
  draft: Extract<UtilityWidgetItem, { kind: Kind }>
  patch: (changes: Partial<Extract<UtilityWidgetItem, { kind: Kind }>>) => void
}

export function useUtilityWidgetDraft(item: UtilityWidgetItem) {
  const [draft, setDraft] = useState<UtilityWidgetItem>(() =>
    item.kind === "countdown" && item.event === null
      ? { ...item, event: { title: "", date: localDateKey() } }
      : item
  )
  const [error, setError] = useState<string | null>(null)
  const draftRef = useRef(draft)

  function patch(changes: Partial<UtilityWidgetItem>) {
    const next = { ...draftRef.current, ...changes } as UtilityWidgetItem
    draftRef.current = next
    setDraft(next)
    save(next)
  }

  function save(nextDraft: UtilityWidgetItem) {
    const current = useTabGridStore
      .getState()
      .items.find((entry) => entry.id === item.id)
    if (
      !current ||
      !isUtilityWidget(current) ||
      current.kind !== nextDraft.kind
    ) {
      setError("removed")
      return
    }

    let clean = {
      ...nextDraft,
      name: current.name,
      color: current.color,
      size: current.size,
      dynamicEffect: current.dynamicEffect,
    }
    if (!clean.name || clean.name.length > 40) {
      setError("invalidConfiguration")
      return
    }
    if (clean.kind === "clock")
      clean = { ...clean, timeZone: clean.timeZone.trim() }
    if (clean.kind === "rss")
      clean = { ...clean, feedUrl: clean.feedUrl.trim() }
    if (clean.kind === "countdown")
      clean = {
        ...clean,
        event: clean.event
          ? { ...clean.event, title: clean.event.title.trim() }
          : null,
      }
    if (clean.kind === "world-clock")
      clean = {
        ...clean,
        zones: clean.zones.map((zone) => ({
          ...zone,
          label: zone.label.trim(),
          timeZone: zone.timeZone.trim(),
        })),
      }

    if (clean.kind === "workday" && clean.startTime === clean.endTime) {
      setError("sameWorkTimes")
      return
    }
    const apply = (live: UtilityWidgetItem) =>
      live.kind === "note" && clean.kind === "note"
        ? { ...live, text: clean.text }
        : applyUtilityConfiguration(live, clean)
    const next = apply(current)
    if (!validGridItem(next)) {
      setError("invalidConfiguration")
      return
    }
    try {
      updateUtilityWidget(item.id, apply)
      setError(null)
    } catch {
      setError("invalidConfiguration")
    }
  }

  return { draft, patch, error, setError }
}
