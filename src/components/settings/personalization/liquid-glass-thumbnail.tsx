import MaterialSurface from "@/components/effects/material-surface"
import type { MaterialConfig } from "@/lib/material/registry"
import { cn } from "@/lib/utils"
import "./glass-preview-backdrop.css"

/** 液态玻璃缩略图：示例壁纸上叠一块玻璃，供材质目录与材质色板共用。 */
export default function LiquidGlassThumbnail({
  material,
  color,
  textureId,
  sample = false,
  className,
}: {
  material: MaterialConfig
  color: string
  textureId: string
  /** 色板使用静态采样渲染。 */
  sample?: boolean
  /** 玻璃块相对缩略图的位置。 */
  className?: string
}) {
  return (
    <>
      <div className="glass-preview-backdrop absolute inset-0" />
      <div
        className={cn(
          "absolute inset-x-[16%] rounded-(--ui-radius-control)",
          className
        )}
      >
        <MaterialSurface
          scope="preview"
          material={material}
          color={color}
          textureId={textureId}
          liquidGlassSample={sample}
        />
      </div>
    </>
  )
}
