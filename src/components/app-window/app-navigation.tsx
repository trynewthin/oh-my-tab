import { CaretRight, List } from "@phosphor-icons/react"
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"

import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"

export type ApplicationNavigationItem<RouteId extends string> = {
  id: RouteId
  label: string
  icon?: ReactNode
  children?: ApplicationNavigationItem<RouteId>[]
}

export type ApplicationNavigationGroup<RouteId extends string> = {
  id: string
  label?: string
  items: ApplicationNavigationItem<RouteId>[]
}

type NavigationSurface = "sidebar" | "menu" | "panel"

function scrollPercent(node: HTMLElement) {
  const max = node.scrollHeight - node.clientHeight
  if (max <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((node.scrollTop / max) * 100)))
}

function useScrollProgress(node: HTMLElement | null) {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (!node) return
    const target = node
    function update() {
      setProgress(scrollPercent(target))
    }
    update()
    target.addEventListener("scroll", update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(target)
    Array.from(target.children).forEach((child) => observer.observe(child))
    return () => {
      target.removeEventListener("scroll", update)
      observer.disconnect()
    }
  }, [node])

  return progress
}

// eslint-disable-next-line react-refresh/only-export-components -- shared navigation tree helper
export function navigationLeaves<RouteId extends string>(
  items: ApplicationNavigationItem<RouteId>[]
): ApplicationNavigationItem<RouteId>[] {
  return items.flatMap((item) =>
    item.children?.length ? navigationLeaves(item.children) : [item]
  )
}

export function NavigationEntry<RouteId extends string>({
  item,
  activeRoute,
  onRouteChange,
  surface,
  nested = false,
  glidingIndicator = false,
}: {
  item: ApplicationNavigationItem<RouteId>
  activeRoute: RouteId
  onRouteChange: (route: RouteId) => void
  surface: NavigationSurface
  nested?: boolean
  glidingIndicator?: boolean
}) {
  const children = item.children
  const activeChild = children?.length
    ? navigationLeaves(children).some((child) => child.id === activeRoute)
    : false
  const [disclosure, setDisclosure] = useState({
    route: activeRoute,
    expanded: activeChild,
  })
  const expanded =
    activeChild && disclosure.route !== activeRoute ? true : disclosure.expanded
  const selected = !children?.length && activeRoute === item.id
  const entry = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!expanded || !children?.length) return
    const frame = requestAnimationFrame(() => {
      entry.current?.scrollIntoView({ block: "nearest" })
    })
    return () => cancelAnimationFrame(frame)
  }, [expanded, children?.length])
  const padding =
    surface === "panel"
      ? nested
        ? "pr-2 pl-6"
        : "px-2"
      : nested
        ? "pr-3 pl-8"
        : "px-4"
  return (
    <div ref={entry} className={expanded ? "scroll-mb-10" : undefined}>
      <Button
        variant="ghost"
        className={`relative z-10 w-full justify-start text-sm transition-colors duration-200 hover:z-30 hover:bg-[color-mix(in_srgb,var(--application-accent)_12%,transparent)] ${padding} ${selected ? "z-30 font-medium" : ""} ${surface === "sidebar" ? "rounded-none rounded-r-(--ui-radius-control) bg-clip-border" : "rounded-(--ui-radius-control)"}`}
        style={
          selected
            ? {
                backgroundColor: glidingIndicator
                  ? "transparent"
                  : "color-mix(in srgb, var(--application-accent) 20%, var(--popover))",
                color: "var(--application-accent)",
              }
            : undefined
        }
        aria-current={selected ? "page" : undefined}
        aria-expanded={children?.length ? expanded : undefined}
        onClick={() =>
          children?.length
            ? setDisclosure({ route: activeRoute, expanded: !expanded })
            : onRouteChange(item.id)
        }
      >
        {item.icon}
        {item.label}
        {!!children?.length && (
          <CaretRight
            className={`ml-auto size-3 shrink-0 transition-transform duration-200 ${expanded ? "rotate-90" : ""}`}
          />
        )}
      </Button>
      {!!children?.length && expanded && (
        <div className="mt-1 space-y-1">
          {children.map((child) => (
            <NavigationEntry
              key={child.id}
              item={child}
              activeRoute={activeRoute}
              onRouteChange={onRouteChange}
              surface={surface}
              nested
              glidingIndicator={glidingIndicator}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function measureRelativeTo(el: HTMLElement, ancestor: HTMLElement) {
  let top = 0
  let left = 0
  let node: HTMLElement | null = el
  while (node && node !== ancestor) {
    top += node.offsetTop
    left += node.offsetLeft
    const parent: Element | null = node.offsetParent
    if (!(parent instanceof HTMLElement)) return null
    if (parent !== ancestor) {
      top += parent.clientTop - parent.scrollTop
      left += parent.clientLeft - parent.scrollLeft
    }
    node = parent
  }
  if (node !== ancestor) return null
  return {
    top,
    left,
    width: el.offsetWidth,
    height: el.offsetHeight,
  }
}

function navigationLayoutKey<RouteId extends string>(
  groups: ApplicationNavigationGroup<RouteId>[]
): string {
  const itemKey = (item: ApplicationNavigationItem<RouteId>): string =>
    `${item.id}:${item.label}${item.children?.length ? `(${item.children.map(itemKey).join(",")})` : ""}`
  return groups
    .map(
      (group) =>
        `${group.id}:${group.label ?? ""}[${group.items.map(itemKey).join(",")}]`
    )
    .join("|")
}

export function ApplicationNavigation<RouteId extends string>({
  groups,
  activeRoute,
  onRouteChange,
  ariaLabel,
  accentColor,
  surface = "sidebar",
}: {
  groups: ApplicationNavigationGroup<RouteId>[]
  activeRoute: RouteId
  onRouteChange: (route: RouteId) => void
  ariaLabel: string
  accentColor: string
  surface?: NavigationSurface
}) {
  const navRef = useRef<HTMLElement>(null)
  const layoutKey = navigationLayoutKey(groups)
  const [indicator, setIndicator] = useState<{
    top: number
    left: number
    width: number
    height: number
    visible: boolean
    ready: boolean
  }>({ top: 0, left: 0, width: 0, height: 0, visible: false, ready: false })

  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return
    // 用未受祖先 transform（如 Dialog zoom-in / Popover 缩放动画）影响的布局坐标定位指示条。
    const update = (animate: boolean) => {
      const current = nav.querySelector<HTMLElement>('[aria-current="page"]')
      const next = current ? measureRelativeTo(current, nav) : null
      if (!next) {
        setIndicator((prev) =>
          prev.visible ? { ...prev, visible: false } : prev
        )
        return
      }
      setIndicator((prev) => {
        const ready = animate ? prev.visible || prev.ready : false
        if (
          prev.visible &&
          prev.top === next.top &&
          prev.left === next.left &&
          prev.width === next.width &&
          prev.height === next.height &&
          prev.ready === ready
        ) {
          return prev
        }
        return { ...next, visible: true, ready }
      })
    }
    update(true)
    const observer = new ResizeObserver(() => update(false))
    observer.observe(nav)
    const current = nav.querySelector<HTMLElement>('[aria-current="page"]')
    if (current) observer.observe(current)
    return () => observer.disconnect()
  }, [activeRoute, layoutKey])

  return (
    <nav
      ref={navRef}
      aria-label={ariaLabel}
      className={`relative flex flex-col ${surface === "menu" ? "gap-3" : "gap-4"}`}
      style={{ "--application-accent": accentColor } as CSSProperties}
    >
      <div
        aria-hidden="true"
        data-active-indicator
        className={cn(
          "pointer-events-none absolute top-0 left-0 z-0",
          surface === "sidebar"
            ? "rounded-none rounded-r-(--ui-radius-control)"
            : "rounded-(--ui-radius-control)",
          indicator.ready &&
            "transition-[transform,width,height,opacity] duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        )}
        style={{
          width: indicator.width,
          height: indicator.height,
          transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
          opacity: indicator.visible ? 1 : 0,
          backgroundColor:
            "color-mix(in srgb, var(--application-accent) 20%, var(--popover))",
        }}
      />
      {groups.map((group) => (
        <div
          key={group.id}
          role="group"
          aria-label={group.label}
          className="relative z-10 space-y-1"
        >
          {group.label && (
            <div
              className={`py-1 text-xs font-medium text-muted-foreground ${surface === "panel" ? "px-2" : "px-4"}`}
            >
              {group.label}
            </div>
          )}
          {group.items.map((item) => (
            <NavigationEntry
              key={item.id}
              item={item}
              activeRoute={activeRoute}
              onRouteChange={onRouteChange}
              surface={surface}
              glidingIndicator
            />
          ))}
        </div>
      ))}
    </nav>
  )
}

export function ApplicationNavigationMenu<RouteId extends string>({
  groups,
  activeRoute,
  onRouteChange,
  ariaLabel,
  title,
  accentColor,
  progressAriaLabel,
  background,
  translucent,
}: {
  groups: ApplicationNavigationGroup<RouteId>[]
  activeRoute: RouteId
  onRouteChange: (route: RouteId) => void
  ariaLabel: string
  title: string
  accentColor: string
  progressAriaLabel: string
  background?: ReactNode
  translucent: boolean
}) {
  const [open, setOpen] = useState(false)
  const [scrollNode, setScrollNode] = useState<HTMLDivElement | null>(null)
  const scrollProgress = useScrollProgress(scrollNode)
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(visible) => {
        if (visible)
          scrollNode
            ?.querySelector('[aria-current="page"]')
            ?.scrollIntoView({ block: "nearest" })
      }}
    >
      <PopoverTrigger
        aria-label={ariaLabel}
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="-ml-1 rounded-(--ui-radius-control) text-muted-foreground hover:text-foreground"
          />
        }
      >
        <List className="size-5" />
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        aria-label={ariaLabel}
        className={cn(
          "w-56 max-w-[calc(100vw-2rem)] gap-0 overflow-hidden p-0",
          translucent && "bg-transparent"
        )}
      >
        {background}
        <div
          ref={setScrollNode}
          className="relative max-h-[min(58svh,24rem)] [scrollbar-width:none] overflow-y-auto p-2 [&::-webkit-scrollbar]:hidden"
        >
          <div className="sticky top-0 z-20 flex h-0 justify-end">
            <span
              role="progressbar"
              aria-label={progressAriaLabel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={scrollProgress}
              className="flex size-7 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground tabular-nums shadow-sm ring-1 ring-border"
            >
              {scrollProgress}
            </span>
          </div>
          <div className="px-3 pt-1 pr-10 pb-2 text-base font-medium">
            {title}
          </div>
          <ApplicationNavigation
            groups={groups}
            activeRoute={activeRoute}
            onRouteChange={(route) => {
              onRouteChange(route)
              setOpen(false)
            }}
            ariaLabel={ariaLabel}
            accentColor={accentColor}
            surface="menu"
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}
