import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, test, vi } from "vitest"
import UtilityWidgetTile from "@/components/grid/tiles/utility/utility-widget-tile"
import { TileRenderer } from "@/components/grid/tile-renderer"
import { createCatalogComponent } from "@/application/grid/catalog"
import { getComponentSizeOptions } from "@/lib/grid/registry"
import { isUtilityWidget, utilityWidgetKinds } from "@/lib/widgets/types"
import { i18n } from "@/i18n"
import { localDateKey } from "@/lib/widgets/model"

vi.mock("@/hooks/use-wall-clock", () => ({
  useWallClock: () => Date.UTC(2026, 0, 15, 10, 8),
}))

vi.mock("@/components/grid/shared/component-background", () => ({
  default: ({ animated = false }: { animated?: boolean }) =>
    createElement("div", {
      "data-test-background": true,
      "data-animated": animated ? "true" : undefined,
    }),
}))
vi.mock("@/stores/grid-store", () => ({
  useGridStore: (selector: (state: { items: never[] }) => unknown) =>
    selector({ items: [] }),
}))
vi.mock("@/stores/matrix-renderer-store", () => ({
  useMatrixRendererStore: () => "dom",
}))

afterEach(() => vi.unstubAllGlobals())

describe("widget render contracts", () => {
  test.each(["wide", "small", "medium"] as const)(
    "button slot %s renders its actions on a tab surface",
    (size) => {
      const item = createCatalogComponent("button-slot", size)
      if (item.kind !== "button-slot") throw new Error("Expected slot")
      item.name = "Work dock"
      item.controls = [
        { id: "settings", kind: "system", action: "open-settings" },
        { id: "components", kind: "system", action: "open-components" },
      ]
      const html = renderToStaticMarkup(
        createElement(TileRenderer, { item, onOpen: () => {} })
      )
      expect(html).toContain('role="toolbar"')
      expect(html).toContain("data-tab-surface")
      expect(html.match(/type="button"/g)).toHaveLength(2)
      expect(html).not.toContain("data-test-background")
      expect(html.includes("data-dock-title")).toBe(size === "wide")
      if (size === "wide") expect(html).toContain(">Work dock</span>")
      if (size === "medium") {
        expect(html).toContain(
          "grid-template-columns:repeat(2, minmax(0, 1fr))"
        )
        expect(html).toContain("grid-template-rows:repeat(2, minmax(0, 1fr))")
      }
    }
  )

  test.each(["wide", "small", "medium"] as const)(
    "dock %s shows remove buttons on occupied slots and plain plus icons on empty slots",
    (size) => {
      const item = createCatalogComponent("button-slot", size)
      if (item.kind !== "button-slot") throw new Error("Expected dock")
      item.controls = [
        { id: "settings", kind: "system", action: "open-settings" },
      ]
      const html = renderToStaticMarkup(
        createElement(TileRenderer, {
          item,
          onOpen: () => {},
          editing: true,
          onAddControl: () => {},
        })
      )
      expect(html.match(/type="button"/g)).toHaveLength(
        size === "small" ? 2 : 4
      )
      expect(html).toContain("bg-red-500")
      expect(html).toContain("border-foreground/20")
      expect(html).not.toContain("bg-foreground/5")
      const normal = renderToStaticMarkup(
        createElement(TileRenderer, { item, onOpen: () => {} })
      )
      expect(normal.match(/type="button"/g)).toHaveLength(1)
      item.controls = []
      const empty = renderToStaticMarkup(
        createElement(TileRenderer, { item, onOpen: () => {} })
      )
      expect(empty).not.toContain('type="button"')
    }
  )

  test("system buttons use the square tab surface with an action icon and no link", () => {
    const item = createCatalogComponent("button")
    const html = renderToStaticMarkup(
      createElement(TileRenderer, {
        item,
        onOpen: () => {},
      })
    )
    expect(html).toContain("data-tab-surface")
    expect(html).toContain('data-tab-background-layer="background"')
    expect(html).toContain("data-tab-icon")
    expect(html).toContain('type="button"')
    expect(html).not.toContain("href=")
    expect(html).not.toContain("data-test-background")
  })

  test("folder backgrounds stay static when their tabs are animated", () => {
    const html = renderToStaticMarkup(
      createElement(TileRenderer, {
        item: {
          id: "folder",
          kind: "folder",
          name: "Folder",
          size: "large",
          color: "#6c8bd4",
          tabs: [],
          dynamicEffect: true,
        },
        preview: true,
        onOpen: () => {},
      })
    )
    expect(html).toContain("data-test-background")
    expect(html).not.toContain('data-animated="true"')
  })

  test.each(["small", "medium", "tall"] as const)(
    "clock %s shows only the time on a transparent surface in both styles",
    async (size) => {
      await i18n.changeLanguage("en")
      const item = createCatalogComponent("clock", size)
      if (item.kind !== "clock") throw new Error("Expected clock")
      for (const effect of ["plain", "dots"] as const) {
        const html = renderToStaticMarkup(
          createElement(UtilityWidgetTile, {
            item: {
              ...item,
              effect,
              timeZone: "Asia/Tokyo",
            },
            preview: true,
            sample: true,
            onOpen: () => {},
          })
        )
        expect(html).toContain('aria-label="19:08"')
        expect(html).not.toContain("data-test-background")
        expect(html).not.toContain("utility-header")
        expect(html).not.toContain("utility-clock-date")
        expect(html.includes("<svg")).toBe(effect === "dots")
        if (effect === "dots") {
          expect(html).toContain('fill="var(--muted)"')
          expect(html.match(/<svg/g)).toHaveLength(1)
        }
        expect(html).not.toContain("utility-clock-seconds")
        expect(html).not.toContain("utility-clock-period")
        expect(html).not.toContain("<button")
      }
    }
  )
  test.each(["small", "medium"] as const)(
    "clock-out %s preview renders its dedicated layout and custom surface",
    (size) => {
      const item = createCatalogComponent("workday", size)
      if (item.kind !== "workday") throw new Error("Expected workday")
      const html = renderToStaticMarkup(
        createElement(UtilityWidgetTile, {
          item: { ...item, startTime: "09:00", endTime: "18:00" },
          preview: true,
          sample: true,
          onOpen: () => {},
        })
      )
      expect(html).not.toContain("data-test-background")
      expect(html).toContain(`data-size="${size}"`)
      expect(html).toContain("workday-backdrop")
      expect(html).toContain("04:29:59")
      expect(html).toContain(".877")
      expect(html).toContain("50%")
      if (size === "small") {
        expect(html).toContain("workday-dial-scene")
        expect(html).toContain("workday-dial-svg")
        expect(html).not.toContain("workday-backdrop-wash")
        expect(html.match(/class="workday-dial-tick"/g)).toHaveLength(36)
      } else {
        expect(html).toContain("workday-scene")
        expect(html).toContain("workday-backdrop-wash")
        expect(html).toContain("09:00 – 18:00")
        expect(html.match(/class="workday-tick"/g)).toHaveLength(33)
        expect(html).not.toContain("<svg")
      }
      expect(html).toContain('data-phase="working"')
      expect(html).not.toContain("data-celebrating")
      expect(html).not.toContain("<button")
    }
  )
  test("clock-out omits milliseconds before work starts and shows free status when done", async () => {
    await i18n.changeLanguage("en")
    const item = createCatalogComponent("workday")
    if (item.kind !== "workday") throw new Error("Expected workday")
    const beforeHtml = renderToStaticMarkup(
      createElement(UtilityWidgetTile, {
        item: {
          ...item,
          startTime: "23:55",
          endTime: "23:59",
        },
        preview: true,
        sample: false,
        onOpen: () => {},
      })
    )
    expect(beforeHtml).toContain('data-phase="before"')
    expect(beforeHtml).toContain("0%")
    expect(beforeHtml).not.toContain("workday-fraction")

    const doneHtml = renderToStaticMarkup(
      createElement(UtilityWidgetTile, {
        item: {
          ...item,
          startTime: "00:00",
          endTime: "00:05",
        },
        preview: true,
        sample: false,
        onOpen: () => {},
      })
    )
    expect(doneHtml).toContain('data-phase="done"')
    expect(doneHtml).toContain("100%")
    expect(doneHtml).toContain(
      'class="workday-free" role="status">You&#x27;re free</strong>'
    )
    expect(doneHtml).not.toContain("workday-fraction")
  })
  for (const language of ["en", "zh-CN"]) {
    test(`all catalog sizes render readable, non-interactive ${language} previews`, async () => {
      await i18n.changeLanguage(language)
      const fetch = vi.fn()
      vi.stubGlobal("fetch", fetch)
      for (const kind of utilityWidgetKinds) {
        for (const size of getComponentSizeOptions(kind, "catalog")) {
          const item = createCatalogComponent(kind, size.value)
          if (!isUtilityWidget(item)) throw new Error("Expected utility widget")
          const html = renderToStaticMarkup(
            createElement(UtilityWidgetTile, {
              item,
              preview: true,
              sample: true,
              onOpen: () => {},
            })
          )
          expect(html).toContain(`data-utility-widget="${kind}"`)
          expect(html).not.toMatch(
            /NaN|Invalid Date|widgets\.(design|conditions)/
          )
          expect(html).not.toMatch(/<(button|input|textarea|select|a)(\s|>)/)
        }
      }
      expect(fetch).not.toHaveBeenCalled()
    })
  }
  test("editor preview keeps note text rather than replacing it with sample copy", () => {
    const item = createCatalogComponent("note", "large")
    if (item.kind !== "note") throw new Error("Expected note")
    const html = renderToStaticMarkup(
      createElement(UtilityWidgetTile, {
        item: { ...item, text: "My actual note" },
        preview: true,
        sample: false,
        onOpen: () => {},
      })
    )
    expect(html).toContain("My actual note")
  })
  test.each(["small", "wide"] as const)(
    "empty countdown %s uses only the add-event prompt",
    (size) => {
      const item = createCatalogComponent("countdown", size)
      if (item.kind !== "countdown") throw new Error("Expected countdown")
      for (const preview of [false, true]) {
        const html = renderToStaticMarkup(
          createElement(UtilityWidgetTile, {
            item,
            preview,
            sample: preview,
            onOpen: () => {},
          })
        )
        expect(html).toContain('class="utility-countdown-empty"')
        expect(html).toContain(i18n.t("widgets.addEvent"))
        expect(html).not.toContain("utility-header")
        expect(html).not.toContain(i18n.t("widgets.design.addDate"))
        expect(html).not.toContain(i18n.t("widgets.design.countdownHint"))
        expect(html).not.toContain(i18n.t("widgets.design.eventPreview"))
        expect(html.includes("<button")).toBe(!preview)
      }
    }
  )
  test("read-only timer previews retain real time, phase and completed count", () => {
    const item = createCatalogComponent("pomodoro", "large")
    if (item.kind !== "pomodoro") throw new Error("Expected pomodoro")
    const now = Date.UTC(2026, 0, 15, 10, 8)
    for (const phase of ["focus", "break"] as const) {
      const html = renderToStaticMarkup(
        createElement(UtilityWidgetTile, {
          item: {
            ...item,
            phase,
            breakMinutes: 5,
            endsAt: now + 90_000,
            completedOn: localDateKey(now),
            completedToday: 7,
          },
          preview: true,
          onOpen: () => {},
        })
      )
      expect(html).toContain('role="timer" aria-live="off">01:30</span>')
      expect(html).toContain(i18n.t("widgets.sessionsToday", { count: 7 }))
      expect(html).toContain(
        i18n.t(phase === "break" ? "widgets.breakPhase" : "widgets.workPhase")
      )
      expect(html).not.toMatch(/<(button|input|textarea|select|a)(\s|>)/)
    }
  })
  test.each(["small", "wide"] as const)(
    "countdown %s automatically counts past and future dates",
    (size) => {
      const item = createCatalogComponent("countdown", size)
      if (item.kind !== "countdown") throw new Error("Expected countdown")
      for (const [date, days] of [
        ["2026-01-12", 3, "widgets.design.elapsed"],
        ["2026-01-15", 0, "widgets.today"],
        ["2026-01-20", 5, "widgets.design.remaining"],
      ] as const) {
        const html = renderToStaticMarkup(
          createElement(UtilityWidgetTile, {
            item: {
              ...item,
              event: { title: "Anniversary", date },
            },
            preview: true,
            onOpen: () => {},
          })
        )
        expect(html).toContain(`<strong>${days}</strong>`)
        if (size === "wide")
          expect(html).toContain(`<span>${i18n.t("widgets.dayUnit")}</span>`)
        else {
          expect(html).not.toContain("<time")
          expect(html).not.toContain(
            `<span>${i18n.t("widgets.dayUnit")}</span>`
          )
        }
        expect(html).toContain("Anniversary")
      }
    }
  )
  test("pomodoro shows remaining time and essential controls without extra copy", async () => {
    await i18n.changeLanguage("en")
    const item = createCatalogComponent("pomodoro", "large")
    if (item.kind !== "pomodoro") throw new Error("Expected pomodoro")
    for (const running of [false, true]) {
      const html = renderToStaticMarkup(
        createElement(UtilityWidgetTile, {
          item: {
            ...item,
            remainingMs: 90_000,
            endsAt: running ? Date.UTC(2026, 0, 15, 10, 9, 30) : null,
          },
          onOpen: () => {},
        })
      )
      expect(html).toContain('role="timer" aria-live="off">01:30</span>')
      expect(html).toContain(
        `aria-label="${i18n.t(running ? "widgets.pause" : "widgets.start")}"`
      )
      expect(html).toContain(`aria-label="${i18n.t("widgets.stop")}"`)
      expect(html).not.toContain("utility-header")
      expect(html).not.toContain("utility-footer")
      expect(html).not.toContain("utility-eyebrow")
      expect(html).toContain(
        `aria-label="${i18n.t("widgets.sessionsToday", { count: 0 })}"`
      )
    }
  })
})
