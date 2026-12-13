import type { TabSize } from "@/lib/grid/types"
import AppearancePreviewStage from "./appearance-preview-stage"
import PreviewTab from "./preview-tab"

const gallery = ["home", "bloom", "tempo"] as const
const ribbons = [
  ["home", "tempo", "sunny", "studio"],
  ["orbit", "bloom", "folio", "palette"],
] as const
const icons = [
  "folio",
  "bloom",
  "sunny",
  "home",
  "tempo",
  "orbit",
  "palette",
] as const
const posters = ["bloom", "home", "tempo"] as const
const fan = ["sunny", "bloom", "home", "tempo", "orbit"] as const

function Scene({ size }: { size?: TabSize }) {
  switch (size) {
    case "square-small":
      return icons.map((site, index) => (
        <PreviewTab
          key={site}
          site={site}
          size={size}
          index={index - 3}
          className="preview-icon"
        />
      ))
    case "square-medium":
      return fan.map((site, index) => (
        <PreviewTab
          key={site}
          site={site}
          size={size}
          index={index - 2}
          className="fan-card"
        />
      ))
    case "small":
      return ribbons.map((sites, row) => (
        <div key={row} className="bookmark-ribbon">
          {sites.map((site, index) => (
            <PreviewTab key={site} site={site} size={size} index={index} />
          ))}
        </div>
      ))
    case "medium":
      return gallery.map((site, index) => (
        <PreviewTab
          key={site}
          site={site}
          size={size}
          index={index}
          className="gallery-card"
        />
      ))
    case "square-large":
      return posters.map((site, index) => (
        <PreviewTab
          key={site}
          site={site}
          size={size}
          index={index - 1}
          className="preview-poster"
        />
      ))
    default:
      return (
        <>
          <PreviewTab
            size="square-large"
            site="home"
            className="collection-cover"
          />
          <PreviewTab size="medium" site="bloom" className="collection-wide" />
          <PreviewTab
            size="square-small"
            site="sunny"
            className="collection-mini"
          />
          <PreviewTab
            size="square-medium"
            site="tempo"
            className="collection-square"
          />
          <PreviewTab size="small" site="orbit" className="collection-strip" />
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
