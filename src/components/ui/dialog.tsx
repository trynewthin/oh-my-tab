import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { cn } from "cn"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { useSurfacePortalProps } from "@/components/ui/surface-scope-context"
import CloseIcon from "@/components/ui/close-icon"

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      forceRender
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/30 duration-180 [animation-timing-function:cubic-bezier(0.2,0,0,1)] motion-reduce:animate-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  headerAction,
  overlayClassName,
  inPortal = false,
  style,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
  headerAction?: React.ReactNode
  overlayClassName?: string
  inPortal?: boolean
}) {
  const { t } = useTranslation()
  const surface = useSurfacePortalProps(style)
  const scrollClass = typeof className === "string" ? className : ""
  const internalScroll = scrollClass.includes("overflow-y-auto")
  const popup = (
    <DialogPrimitive.Popup
      data-slot="dialog-content"
      {...surface}
      className={cn(
        "fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-6 rounded-(--ui-radius-window) border border-ui-border-window bg-popover p-(--ui-padding-window) text-sm text-popover-foreground shadow-(--ui-shadow-window) duration-240 outline-none [animation-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none sm:max-w-md data-open:animate-in data-open:fade-in-0 data-open:zoom-in-[0.98] data-closed:animate-out data-closed:duration-160 data-closed:fade-out-0 data-closed:[animation-timing-function:cubic-bezier(0.4,0,1,1)] data-closed:zoom-out-[0.98]",
        internalScroll
          ? `${scrollClass.replace("overflow-y-auto", "overflow-hidden")} flex flex-col p-0`
          : className
      )}
      {...props}
    >
      {internalScroll ? (
        <div className="grid min-h-0 flex-1 gap-6 overflow-x-hidden overflow-y-auto overscroll-contain p-(--ui-padding-window)">
          {children}
        </div>
      ) : (
        children
      )}
      {headerAction && (
        <div
          className={cn(
            "absolute top-4",
            showCloseButton ? "right-12" : "right-4"
          )}
        >
          {headerAction}
        </div>
      )}
      {showCloseButton && (
        <DialogPrimitive.Close
          data-slot="dialog-close"
          render={
            <Button
              variant="ghost"
              className="absolute top-4 right-4 text-muted-foreground hover:bg-transparent hover:text-foreground dark:hover:bg-transparent"
              size="icon-sm"
            />
          }
        >
          <CloseIcon />
          <span className="sr-only">{t("shell.common.close")}</span>
        </DialogPrimitive.Close>
      )}
    </DialogPrimitive.Popup>
  )

  if (inPortal) return popup

  return (
    <DialogPortal>
      <DialogOverlay className={overlayClassName} />
      {popup}
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          Close
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-base leading-none font-medium",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
