import {
  analyzeIconPixels,
  type IconAnalysis,
} from "@/lib/appearance/icon-color"

const samples = new Map<string, IconAnalysis | null>()
const pending = new Map<string, Promise<IconAnalysis | null>>()

export function sampleIcon(image: HTMLImageElement): IconAnalysis | null {
  const src = image.src
  if (samples.has(src)) return samples.get(src) ?? null
  try {
    const { naturalWidth: w, naturalHeight: h } = image
    if (!w || !h) return null
    const scale = Math.min(1, 32 / Math.max(w, h))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    const context = canvas.getContext("2d")
    if (!context) return null
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const result = analyzeIconPixels(
      context.getImageData(0, 0, canvas.width, canvas.height).data,
      canvas.width
    )
    if (samples.size >= 128) samples.delete(samples.keys().next().value!)
    samples.set(src, result)
    return result
  } catch {
    return null
  }
}

export function readIconSample(src: string): Promise<IconAnalysis | null> {
  if (samples.has(src)) return Promise.resolve(samples.get(src) ?? null)
  if (!src.startsWith("blob:") && !src.startsWith("data:image/"))
    return Promise.resolve(null)
  const existing = pending.get(src)
  if (existing) return existing
  const request = new Promise<IconAnalysis | null>((resolve) => {
    const image = new Image()
    image.onload = () => resolve(sampleIcon(image))
    image.onerror = () => resolve(null)
    image.src = src
  })
    .catch(() => null)
    .finally(() => pending.delete(src))
  pending.set(src, request)
  return request
}
