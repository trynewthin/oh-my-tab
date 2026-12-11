import { useThemeStore } from "@/stores/theme-store"
import { resolveSurfaceScope } from "@/lib/appearance/surface-scope"

export function startThemeSync() {
  const media = window.matchMedia("(prefers-color-scheme: dark)")
  const root = document.documentElement
  const apply = () => {
    const { theme, uiRadius, uiBorder, uiShadow } = useThemeStore.getState()
    const dark = theme === "dark" || (theme === "system" && media.matches)
    root.classList.toggle("dark", dark)
    root.style.colorScheme = dark ? "dark" : "light"
    // 文档根是 root 作用域，全局外观档位由同一个解析器落地。
    const { attributes } = resolveSurfaceScope({
      surface: "root",
      radius: uiRadius,
      border: uiBorder,
      shadow: uiShadow,
    })
    for (const [name, value] of Object.entries(attributes))
      if (value !== undefined) root.setAttribute(name, value)
  }
  apply()
  const unsubscribe = useThemeStore.subscribe(apply)
  media.addEventListener("change", apply)
  return () => {
    unsubscribe()
    media.removeEventListener("change", apply)
  }
}
