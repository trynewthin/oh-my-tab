import type { TabEntry } from "@/lib/grid/types"

function symbol(color: string, paths: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="96" height="96" fill="${color}">${paths}</svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

// Bundled artwork lets every example render without querying favicon services.
export const previewBookmarks = {
  home: {
    name: "Oh My Tab",
    icon: `${import.meta.env.BASE_URL}icons/mark-128.png`,
  },
  bloom: {
    name: "Bloom",
    color: "#f06b6b",
    icon: symbol(
      "#fa5d51",
      '<path d="M24 16C10-8 40-4 32 16C53 4 51 34 33 29C47 46 18 53 23 33C5 54-7 25 15 26C-8 16 10-1 24 16"/><circle cx="24" cy="24" r="7" fill="#ffce52"/>'
    ),
  },
  orbit: {
    name: "Orbit",
    color: "#8b73ef",
    icon: symbol(
      "#7853ee",
      '<circle cx="24" cy="24" r="17"/><ellipse cx="24" cy="24" rx="24" ry="7" transform="rotate(-34 24 24)" fill="none" stroke="#b193ff" stroke-width="4"/><circle cx="19" cy="15" r="3" fill="#fff"/>'
    ),
  },
  tempo: {
    name: "Tempo",
    color: "#15b7a4",
    icon: symbol(
      "#00ad97",
      '<rect x="2" y="2" width="44" height="44" rx="14"/><path d="M11 24v5m6-12v16m7-23v28m7-21v16m6-13v6" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/>'
    ),
  },
  folio: {
    name: "Folio",
    color: "#629bdc",
    icon: symbol(
      "#2d7adf",
      '<path d="M4 12 42 2 32 40 4 46Z"/><path fill="#8cd3ff" d="M4 12 37 22 42 2Z"/><path fill="#1533ae" d="M4 46 37 22 32 40Z"/>'
    ),
  },
  sunny: {
    name: "Daylight",
    color: "#f5a530",
    icon: symbol(
      "#ffac19",
      '<path d="M24 0l5 10 12-3-3 12 10 5-10 5 3 12-12-3-5 10-5-10-12 3 3-12-10-5 10-5-3-12 12 3Z"/><path d="M17 24a7 7 0 0 0 14 0" fill="none" stroke="#8b430a" stroke-width="3" stroke-linecap="round"/>'
    ),
  },
  studio: {
    name: "Studio",
    color: "#64748b",
    icon: symbol(
      "#384155",
      '<rect x="2" y="2" width="44" height="44" rx="14"/><path d="M12 33 24 10 36 33H12Z" fill="#fffcf4"/><circle cx="24" cy="27" r="4" fill="#596981"/>'
    ),
  },
  palette: {
    name: "Palette",
    color: "#e35d9b",
    icon: symbol(
      "#fa5191",
      '<rect x="3" y="3" width="42" height="42" rx="14"/><circle cx="18" cy="20" r="10" fill="#ffce67"/><circle cx="29" cy="20" r="10" fill="#ff947e"/><circle cx="24" cy="29" r="10" fill="#ffe6dc"/>'
    ),
  },
} as const

export type PreviewBookmark = keyof typeof previewBookmarks

export function previewEntry(site: PreviewBookmark): TabEntry {
  const { name, icon } = previewBookmarks[site]
  return {
    id: `preview-${site}`,
    name,
    url: `https://${site === "home" ? "oh-my-tab" : site}.example`,
    icon,
  }
}
