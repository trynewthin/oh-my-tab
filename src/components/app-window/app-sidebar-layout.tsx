import { X } from "@phosphor-icons/react"
import {
  createContext,
  useContext,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"

import AppWindowFrame from "@/components/app-window/app-window-frame"
import { Button } from "@/components/ui/button"
import CloseIcon from "@/components/ui/close-icon"
import type { AppId } from "@/lib/apps/ids"
import type { SurfaceOverrides } from "@/lib/appearance/surface-scope"
import { cn } from "@/lib/utils"

import {
  ApplicationNavigation,
  ApplicationNavigationMenu,
  NavigationEntry,
  navigationLeaves,
  type ApplicationNavigationGroup,
  type ApplicationNavigationItem,
} from "./app-navigation"

const ApplicationHeaderActionsContext = createContext<HTMLElement | null>(null)

export function ApplicationHeaderActions({
  children,
}: {
  children: ReactNode
}) {
  const mobileTarget = useContext(ApplicationHeaderActionsContext)
  return (
    <>
      <span className="hidden sm:contents">{children}</span>
      {mobileTarget && createPortal(children, mobileTarget)}
    </>
  )
}

const windowSizes = {
  default: { width: "sm:max-w-3xl", height: "sm:h-[min(560px,80svh)]" },
  large: {
    width: "sm:max-w-[min(960px,calc(100vw-3rem))]",
    height: "sm:h-[min(720px,85svh)]",
  },
  "extra-large": {
    width: "sm:max-w-[min(1040px,calc(100vw-3rem))]",
    height: "sm:h-[min(780px,85svh)]",
  },
}

export default function AppSidebarLayout<RouteId extends string>({
  applicationId,
  onClose,
  title,
  description,
  closeLabel,
  closeAriaLabel,
  navigationAriaLabel,
  navigationProgressAriaLabel,
  navigation,
  activeRoute,
  onRouteChange,
  accentColor,
  background,
  sidebarBackground,
  sidebarTranslucent = false,
  surface,
  size = "default",
  sidebarStyle = "floating",
  sidebarFooter,
  contentFlushBottom = false,
  children,
}: {
  applicationId: AppId
  onClose: () => void
  title: string
  description: string
  closeLabel: string
  closeAriaLabel: string
  navigationAriaLabel: string
  navigationProgressAriaLabel: string
  navigation: ApplicationNavigationGroup<RouteId>[]
  activeRoute: RouteId
  onRouteChange: (route: RouteId) => void
  accentColor: string
  background?: ReactNode
  sidebarBackground?: ReactNode
  sidebarTranslucent?: boolean
  surface?: SurfaceOverrides
  size?: keyof typeof windowSizes
  sidebarStyle?: "floating" | "panel"
  sidebarFooter?: ApplicationNavigationItem<RouteId>
  contentFlushBottom?: boolean
  children: ReactNode
}) {
  const [mobileActionsNode, setMobileActionsNode] =
    useState<HTMLDivElement | null>(null)
  const [routeMotion, setRouteMotion] = useState<
    "none" | "forward" | "backward"
  >("none")
  const contentRef = useRef<HTMLElement>(null)
  const panelSidebar = sidebarStyle === "panel"
  const pinnedItem = panelSidebar ? sidebarFooter : undefined
  const sidebarNavigation = pinnedItem
    ? navigation.flatMap((group) => {
        const items = group.items.filter((item) => item.id !== pinnedItem.id)
        if (items.length === group.items.length) return [group]
        if (!items.length) return []
        return [
          {
            ...group,
            items,
            label: items.length === 1 ? undefined : group.label,
          },
        ]
      })
    : navigation
  const routeOrder = [
    ...sidebarNavigation.flatMap((group) => navigationLeaves(group.items)),
    ...(pinnedItem ? [pinnedItem] : []),
  ]
  const activeIndex = routeOrder.findIndex((item) => item.id === activeRoute)
  const activeItem = routeOrder[activeIndex]

  function handleRouteChange(nextRoute: RouteId) {
    if (nextRoute === activeRoute) return
    const nextIndex = routeOrder.findIndex((item) => item.id === nextRoute)
    setRouteMotion(
      nextIndex !== -1 && activeIndex !== -1 && nextIndex < activeIndex
        ? "backward"
        : "forward"
    )
    contentRef.current?.scrollTo({ top: 0 })
    onRouteChange(nextRoute)
  }

  return (
    <AppWindowFrame
      id={applicationId}
      title={title}
      description={description}
      background={background}
      surface={surface}
      className={`h-svh w-screen max-w-none rounded-none ring-0 sm:h-auto sm:w-full sm:rounded-(--ui-radius-window) ${windowSizes[size].width}`}
    >
      <ApplicationHeaderActionsContext.Provider value={mobileActionsNode}>
        <div
          role="application"
          aria-label={title}
          data-application={applicationId}
          className={`relative flex h-full min-h-0 min-w-0 flex-col sm:flex-row ${windowSizes[size].height}`}
        >
          <header className="relative z-30 flex shrink-0 items-center gap-3 px-4 pt-4 pb-2 sm:hidden">
            <ApplicationNavigationMenu
              groups={navigation}
              activeRoute={activeRoute}
              onRouteChange={handleRouteChange}
              ariaLabel={navigationAriaLabel}
              title={title}
              accentColor={accentColor}
              progressAriaLabel={navigationProgressAriaLabel}
              background={sidebarBackground}
              translucent={sidebarTranslucent}
            />
            <span className="min-w-0 truncate text-base font-medium">
              {activeItem?.label ?? title}
            </span>
            <div
              ref={setMobileActionsNode}
              className="ml-auto flex shrink-0 items-center gap-2"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={closeAriaLabel}
              className="text-muted-foreground hover:bg-transparent hover:text-foreground dark:hover:bg-transparent"
              onClick={onClose}
            >
              <CloseIcon />
            </Button>
          </header>
          <aside
            className={cn(
              "relative hidden min-h-0 shrink-0",
              panelSidebar
                ? "my-5 ms-5 w-44 flex-col overflow-hidden rounded-(--ui-radius-panel) border border-ui-border-panel shadow-(--ui-shadow-panel) sm:flex"
                : "h-full w-36 sm:block",
              panelSidebar &&
                !sidebarTranslucent &&
                "bg-(--surface-sidebar-fill)"
            )}
          >
            {sidebarBackground}
            <div
              className={cn(
                panelSidebar
                  ? "absolute inset-x-0 top-0 z-10 flex h-13 items-center justify-between gap-2 ps-4 pe-3"
                  : "pointer-events-none absolute inset-x-0 top-0 px-4 pt-6 pb-4",
                panelSidebar &&
                  !sidebarTranslucent &&
                  "bg-[linear-gradient(to_bottom,var(--surface-sidebar-fill)_65%,transparent)]"
              )}
            >
              {!panelSidebar && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 z-10 bg-gradient-to-b from-popover from-70% to-transparent"
                />
              )}
              <div className="relative z-30 text-left text-base leading-6 font-medium">
                {title}
              </div>
              {panelSidebar && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={closeLabel}
                  title={closeAriaLabel}
                  className="text-muted-foreground"
                  onClick={onClose}
                >
                  <CloseIcon className="size-4" />
                </Button>
              )}
            </div>
            <div
              className={cn(
                "relative z-0 min-h-0 [scrollbar-width:none] overflow-y-auto [&::-webkit-scrollbar]:hidden",
                panelSidebar
                  ? `flex-1 scroll-pt-13 px-2 pt-13 ${pinnedItem ? "scroll-pb-13 pb-13" : "pb-3"}`
                  : "h-full pt-14 pb-[4.5rem]",
                // Fade the scrolling items without painting over the glass.
                panelSidebar &&
                  sidebarTranslucent &&
                  "[mask-image:linear-gradient(to_bottom,transparent_2.125rem,black_3.25rem,black_calc(100%_-_var(--sidebar-footer-height,0px)),transparent_calc(100%_-_var(--sidebar-footer-height,0px)*0.65))]",
                sidebarTranslucent &&
                  pinnedItem &&
                  "[--sidebar-footer-height:3.25rem]"
              )}
            >
              <ApplicationNavigation
                groups={sidebarNavigation}
                activeRoute={activeRoute}
                onRouteChange={handleRouteChange}
                ariaLabel={navigationAriaLabel}
                accentColor={accentColor}
                surface={panelSidebar ? "panel" : "sidebar"}
              />
            </div>
            {pinnedItem && (
              <div
                className={cn(
                  "pointer-events-none absolute inset-x-0 bottom-0 z-10 flex h-13 items-center px-2",
                  !sidebarTranslucent &&
                    "bg-[linear-gradient(to_top,var(--surface-sidebar-fill)_65%,transparent)]"
                )}
                style={{ "--application-accent": accentColor } as CSSProperties}
              >
                <div className="pointer-events-auto w-full">
                  <NavigationEntry
                    item={pinnedItem}
                    activeRoute={activeRoute}
                    onRouteChange={handleRouteChange}
                    surface="panel"
                  />
                </div>
              </div>
            )}
            {!panelSidebar && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-4">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 -top-16 bottom-0 z-10 bg-gradient-to-t from-popover/75 via-popover/30 to-transparent"
                />
                <div className="relative z-30 overflow-hidden rounded-(--ui-radius-panel) border border-ui-border-panel bg-popover shadow-(--ui-shadow-panel)">
                  <Button
                    type="button"
                    variant="ghost"
                    className="pointer-events-auto w-full justify-between rounded-none border-0 bg-transparent px-4 text-sm shadow-none hover:bg-muted dark:hover:bg-muted"
                    onClick={onClose}
                  >
                    <X aria-hidden="true" />
                    {closeLabel}
                  </Button>
                </div>
              </div>
            )}
          </aside>
          <section
            ref={contentRef}
            aria-label={activeItem?.label}
            data-application-content
            className={cn(
              "relative z-30 min-h-0 min-w-0 flex-1 overflow-y-auto px-4 pt-5",
              panelSidebar
                ? "sm:px-(--ui-padding-window)"
                : "sm:px-(--ui-padding-window) sm:pt-(--ui-padding-window)",
              !contentFlushBottom &&
                (panelSidebar ? "pb-5" : "pb-5 sm:pb-(--ui-padding-window)")
            )}
          >
            <div
              key={activeRoute}
              data-route-transition={routeMotion}
              className={cn(
                contentFlushBottom ? "h-full" : "min-h-full",
                routeMotion === "forward" && "app-route-enter-forward",
                routeMotion === "backward" && "app-route-enter-backward"
              )}
            >
              {children}
            </div>
          </section>
        </div>
      </ApplicationHeaderActionsContext.Provider>
    </AppWindowFrame>
  )
}
