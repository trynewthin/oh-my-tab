import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react"
import { useTranslation } from "react-i18next"
import { ArrowUp, Check, MagnifyingGlass } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import SurfaceScope from "@/components/ui/surface-scope"
import { useGlobalUiAppearance } from "@/components/ui/surface-scope-context"
import {
  PromptInput,
  PromptInputActions,
  PromptInputTextarea,
} from "@/components/ui/prompt-input"
import { usePromptStore } from "@/stores/prompt-store"
import { useGridStore } from "@/stores/grid-store"
import { useHomeSettingsStore } from "@/stores/home-settings-store"
import TabBackground from "@/components/grid/shared/tab-background"
import TabSurface from "@/components/grid/shared/tab-surface"
import { useCardFrame } from "@/components/grid/shared/use-card-frame"
import TabUI from "@/components/grid/tiles/bookmark/tab-ui"
import type { TabItem } from "@/lib/grid/types"
import { useSearchSuggestions } from "@/components/search/use-search-suggestions"
import SearchShortcuts from "@/components/search/search-shortcuts"
import SearchShortcutsPreview from "@/components/search/search-shortcuts-preview"
import SearchEngineSelect from "@/components/search/search-engine-select"
import {
  searchControlAppearanceClassName,
  searchSurfaceBackgroundClassName,
} from "@/components/search/search-surface-styles"
import { useSearchEngineStore } from "@/stores/search-engine-store"

import type { SearchBoxStyle } from "@/lib/home"

type SearchPromptProps = {
  onSubmit?: (message: string) => void
  style?: SearchBoxStyle
  embedded?: boolean
  width?: number
  topGap?: number
  preview?: boolean
}

function readableForeground(hex: string) {
  const channels = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4)
  })
  const luminance =
    channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
  return luminance > 0.179 ? "#18181b" : "#ffffff"
}

export default function SearchPrompt({
  onSubmit,
  style,
  embedded = false,
  width,
  topGap = 24,
  preview = false,
}: SearchPromptProps) {
  const { t } = useTranslation()
  const draft = usePromptStore((state) => (preview ? "" : state.draft))
  const setDraft = usePromptStore((state) => state.setDraft)
  const items = useGridStore((state) => state.items)
  const themeColor = useHomeSettingsStore((state) => state.color)
  const backgroundType = useHomeSettingsStore((state) => state.backgroundType)
  const openInNewTab = useSearchEngineStore((state) => state.openInNewTab)
  const storedSearchBoxStyle = useHomeSettingsStore(
    (state) => state.searchBoxStyle
  )
  const searchShortcutsCount = useHomeSettingsStore(
    (state) => state.searchShortcuts.controls.length
  )
  const searchBoxStyle = style ?? storedSearchBoxStyle
  const Shortcuts = preview ? SearchShortcutsPreview : SearchShortcuts
  const root = useRef<HTMLDivElement>(null)
  const globalAppearance = useGlobalUiAppearance()
  const embeddedFrame = useCardFrame(embedded ? "component" : undefined)
  const listId = useId()
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [active, setActive] = useState(-1)
  const [submitted, setSubmitted] = useState(false)
  const [composing, setComposing] = useState(false)
  const query = draft.trim()
  const suggestions = useSearchSuggestions(
    query,
    focused && !dismissed && !composing
  )
  const matches = useMemo(() => {
    if (!query) return []
    const needle = query.toLocaleLowerCase()
    const seen = new Set<string>()
    return items
      .flatMap((item): TabItem[] =>
        item.kind === "tab"
          ? [item]
          : item.kind === "folder"
            ? item.tabs.map((tab) => ({
                ...tab,
                kind: "tab",
                size: tab.size ?? "small",
                color: tab.color ?? item.color,
              }))
            : item.kind === "button-slot"
              ? item.controls.flatMap((control) =>
                  control.kind === "site"
                    ? [
                        {
                          id: control.id,
                          kind: "tab" as const,
                          name: control.name,
                          url: control.url,
                          icon: control.icon,
                          texture: control.origin?.texture,
                          size: "small" as const,
                          color: item.color,
                        },
                      ]
                    : []
                )
              : []
      )
      .filter((tab) => {
        const match = `${tab.name} ${tab.url}`
          .toLocaleLowerCase()
          .includes(needle)
        if (!match || seen.has(tab.url)) return false
        seen.add(tab.url)
        return true
      })
      .slice(0, 6)
  }, [items, query])
  const words = suggestions.slice(0, 5)
  const optionCount = matches.length + words.length
  const expanded = focused && !dismissed && !composing && optionCount > 0
  const selected = expanded && active >= 0 && active < optionCount ? active : -1

  useEffect(() => {
    if (preview) return
    function shortcut(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      if (
        event.key !== "/" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        event.isComposing ||
        event.defaultPrevented
      )
        return
      if (
        target?.closest(
          "input, textarea, select, button, [contenteditable], [role='combobox']"
        ) ||
        document.querySelector(
          "[role='dialog'], [role='menu'], [data-slot='popover-content']"
        )
      )
        return
      event.preventDefault()
      root.current?.querySelector<HTMLElement>("textarea, input")?.focus()
    }
    window.addEventListener("keydown", shortcut)
    return () => window.removeEventListener("keydown", shortcut)
  }, [preview])

  useEffect(() => {
    if (!submitted) return
    const timer = window.setTimeout(() => setSubmitted(false), 1000)
    return () => window.clearTimeout(timer)
  }, [submitted])

  useEffect(() => {
    if (selected >= 0)
      document
        .getElementById(`${listId}-${selected}`)
        ?.scrollIntoView({ block: "nearest" })
  }, [selected, listId])

  function complete() {
    setDraft("")
    setActive(-1)
    setDismissed(true)
    setSubmitted(true)
  }

  function search() {
    if (!query || !onSubmit) return
    onSubmit(query)
    complete()
  }

  function choose(index: number) {
    const tab = matches[index]
    if (tab) {
      window.open(tab.url, "_blank", "noopener,noreferrer")
      complete()
    } else {
      const word = words[index - matches.length]
      if (word && onSubmit) {
        onSubmit(word)
        complete()
      }
    }
  }

  const rootProps = {
    ref: root,
    inert: preview,
    className: `relative isolate z-20 w-full shrink-0 ${embedded ? "h-full" : "mx-auto max-w-3xl"} ${searchBoxStyle === "minimal" ? (embedded ? "flex items-center" : searchShortcutsCount > 0 ? "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2" : "") : embedded ? "flex flex-col" : ""}`,
    style: !embedded ? { width, marginTop: topGap } : undefined,
    "data-tour":
      !preview && searchBoxStyle === "minimal" ? "search" : undefined,
    onMouseDown: embedded
      ? (event: ReactMouseEvent) => event.stopPropagation()
      : undefined,
    onKeyDown: embedded
      ? (event: ReactKeyboardEvent) => event.stopPropagation()
      : undefined,
  }
  const content = (
    <>
      {searchBoxStyle === "minimal" ? (
        <div
          className={`contents ${embedded ? "[&>div:last-child]:h-full" : ""}`}
        >
          {!embedded && <Shortcuts compact />}
          <div
            data-search-input-shell=""
            data-home-search-control={embedded ? undefined : ""}
            data-card-shadow={embedded ? embeddedFrame?.shadow : undefined}
            className={`flex h-10 min-w-0 flex-1 items-center overflow-hidden border bg-clip-padding transition-colors focus-within:border-ring ${embedded ? "rounded-(--ui-radius-tile) border-ui-border-tile" : searchControlAppearanceClassName} ${searchSurfaceBackgroundClassName(backgroundType)}`}
            style={
              embedded
                ? { borderWidth: "var(--ui-tile-border-width)" }
                : undefined
            }
          >
            <SearchEngineSelect
              inset={embedded ? "padded" : "flush"}
              preview={preview}
            />
            <input
              value={draft}
              type="text"
              inputMode="search"
              autoComplete="off"
              aria-label={t("shell.home.searchInput")}
              placeholder={t("shell.home.searchPlaceholder")}
              role="combobox"
              aria-autocomplete="list"
              aria-haspopup="listbox"
              aria-expanded={expanded}
              aria-controls={expanded ? listId : undefined}
              aria-activedescendant={
                selected >= 0 ? `${listId}-${selected}` : undefined
              }
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground"
              onChange={(event) => {
                setDraft(event.target.value)
                setActive(-1)
                setDismissed(false)
                setSubmitted(false)
              }}
              onCompositionStart={() => setComposing(true)}
              onCompositionEnd={() => {
                setComposing(false)
                setActive(-1)
              }}
              onFocus={() => {
                setFocused(true)
                setDismissed(false)
              }}
              onBlur={() => {
                setFocused(false)
                setActive(-1)
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  if (selected >= 0) choose(selected)
                  else search()
                } else if (event.key === "Escape") {
                  event.preventDefault()
                  setDismissed(true)
                  setActive(-1)
                } else if (
                  optionCount > 0 &&
                  (event.key === "ArrowDown" || event.key === "ArrowUp")
                ) {
                  event.preventDefault()
                  setDismissed(false)
                  const count = optionCount
                  setActive(
                    event.key === "ArrowDown"
                      ? (selected + 1) % count
                      : selected < 0
                        ? count - 1
                        : (selected + count - 1) % count
                  )
                }
              }}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("shell.home.searchButton")}
              title={t(
                openInNewTab
                  ? "shell.home.searchButtonTitle"
                  : "shell.home.searchButtonTitleCurrentTab"
              )}
              disabled={!query || !onSubmit}
              className={`text-muted-foreground transition-[color,opacity,scale] duration-150 enabled:hover:scale-105 enabled:hover:text-foreground enabled:active:scale-95 motion-reduce:transform-none motion-reduce:transition-none ${embedded ? "mr-1.5 size-10 rounded-full bg-transparent hover:bg-transparent dark:hover:bg-transparent" : "mr-1"}`}
              onClick={(event) => {
                event.stopPropagation()
                search()
              }}
            >
              <MagnifyingGlass className={embedded ? "size-5" : undefined} />
            </Button>
          </div>
        </div>
      ) : (
        <PromptInput
          data-home-search-control={embedded ? undefined : ""}
          className={`relative isolate overflow-hidden ${embedded ? "h-full rounded-(--ui-radius-tile) shadow-none" : searchControlAppearanceClassName} ${backgroundType === "solid" ? "dark:bg-card" : searchSurfaceBackgroundClassName(backgroundType)}`}
          value={draft}
          onValueChange={(value) => {
            setDraft(value)
            setActive(-1)
            setDismissed(false)
            setSubmitted(false)
          }}
          onSubmit={() => (selected >= 0 ? choose(selected) : search())}
          data-tour={preview ? undefined : "search"}
        >
          <PromptInputTextarea
            aria-label={t("shell.home.conversationInput")}
            placeholder={t("shell.home.searchPlaceholder")}
            role="combobox"
            aria-autocomplete="list"
            aria-haspopup="listbox"
            aria-expanded={expanded}
            aria-controls={expanded ? listId : undefined}
            aria-activedescendant={
              selected >= 0 ? `${listId}-${selected}` : undefined
            }
            onCompositionStart={() => setComposing(true)}
            onCompositionEnd={() => {
              setComposing(false)
              setActive(-1)
            }}
            onFocus={() => {
              setFocused(true)
              setDismissed(false)
            }}
            onBlur={() => {
              setFocused(false)
              setActive(-1)
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault()
                setDismissed(true)
                setActive(-1)
              } else if (
                optionCount > 0 &&
                (event.key === "ArrowDown" || event.key === "ArrowUp")
              ) {
                event.preventDefault()
                setDismissed(false)
                const count = optionCount
                setActive(
                  event.key === "ArrowDown"
                    ? (selected + 1) % count
                    : selected < 0
                      ? count - 1
                      : (selected + count - 1) % count
                )
              }
            }}
          />
          <PromptInputActions
            className={`justify-end gap-1 px-2 pt-1 pb-1 sm:gap-2 ${embedded ? "mt-auto" : ""}`}
          >
            {!embedded && <Shortcuts compact={false} />}
            <SearchEngineSelect preview={preview} />
            <Button
              type="button"
              size="icon"
              aria-label={t("shell.home.searchButton")}
              title={t(
                openInNewTab
                  ? "shell.home.searchButtonTitle"
                  : "shell.home.searchButtonTitleCurrentTab"
              )}
              disabled={!query || !onSubmit}
              className="transition-[filter,opacity,scale] duration-150 enabled:hover:scale-105 enabled:hover:brightness-110 enabled:active:scale-95 motion-reduce:transform-none motion-reduce:transition-none"
              style={{
                backgroundColor: themeColor,
                color: readableForeground(themeColor),
              }}
              onClick={(event) => {
                event.stopPropagation()
                search()
              }}
            >
              {submitted ? <Check /> : <ArrowUp />}
            </Button>
          </PromptInputActions>
        </PromptInput>
      )}
      <span role="status" className="sr-only">
        {submitted && openInNewTab ? t("shell.home.openedInNewTab") : ""}
      </span>
      {expanded && (
        <div
          id={listId}
          role="listbox"
          aria-label={t("shell.home.suggestions")}
          className={`absolute top-full right-0 left-0 mt-2 max-h-[min(340px,45svh)] overflow-y-auto rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-lg ${searchBoxStyle === "minimal" && !embedded && searchShortcutsCount > 0 ? "col-start-2 col-end-3" : ""}`}
          style={embedded ? { zIndex: 60 } : undefined}
          onMouseDown={(event) => event.preventDefault()}
        >
          {matches.length > 0 && (
            <div
              role="group"
              aria-label={t("shell.home.matchedBookmarks")}
              className="grid auto-rows-[44px] grid-cols-1 gap-3 p-1.5 min-[480px]:grid-cols-2 min-[720px]:grid-cols-3"
            >
              {matches.map((tab, index) => (
                <div
                  key={tab.url}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-label={tab.name}
                  aria-selected={selected === index}
                  className={`relative isolate min-w-0 cursor-pointer rounded-2xl outline-none hover:ring-2 hover:ring-foreground/15 ${tab.size === "medium" ? "row-span-2" : ""} ${selected === index ? "ring-2 ring-foreground/30" : ""}`}
                  onClick={() => choose(index)}
                >
                  <TabSurface>
                    <TabBackground item={tab} animated={!!tab.dynamicEffect} />
                    <TabUI
                      item={
                        tab.size === "medium" ? tab : { ...tab, size: "small" }
                      }
                      compact={tab.size !== "medium"}
                      preview
                    />
                  </TabSurface>
                </div>
              ))}
            </div>
          )}
          {words.map((word, offset) => {
            const index = matches.length + offset
            return (
              <div
                key={word}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={selected === index}
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ${selected === index ? "bg-muted" : "hover:bg-muted/60"}`}
                onClick={() => choose(index)}
              >
                <MagnifyingGlass className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-sm">{word}</span>
              </div>
            )
          })}
        </div>
      )}
    </>
  )

  // 小组件内嵌的搜索框沿用所在表面；主页搜索区作为 home-search 作用域还原全局外观。
  return embedded ? (
    <div {...rootProps}>{content}</div>
  ) : (
    <SurfaceScope surface="home-search" {...globalAppearance} {...rootProps}>
      {content}
    </SurfaceScope>
  )
}
