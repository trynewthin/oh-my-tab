import { useState, type ReactNode, type Ref } from "react"
import { cn } from "@/lib/utils"

export default function PreviewSettings({
  preview,
  label,
  configurationRef,
  hidden = false,
  children,
}: {
  preview: ReactNode
  label: string
  configurationRef?: Ref<HTMLDivElement>
  hidden?: boolean
  children: ReactNode
}) {
  const [scrolled, setScrolled] = useState(false)
  return (
    <div className="relative isolate flex h-full min-h-0 min-w-0 flex-col gap-3">
      {preview}
      <div
        ref={configurationRef}
        role="region"
        aria-label={label}
        hidden={hidden}
        tabIndex={0}
        onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)}
        className={cn(
          "-mr-4 min-h-0 flex-1 scroll-pt-3 [scrollbar-gutter:stable] space-y-4 overflow-y-auto overscroll-contain pr-4 pb-5 outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset sm:-mr-(--ui-padding-window) sm:pr-(--ui-padding-window)",
          scrolled &&
            "[mask-image:linear-gradient(to_bottom,transparent,black_0.75rem)]"
        )}
      >
        {children}
      </div>
    </div>
  )
}
