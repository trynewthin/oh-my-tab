# 开发架构

[返回文档中心](../README.md)

## 架构总览

![Oh My Tab 模块架构与关键运行路径](assets/architecture.svg)

## 模块边界

- `src/main.tsx` / `src/popup.tsx`：新标签页与工具栏入口；`src/pages/` 组合页面。
- `src/components/`：界面与交互。通用控件在 `ui/`，应用窗口在 `app-window/`，网格与拖拽在 `grid/`，视觉效果在 `effects/`。
- `src/hooks/`：跨功能的 React hooks 基础层。hooks 不依赖组件或页面，`lib/`、`stores/` 和 `application/` 不依赖 hooks。
- `src/stores/`：运行时状态与单分区投影，各 store 独立，运行时禁止直接或传递依赖 `@/i18n`。启动、权限、通知、备份、同步和跨 store 编排归 `src/application/`。
- `src/lib/`：按领域组织的模型、计算和浏览器适配器（`data/`、`migrations/`、`grid/`、`widgets/`、`garden/`、`home/`、`appearance/`、`material/`、`search/`、`bookmarks/`、`apps/`、`sync/`），不依赖 store 或界面，并保持无 React 运行时（禁止运行时导入 `react`、`react-dom`、`react-i18next`）。

`components/`、`hooks/` 和 `pages/` 经 `application/` 访问 `lib/storage`、`lib/backup-codec`、`lib/apps/storage`、`lib/apps/dexie-app-repository`、`lib/data/*` 和 `lib/migrations/*`。`npm run verify:architecture`（`scripts/verification/verify-architecture.mjs`）校验上述目录方向、UI 存储隔离、`src/lib/` 无 React 运行时、领域核心框架隔离、同步引擎与后端隔离、零引用孤立模块及静态循环。

`src/components/grid/` 根目录与 `drag/` 编排网格交互，书签、文件夹、按钮槽、搜索、点阵画布、花园、待办、日历与信息小组件等对等单元按类型放在 `tiles/` 下，共用表面与集合控件放在 `shared/`；拖拽只由网格层接入。`<SurfaceScope>`（`src/components/ui/surface-scope.tsx`、`src/lib/appearance/surface-scope.ts`）统一管理表面外观及 Portal 继承规则，预览以 `isolated` 隔离外层材质。

设置表单复用 `settings/shared/` 的设置行、控件表面样式与数值滑块；需要数值输入时由同一个滑块组件提供，不在页面内另建组合控件。分类底部重置保留独立的确认交互。

## 网格

组件元数据、尺寸与类型级 `surface` 表面契约（外框边框、背景模式与预览边界）以 `src/lib/grid/registry.ts` 为准，新增组件见[组件开发](widgets.md)。

`grid-layout.ts` 计算布局，`grouping.ts` 处理成组，`tab-transfer.ts` 处理主页与文件夹间移动；拖拽层只编排这些操作。删除撤销只恢复本次删除的内容，不覆盖之后的修改。

## 数据服务与运行时状态

业务数据以数据库为权威来源，Zustand 保存页面投影、编辑草稿和交互状态。写入边界按 store 职责区分：简单配置与纯 UI store（如 `home-settings-store`、`theme-store` 等）直接暴露写入 action；涉及跨组件结构与并发命令的 `tab-grid-store` 与 `garden-store` 作为只读投影，统一经 `src/application/grid/` 提交写入命令，直接 `setState` 不会持久化业务数据。写入失败回滚投影并反馈错误，后台刷新不能覆盖尚未提交的编辑。

应用通过 `src/application/workspace.ts` 访问 `WorkspaceService`，替换实现经 `src/lib/data/service-client.ts` 在初始化前配置。`src/lib/data/` 将 Zod 契约、信封（`envelope.ts`）、编码（`codec.ts`）、幂等（`idempotency.ts`）和资源回收规则（`asset-gc.ts`）与 Dexie、界面及文案解耦，写入协调与旧库切换分别归 `write-coordinator.ts` 和 `legacy-cutover.ts`。

主页设置的字段定义、归一化和默认值统一通过 `@/lib/home` 提供，配置校验和 store 切片共用这套模型。

命令使用预期 revision 防止静默覆盖，使用 requestId 支持有期限的幂等重试。配置、资源引用、文档版本与回执在同一事务提交；图片解码、哈希、压缩和网络操作在事务外完成。通知只触发重新读取，页面重新激活时也会刷新权威数据。

## 存储、迁移与同步

扩展和网页的本地实现统一使用 Dexie / IndexedDB。`src/lib/storage.ts` 提供设备偏好、缓存和旧数据迁移所需的本地键值访问及存储维护操作。工作区文档由 `WorkspaceService` 管理。完成迁移和投影加载后才渲染主界面。

- 版本由 `src/lib/data/version.ts` 定义。配置迁移由 `src/lib/migrations/pipeline.ts` 按 `vN -> vN+1` 执行 `src/lib/migrations/steps/` 中声明的连续步骤，历史样本见 `tests/fixtures/migrations/`。存储数据先转换、校验、保存，再加载 store。
- 首次切换从扩展的 Chrome Storage 或网页旧 IndexedDB 复制数据，在新库完成事务后记录检查点，保留旧源和救援数据；旧扩展再次修改业务数据时阻止静默混写。当前存储优先于更早的 localStorage，包括删除标记；提交成功后才清理 localStorage 副本。
- 逐项检查存储版本。`src/lib/data/envelope.ts` 提供统一的信封校验和版本写保护，覆盖 `omt.locale` 等所有版本化键。领先于当前版本的迁移标记必须保留，已发布的数据版本不得复用。
- 导入保留原文件。`src/lib/backup-codec.ts` 检查备份结构与完整性，本地备份与远端同步共用快照、恢复预览和条件提交。未来版本的 ZIP 容器、配置和远端索引返回 `UNSUPPORTED_VERSION`，保护数据免遭覆盖或清理。资源清理限于 `asset:` 命名空间，并保护当前背景与救援副本的引用。
- 远端同步采用多后端架构：`src/lib/sync/` 定义传输无关契约，`src/application/sync/` 承载通用同步引擎并通过 `provider.ts` 装配具体后端，WebDAV 适配器隔离在 `src/application/sync/backends/webdav/`（引擎核心模块不直接依赖具体后端）。WebDAV 快照先上传，再以强 ETag 条件提交索引，成功后才清理旧文件；去重与留存清理前验证同哈希组中拟保留的快照，避免损坏副本挤掉健康快照。

持久化格式变化需一起处理校验、迁移、导入导出和回归测试；移除历史转换前先确定最低支持版本。

## 动效

`src/lib/visibility-motion.ts` 提供共享的页面可见性与减少动态效果订阅。共享的显示时钟与过渡 hooks 归 `src/hooks/`。视觉效果组件负责离屏暂停、测量与卸载时释放图形资源。`effects/` 中的 `burning-texture.ts` 和 `particle-texture.ts` 提供数值纹理采样。

标签样式与纹理几何独立：纹理使用固定尺寸的正方形像素，顶部从完整一行开始，向下铺满容器；末行超出底边的部分裁切，不额外留白，也不拉伸像素。文件夹跨行连续性通过纹理行序号表达，不能用局部高度反算像素步长或裁切首行；边框限定纹理区域，圆角负责轮廓裁切。DOM 与 Canvas 渲染器遵循同一几何规则。

标签背景保留原有不透明的主题卡片底色（`--card`），在其上绘制背景纹理，最后绘制遮罩。新配置和重置后的遮罩默认透明且不模糊；遮罩透明不代表标签底色透明，已保存的遮罩选择保留。遮罩的不透明度与模糊只作用于遮罩，不改变背景自身透明度或像素几何；不透明遮罩覆盖背景是正常合成结果。设置页将背景与遮罩放在同一表单中，现有持久化字段保持兼容。
