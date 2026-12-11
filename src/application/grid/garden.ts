import { i18n } from "@/i18n"
import { dispatchProjectedCommand } from "@/lib/data/projection"
import { plantSeed } from "@/lib/garden/garden-state"
import type { EcosystemItem, GardenPlant } from "@/lib/grid/types"
import { useGardenStore } from "@/stores/garden-store"
import { useTabGridStore } from "@/stores/tab-grid-store"
import { toast } from "@/stores/toast-store"

export function gardenAlbumPlantKey(plant: GardenPlant) {
  return `${plantSeed(plant)}-${plant.plantedAt}`
}

export function removeGardenAlbumPlants(keys: string[]) {
  const { album } = useGardenStore.getState()
  const selected = new Set(keys)
  const removed = album.filter((plant) =>
    selected.has(gardenAlbumPlantKey(plant))
  )
  if (!removed.length) return false

  useGardenStore.projection.update({
    album: album.filter((plant) => !selected.has(gardenAlbumPlantKey(plant))),
  })
  toast(
    i18n.t("grid.ecosystem.albumRemoved", { count: removed.length }),
    "success",
    {
      label: i18n.t("grid.notify.undo"),
      run: () => {
        useGardenStore.projection.update(({ album }) => {
          const existing = new Set(album.map(gardenAlbumPlantKey))
          return {
            album: [
              ...album,
              ...removed.filter(
                (plant) => !existing.has(gardenAlbumPlantKey(plant))
              ),
            ].sort((a, b) => a.plantedAt - b.plantedAt),
          }
        })
      },
    }
  )
  return true
}

export async function saveGardenWidget(next: EcosystemItem) {
  try {
    await dispatchProjectedCommand(
      {
        type: "garden.update-widget",
        garden: {
          ...useGardenStore.getState(),
          points: next.points!,
          pointsUpdatedAt: next.pointsUpdatedAt!,
          album: next.album ?? [],
          lastCheckIn: next.lastCheckIn,
          initialized: true,
        },
        widget: {
          id: next.id,
          kind: next.kind,
          name: next.name,
          size: next.size,
          color: next.color,
          species: next.species,
          plants: next.plants,
        },
      },
      {
        garden: useGardenStore.projection.source(),
        grid: useTabGridStore.projection.source(),
      }
    )
  } finally {
    await Promise.all([
      useGardenStore.projection.rehydrate(),
      useTabGridStore.projection.rehydrate(),
    ])
  }
}
