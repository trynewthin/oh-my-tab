import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import SettingInfo from "./setting-info"

export default function SettingItem({
  label,
  htmlFor,
  labelId,
  labelAction,
  description,
  className,
  wide = false,
  children,
}: {
  label: string
  htmlFor?: string
  labelId?: string
  labelAction?: ReactNode
  description?: ReactNode
  className?: string
  wide?: boolean
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        "grid items-center gap-3",
        wide
          ? "grid-cols-1 sm:grid-cols-[minmax(0,3fr)_minmax(0,7fr)]"
          : "grid-cols-2 sm:grid-cols-[minmax(0,1fr)_11rem]",
        className
      )}
    >
      <div className="flex items-center gap-1">
        {htmlFor ? (
          <label id={labelId} htmlFor={htmlFor} className="text-sm">
            {label}
          </label>
        ) : (
          <span id={labelId} className="text-sm">
            {label}
          </span>
        )}
        {labelAction}
        {description !== undefined && (
          <SettingInfo label={label}>{description}</SettingInfo>
        )}
      </div>
      {children}
    </div>
  )
}
