import type { EcosystemItem, GardenPlant } from "@/lib/grid/types"

// 花园和旧花盆迁移共用的种子与积分计算。
export const HOUR = 3600000
export function plantSeed(plant: GardenPlant) {
  return plant.seed >>> 0
}
export function settleGarden(item: EcosystemItem, now: number): EcosystemItem {
  const anchor = item.pointsUpdatedAt ?? now
  const earned = Math.floor(Math.max(0, now - anchor) / HOUR)
  return {
    ...item,
    points: (item.points ?? 6) + earned,
    pointsUpdatedAt: anchor + earned * HOUR,
    album: item.album ?? [],
  }
}
