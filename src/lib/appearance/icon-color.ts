type Lab = { l: number; a: number; b: number }
type Cluster = Lab & { weight: number }
export type IconAnalysis = { color: string; edgeLuminance: number }

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value))
const linear = Array.from({ length: 256 }, (_, i) => {
  const v = i / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
})

function toLab(r: number, g: number, b: number): Lab {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  }
}

function toLinearRgb(lightness: number, a: number, b: number) {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

const chroma = ({ a, b }: Lab) => Math.hypot(a, b)
function soften(cluster: Lab) {
  const lightness = clamp(0.65 + 0.3 * (cluster.l - 0.65), 0.58, 0.73)
  const c = chroma(cluster)
  // Scale both chromatic axes together to preserve hue at the gamut boundary.
  const rgb = (target: number) =>
    toLinearRgb(lightness, (cluster.a * target) / c, (cluster.b * target) / c)
  let high = clamp(c * 0.78, 0.075, 0.16)
  let low = 0
  let channels = rgb(high)
  if (channels.some((v) => v < 0 || v > 1)) {
    for (let i = 0; i < 16; i++) {
      const mid = (low + high) / 2
      if (rgb(mid).every((v) => v >= 0 && v <= 1)) low = mid
      else high = mid
    }
    channels = rgb(low)
  }
  return (
    "#" +
    channels
      .map((v) => {
        const encoded =
          v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
        return Math.round(encoded * 255)
          .toString(16)
          .padStart(2, "0")
      })
      .join("")
  )
}

function merge(clusters: Cluster[], pixel: Cluster) {
  let nearest: Cluster | undefined
  let distance = 0.06 ** 2
  for (const other of clusters) {
    const d =
      (pixel.l - other.l) ** 2 +
      (pixel.a - other.a) ** 2 +
      (pixel.b - other.b) ** 2
    if (d < distance) {
      nearest = other
      distance = d
    }
  }
  if (!nearest) {
    clusters.push(pixel)
    return
  }
  nearest.weight += pixel.weight
  const fraction = pixel.weight / nearest.weight
  nearest.l += (pixel.l - nearest.l) * fraction
  nearest.a += (pixel.a - nearest.a) * fraction
  nearest.b += (pixel.b - nearest.b) * fraction
}

const luminance = (r: number, g: number, b: number) =>
  0.2126 * r + 0.7152 * g + 0.0722 * b
export function colorLuminance(hex: string) {
  const rgb = parseInt(hex.slice(1), 16)
  return luminance(
    linear[rgb >> 16],
    linear[(rgb >> 8) & 255],
    linear[rgb & 255]
  )
}

export function analyzeIconPixels(
  data: Uint8ClampedArray,
  width: number
): IconAnalysis | null {
  if (!Number.isInteger(width) || width <= 0) return null
  const histogram = new Map<number, number>()
  let total = 0,
    edge = 0,
    edgeWeight = 0
  const stride = width * 4
  for (let i = 0; i + 3 < data.length; i += 4) {
    const alpha = data[i + 3]
    if (alpha < 51) continue
    const rgb = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]
    histogram.set(rgb, (histogram.get(rgb) ?? 0) + alpha)
    total += alpha
    if (
      i < stride ||
      i >= data.length - stride ||
      i % stride === 0 ||
      i % stride === stride - 4 ||
      data[i - 1] < 51 ||
      data[i + 7] < 51 ||
      data[i + 3 - stride] < 51 ||
      data[i + 3 + stride] < 51
    ) {
      edge +=
        alpha *
        luminance(linear[data[i]], linear[data[i + 1]], linear[data[i + 2]])
      edgeWeight += alpha
    }
  }
  if (!total) return null
  // Order by mass then RGB so pixel traversal never breaks a tie.
  const clusters: Cluster[] = []
  let colorful = 0
  for (const [rgb, alpha] of [...histogram].sort(
    ([a, x], [b, y]) => y - x || a - b
  )) {
    const lab = toLab(
      linear[rgb >> 16],
      linear[(rgb >> 8) & 255],
      linear[rgb & 255]
    )
    // Exclude achromatic backplates from the brand palette and its centroids.
    if (chroma(lab) < 0.04) continue
    colorful += alpha
    merge(clusters, { ...lab, weight: alpha / 255 })
  }
  const palette = clusters.sort((a, b) => b.weight - a.weight).slice(0, 6)
  const score = (entry: Cluster) =>
    entry.weight * (0.6 + 0.4 * Math.min(chroma(entry) / 0.16, 1))
  palette.sort(
    (a, b) =>
      score(b) - score(a) ||
      b.weight - a.weight ||
      b.l - a.l ||
      a.a - b.a ||
      a.b - b.b
  )
  return {
    color: colorful < total * 0.08 ? "#9297a5" : soften(palette[0]),
    edgeLuminance: edge / edgeWeight,
  }
}
