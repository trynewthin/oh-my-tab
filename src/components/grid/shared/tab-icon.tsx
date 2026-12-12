import "./tab-icon.css"
import { sampleIcon } from "@/lib/appearance/icon-sampling"
import {
  iconEdgeEffect,
  type IconBackground,
} from "@/lib/appearance/icon-protection"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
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
  const protection = useHomeSettingsStore((state) =>
    background ? state.iconProtection : undefined
  )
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
  const effect =
    background && protection && edge && edge.src === src && src !== failedSrc
      ? iconEdgeEffect(edge.luminance, background, protection)
      : undefined
  return (
    <>
      {effect?.mode === "blur" && (
        <div
          aria-hidden="true"
          data-icon-blur
          style={
            {
              "--blur-light": effect.light,
              "--blur-dark": effect.dark,
              "--blur-tint": effect.tint,
            } as CSSProperties
          }
        />
      )}
      <span
        ref={element}
        className={`${className} relative inline-flex shrink-0 items-center justify-center`}
        aria-hidden="true"
        style={{
          filter: effect?.mode === "outline" ? effect.filter : undefined,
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
    </>
  )
}
