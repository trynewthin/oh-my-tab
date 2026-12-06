/**
 * 共享控件表面契约：边框跟随作用域的字段边框令牌，底色为 muted。
 * 设置窗、材质预览工具栏与网格编辑器都使用这一份定义；
 * 控件材质纹理由 SurfaceScope 的 --surface-control-image 统一注入，这里不再处理。
 */
export const settingsControlSurface =
  "border border-ui-border-field bg-muted bg-clip-padding dark:bg-muted"

/** 可交互控件：在共享表面上补充悬停、展开与聚焦状态。 */
export const settingsControlClassName = `${settingsControlSurface} transition-colors hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground focus:not-aria-invalid:border-ring focus-visible:ring-0`
