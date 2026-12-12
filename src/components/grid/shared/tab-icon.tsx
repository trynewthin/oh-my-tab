import { sampleIcon } from "@/lib/appearance/icon-sampling"
import { colorLuminance } from "@/lib/appearance/icon-color"
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"
import {
  faviconKey,
  getCachedFavicon,
  peekCachedFavicon,
  subscribeFavicon,
} from "@/application/favicon-cache"

type IconBackground = { color?: string; endColor?: string; themed: boolean }

function edgeFilter(edge: number, background: IconBackground) {
  function strength(base: number) {
    const contrast =
      (Math.max(edge, base) + 0.05) / (Math.min(edge, base) + 0.05)
    return Math.max(0, Math.min(1, (3 - contrast) / 1.7))
  }
  // Materials expose both the tint and the underlying themed card. An
  // achromatic logo can disappear against the latter even with a gray tint.
  const tintStrength = Math.max(
    background.color ? strength(colorLuminance(background.color)) : 0,
    background.endColor ? strength(colorLuminance(background.endColor)) : 0
  )
  const light = background.themed
    ? Math.max(tintStrength, strength(1))
    : tintStrength
  const dark = background.themed
    ? Math.max(tintStrength, strength(0.01))
    : tintStrength
  if (!light && !dark) return undefined
  const tint =
    edge < 0.18
      ? `light-dark(rgb(255 255 255 / ${0.86 * light}), rgb(255 255 255 / ${0.7 * dark}))`
      : `light-dark(rgb(0 0 0 / ${0.62 * light}), rgb(0 0 0 / ${0.76 * dark}))`
  return `drop-shadow(0 0 0.75px ${tint}) drop-shadow(0 0.4px 0.65px ${tint})`
}

export default function TabIcon({
  url,
  className = "size-4",
  src: overrideSrc,
  fallback,
  background,
  imageStyle,
}: {
  url: string
  className?: string
  src?: string | null
  imageStyle?: CSSProperties
  background?: IconBackground
  fallback?: ReactNode
}) {
  const key = overrideSrc == null && url ? faviconKey(url) : null
  const initialSrc = key ? peekCachedFavicon(key) : null
  const [edge, setEdge] = useState<{ src: string; luminance: number }>()
  const element = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(!!initialSrc)
  const [icon, setIcon] = useState<{ key: string | null; src: string | null }>({
    key,
    src: initialSrc,
  })
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  useEffect(() => {
    const node = element.current
    if (!node || visible || !key) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: "160px" }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [visible, key])

  useEffect(() => {
    if (!visible || !key) return
    let cancelled = false
    let request = 0
    const load = () => {
      const current = ++request
      void getCachedFavicon(key).then((src) => {
        if (!cancelled && current === request) setIcon({ key, src })
      })
    }
    load()
    const unsubscribe = subscribeFavicon((changed) => {
      if (changed === key) load()
    })
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [key, visible])

  const src = overrideSrc ?? (icon.key === key ? icon.src : null)
  return (
    <span
      ref={element}
      className={`${className} inline-flex shrink-0 items-center justify-center`}
      aria-hidden="true"
      style={{
        filter:
          background && edge && edge.src === src && src !== failedSrc
            ? edgeFilter(edge.luminance, background)
            : undefined,
      }}
    >
      {src && failedSrc !== src ? (
        <img
          src={src}
          className="h-full w-full object-contain"
          style={imageStyle}
          alt=""
          onLoad={(event) => {
            const sample = sampleIcon(event.currentTarget)
            if (sample) setEdge({ src, luminance: sample.edgeLuminance })
          }}
          onError={() => setFailedSrc(src)}
        />
      ) : (
        fallback
      )}
    </span>
  )
}
