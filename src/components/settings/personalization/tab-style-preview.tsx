import type { CSSProperties } from "react"
import type { TabSize } from "@/lib/grid/types"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import AppearancePreviewStage from "./appearance-preview-stage"
import AppearancePreviewTile from "./appearance-preview-tile"
import {
  previewBookmarks,
  previewEntry,
  type PreviewBookmark,
} from "./preview-bookmarks"

const gallery = ["home", "bloom", "tempo"] as const
const satellites = [
  "orbit",
  "sunny",
  "folio",
  "bloom",
  "tempo",
  "palette",
] as const
const fan = ["sunny", "bloom", "home", "tempo", "orbit"] as const

function Sample({
  site,
  size,
  className,
  index = 0,
}: {
  site: PreviewBookmark
  size: TabSize
  className?: string
  index?: number
}) {
  const color = useHomeSettingsStore((state) =>
    site === "home" ? state.color : previewBookmarks[site].color
  )
  const dynamicEffect = useHomeSettingsStore(
    (state) => state.newTabsDynamicEffect
  )
  return (
    <AppearancePreviewTile
      className={className}
      style={{ "--index": index } as CSSProperties}
      item={{ ...previewEntry(site), kind: "tab", size, color, dynamicEffect }}
    />
  )
}

function Scene({ size }: { size?: TabSize }) {
  switch (size) {
    case "square-small":
      return (
        <>
          <div className="icon-orbit">
            <svg viewBox="0 0 760 240" preserveAspectRatio="none" fill="none">
              <ellipse cx="380" cy="120" rx="281.2" ry="81.6" />
              <ellipse
                cx="380"
                cy="120"
                rx="333"
                ry="57"
                transform="rotate(11 380 120)"
                strokeDasharray="4 6"
              />
            </svg>
            {satellites.map((site, index) => (
              <div
                key={site}
                className="satellite"
                style={{ "--index": index } as CSSProperties}
              >
                <Sample site={site} size={size} />
              </div>
            ))}
          </div>
          <Sample site="home" size={size} className="orbit-center" />
        </>
      )
    case "square-medium":
      return fan.map((site, index) => (
        <Sample
          key={site}
          site={site}
          size={size}
          index={index - 2}
          className="fan-card"
        />
      ))
    case "small":
      return (
        <>
          {["upper", "lower"].map((lane, row) => (
            <div key={lane} className={`bookmark-ribbon ${lane}`}>
              {satellites.slice(row * 3, row * 3 + 3).map((site, index) => (
                <Sample key={site} site={site} size={size} index={index} />
              ))}
            </div>
          ))}
          <Sample site="home" size={size} className="ribbon-center" />
        </>
      )
    case "medium":
      return gallery.map((site, index) => (
        <Sample
          key={site}
          site={site}
          size={size}
          index={index}
          className="gallery-card"
        />
      ))
    case "square-large":
      return (
        <>
          <svg
            viewBox="0 0 760 240"
            preserveAspectRatio="none"
            className="poster-waves"
          >
            {Array.from({ length: 15 }, (_, i) => (
              <path
                key={i}
                d={`M -30 ${96 + i * 4} C 90 ${-90 + i * 12}, 164 ${278 - i * 6}, 310 ${104 + i * 3} S 515 ${195 - i * 15}, 610 ${113 + i * 4} S 715 ${210 - i * 9}, 790 ${98 + i * 2}`}
              />
            ))}
          </svg>
          <Sample site="home" size={size} className="poster-card" />
        </>
      )
    default:
      return (
        <>
          <svg
            className="collection-trail"
            viewBox="0 0 760 240"
            preserveAspectRatio="none"
          >
            <path d="M 24 168 C 150 -16 263 29 375 127 S 614 253 737 51" />
            <path
              d="M 100 43 C 144 186 290 241 419 124 S 612 0 711 196"
              strokeDasharray="3 8"
            />
          </svg>
          <Sample
            size="square-large"
            site="home"
            className="collection-cover"
          />
          <Sample size="medium" site="bloom" className="collection-wide" />
          <Sample
            size="square-small"
            site="sunny"
            className="collection-mini"
          />
          <Sample
            size="square-medium"
            site="tempo"
            className="collection-square"
          />
          <Sample size="small" site="orbit" className="collection-strip" />
        </>
      )
  }
}

export default function TabStylePreview({ size }: { size?: TabSize }) {
  return (
    <AppearancePreviewStage scene={size ?? "general"}>
      <Scene size={size} />
    </AppearancePreviewStage>
  )
}
