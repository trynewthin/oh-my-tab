import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import {
  gardenAlbumPlantKey,
  removeGardenAlbumPlants,
} from "@/application/grid/garden"
import { useGardenStore } from "@/stores/garden-store"
import { plantName } from "@/lib/garden/garden"
import type { EcosystemItem, GardenPlant } from "@/lib/grid/types"
import Ecosystem from "./ecosystem"
import { useTranslation } from "react-i18next"
export default function GardenAlbum({
  value,
  canDisplay,
  onDisplay,
  onClose,
}: {
  value: EcosystemItem
  canDisplay: boolean
  onDisplay: (plant: GardenPlant) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const album = useGardenStore((state) => state.album)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  function removeSelected() {
    if (removeGardenAlbumPlants(selected)) setSelected([])
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="flex max-h-[80svh] flex-col overflow-hidden sm:max-w-2xl">
        <DialogHeader className="pr-32">
          <DialogTitle>{t("grid.ecosystem.albumTitle")}</DialogTitle>
        </DialogHeader>
        <Button
          variant="outline"
          className="absolute top-4 right-14 h-8"
          onClick={() => {
            setSelecting(!selecting)
            setSelected([])
          }}
        >
          {selecting
            ? t("grid.ecosystem.albumDone")
            : t("grid.ecosystem.albumManage")}
        </Button>
        {selecting && (
          <div
            className="flex shrink-0 flex-wrap gap-2"
            role="toolbar"
            aria-label={t("grid.ecosystem.albumToolbar")}
          >
            {selecting && (
              <>
                <Button
                  variant="outline"
                  onClick={() =>
                    setSelected(
                      selected.length === album.length
                        ? []
                        : album.map(gardenAlbumPlantKey)
                    )
                  }
                >
                  {selected.length === album.length && album.length
                    ? t("grid.ecosystem.deselectAll")
                    : t("grid.ecosystem.selectAll")}
                </Button>
                <Button
                  variant="destructive"
                  disabled={!selected.length}
                  onClick={removeSelected}
                >
                  {selected.length
                    ? t("grid.ecosystem.albumDelete", {
                        count: selected.length,
                      })
                    : t("grid.bulk.delete")}
                </Button>
              </>
            )}
          </div>
        )}
        <div
          className="-mx-(--ui-padding-window) -mb-(--ui-padding-window) min-h-0 overflow-y-auto overscroll-contain px-(--ui-padding-window) pt-1 pb-(--ui-padding-window)"
          data-album-scroll
        >
          {!album.length ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {t("grid.ecosystem.albumEmpty")}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {album.map((plant) => (
                <button
                  key={gardenAlbumPlantKey(plant)}
                  role={selecting ? "checkbox" : undefined}
                  aria-checked={
                    selecting
                      ? selected.includes(gardenAlbumPlantKey(plant))
                      : undefined
                  }
                  aria-label={plantName(plant)}
                  disabled={!selecting && !canDisplay}
                  title={
                    !selecting && !canDisplay
                      ? t("grid.ecosystem.albumSwitchHint")
                      : undefined
                  }
                  onClick={() =>
                    selecting
                      ? setSelected((previous) =>
                          previous.includes(gardenAlbumPlantKey(plant))
                            ? previous.filter(
                                (key) => key !== gardenAlbumPlantKey(plant)
                              )
                            : [...previous, gardenAlbumPlantKey(plant)]
                        )
                      : onDisplay(plant)
                  }
                  className={`min-w-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 ${selected.includes(gardenAlbumPlantKey(plant)) ? "ring-2 ring-primary ring-inset" : ""}`}
                >
                  <div className="aspect-square">
                    <Ecosystem
                      item={{ ...value, plants: [plant] }}
                      preview
                      animated={false}
                    />
                  </div>
                  <span className="block truncate pb-2 text-sm">
                    {plantName(plant)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
