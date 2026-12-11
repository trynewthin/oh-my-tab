import {
  materialStyles,
  supportsMaterial,
  type MaterialPlacement,
  type MaterialStyle,
} from "./registry"

type PreviewBackground =
  | { kind: "material"; material: MaterialStyle }
  | { kind: "wallpaper"; asset: "glass-backdrop" }

export type MaterialPreviewScene = {
  background: PreviewBackground
  card: MaterialStyle
  control: MaterialStyle
}

export type PreviewChoice = MaterialStyle | "glass-backdrop"

function backgroundScene(material: MaterialStyle): MaterialPreviewScene {
  return {
    background: { kind: "material", material },
    card: "none",
    control: "none",
  }
}

export const materialPreviewPresets: Record<
  MaterialStyle,
  MaterialPreviewScene
> = {
  burning: backgroundScene("burning"),
  "burning-v2": backgroundScene("burning-v2"),
  "topo-contour": backgroundScene("topo-contour"),
  "sun-caustics": backgroundScene("sun-caustics"),
  "star-trails": backgroundScene("star-trails"),
  "fair-isle": backgroundScene("fair-isle"),
  "liquid-glass": {
    background: { kind: "wallpaper", asset: "glass-backdrop" },
    card: "liquid-glass",
    control: "liquid-glass",
  },
  none: backgroundScene("none"),
}

export function previewChoices(placement: MaterialPlacement): PreviewChoice[] {
  const materials = materialStyles.filter((id) =>
    supportsMaterial(id, { scope: "preview", placement })
  )
  return placement === "background"
    ? ["glass-backdrop", ...materials]
    : materials
}

export function previewChoice(
  scene: MaterialPreviewScene,
  placement: MaterialPlacement
): PreviewChoice {
  if (placement !== "background") return scene[placement]
  return scene.background.kind === "wallpaper"
    ? scene.background.asset
    : scene.background.material
}

export function applyPreviewChoice(
  scene: MaterialPreviewScene,
  placement: MaterialPlacement,
  choice: PreviewChoice
): MaterialPreviewScene {
  if (choice === "glass-backdrop") {
    return placement === "background"
      ? { ...scene, background: { kind: "wallpaper", asset: choice } }
      : scene
  }
  if (!supportsMaterial(choice, { scope: "preview", placement })) return scene
  return placement === "background"
    ? { ...scene, background: { kind: "material", material: choice } }
    : { ...scene, [placement]: choice }
}
