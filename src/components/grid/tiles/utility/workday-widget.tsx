import type { CSSProperties } from "react"
import { useTranslation } from "react-i18next"
import { useWallClock } from "@/hooks/use-wall-clock"
import { usePreciseClock } from "@/hooks/use-precise-clock"
import type { UtilityWidgetItem } from "@/lib/widgets/types"
import {
  workdayDigits,
  workdayPercent,
  workdayReading,
} from "@/lib/widgets/workday"
import { WidgetSurface, type WidgetProps } from "./surface"
import "./workday.css"

const WIDE_TICKS = Array.from({ length: 33 }, (_, index) => ({
  index,
  ratio: index / 32,
  tier: index % 8 === 0 ? "major" : index % 4 === 0 ? "mid" : "minor",
}))

const DIAL_TICKS = Array.from({ length: 36 }, (_, index) => ({
  index,
  ratio: index / 36,
  angle: index * 10,
  major: index % 9 === 0,
}))

export default function WorkdayTile(
  props: WidgetProps<Extract<UtilityWidgetItem, { kind: "workday" }>>
) {
  const { item, sample = false, preview } = props
  const { t } = useTranslation()
  const compact = item.size === "small"
  const clockTime = useWallClock(sample)
  const sampleShift = workdayReading(item, clockTime)
  const wallTime = sample
    ? (sampleShift.start + sampleShift.end) / 2 + 123
    : clockTime
  const active = workdayReading(item, wallTime).phase === "working"
  const now = usePreciseClock(active && !sample, wallTime)
  const reading = workdayReading(item, now)
  const digits = workdayDigits(reading.remainingMs)
  const percent = workdayPercent(reading)
  const done = reading.phase === "done"
  const working = reading.phase === "working"
  const lastMinute = working && reading.remainingMs <= 60_000
  const label = t(`widgets.workday.${reading.phase}`)
  const progressStyle = {
    "--workday-progress": `${reading.progress * 100}%`,
  } as CSSProperties

  return (
    <WidgetSurface
      {...props}
      header={false}
      background={false}
      className="utility-workday"
    >
      <div
        className="workday-backdrop"
        data-phase={reading.phase}
        data-animated={(!preview && !!item.dynamicEffect) || undefined}
        data-celebrating={(!preview && reading.celebrating) || undefined}
        aria-hidden="true"
        style={progressStyle}
      >
        {!compact && <div className="workday-backdrop-wash" />}
        <div className="workday-backdrop-glow" />
      </div>

      {compact ? (
        <div
          className="workday-dial-scene"
          data-phase={reading.phase}
          data-finale={lastMinute || undefined}
          data-celebrating={(!preview && reading.celebrating) || undefined}
        >
          <svg
            viewBox="0 0 120 120"
            className="workday-dial-svg"
            aria-hidden="true"
          >
            <g className="workday-dial-ticks">
              {DIAL_TICKS.map((tick) => {
                const passed =
                  done || (working && tick.ratio <= reading.progress)
                return (
                  <line
                    key={tick.index}
                    x1="60"
                    y1={tick.major ? 3.5 : 5}
                    x2="60"
                    y2={tick.major ? 9.5 : 8.5}
                    transform={`rotate(${tick.angle} 60 60)`}
                    className="workday-dial-tick"
                    data-major={tick.major || undefined}
                    data-passed={passed || undefined}
                  />
                )
              })}
            </g>
            <circle cx="60" cy="60" r="45" className="workday-dial-track" />
            <circle
              cx="60"
              cy="60"
              r="45"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 * (1 - reading.progress)}
              transform="rotate(-90 60 60)"
              className="workday-dial-arc"
            />
            {working && (
              <g
                className="workday-dial-tip"
                transform={`rotate(${reading.progress * 360} 60 60)`}
              >
                <circle
                  cx="60"
                  cy="15"
                  r="5.5"
                  className="workday-dial-tip-halo"
                />
                <circle
                  cx="60"
                  cy="15"
                  r="2.6"
                  className="workday-dial-tip-dot"
                />
              </g>
            )}
          </svg>
          <div className="workday-dial-core">
            <span
              className="workday-dial-label"
              role={done ? undefined : "status"}
            >
              {label}
            </span>
            {done ? (
              <strong className="workday-dial-free" role="status">
                {t("widgets.workday.free")}
              </strong>
            ) : (
              <span
                className="workday-dial-time"
                role="timer"
                aria-live="off"
                aria-label={`${label} ${digits.time}`}
              >
                <strong>{digits.time}</strong>
              </span>
            )}
            {working ? (
              <span className="workday-dial-fraction" aria-hidden="true">
                .{digits.fraction}
              </span>
            ) : !done ? (
              <span className="workday-dial-target" aria-hidden="true">
                {item.startTime}
              </span>
            ) : null}
            <span className="workday-dial-percent" aria-hidden="true">
              {percent}%
            </span>
          </div>
        </div>
      ) : (
        <div
          className="workday-scene"
          data-phase={reading.phase}
          data-finale={lastMinute || undefined}
          data-celebrating={(!preview && reading.celebrating) || undefined}
          style={progressStyle}
        >
          <div className="workday-meta">
            <span className="workday-status">
              <span className="workday-dot" aria-hidden="true" />
              <span
                className="workday-label"
                role={done ? undefined : "status"}
              >
                {label}
              </span>
            </span>
            <span className="workday-schedule" aria-hidden="true">
              {item.startTime} – {item.endTime}
            </span>
          </div>

          <div className="workday-hero">
            {done ? (
              <strong className="workday-free" role="status">
                {t("widgets.workday.free")}
              </strong>
            ) : (
              <span
                className="workday-time"
                role="timer"
                aria-live="off"
                aria-label={`${label} ${digits.time}`}
              >
                <strong>{digits.time}</strong>
                {working && (
                  <span className="workday-fraction" aria-hidden="true">
                    .{digits.fraction}
                  </span>
                )}
              </span>
            )}
            <span className="workday-percent" aria-hidden="true">
              {percent}%
            </span>
          </div>

          <div className="workday-gauge" aria-hidden="true">
            <div className="workday-scale">
              {WIDE_TICKS.map((tick) => (
                <span
                  key={tick.index}
                  className="workday-tick"
                  data-tier={tick.tier}
                  data-passed={
                    done ||
                    (working && tick.ratio <= reading.progress) ||
                    undefined
                  }
                />
              ))}
            </div>
            <div className="workday-rail">
              <div className="workday-rail-fill" />
              {working && <span className="workday-rail-head" />}
            </div>
          </div>
        </div>
      )}
    </WidgetSurface>
  )
}
