# 仓库开发规范

## 代码约定

- 使用 TypeScript + React，保持严格类型，通过 `@/` 导入模块。
- 文件名使用 kebab-case，组件名使用 PascalCase，函数名使用 camelCase；格式与代码风格由 Prettier 和 ESLint 统一管理。

## 专题文档入口

各领域规则只维护单一信息源，完整归属见[文档中心](docs/README.md)：

- 模块边界、数据服务、持久化与迁移：[开发架构](docs/development/architecture.md)
- 小组件注册、能力与联网/图片边界：[扩展组件库](docs/development/widgets.md)
- 测试分层、命令、环境与编写原则：[测试指南](docs/development/testing.md)
- 版本号规则、发布渠道、更新日志、商店素材与隐私申报：[发布指南](docs/publishing/chrome-web-store.md)

## 交付与协作

- 以 `nightly` 为开发基线，默认直接提交并推送到该分支；仅在用户明确要求时创建分支或 PR。提交方式以用户最新指令为准。
- 提交应聚焦单一主题，遵循 Conventional Commits（`feat:`、`fix:`、`refactor:`、`docs:`、`chore:`）。PR 说明行为变化、验证情况和关联 issue；涉及可见界面变化时，附上浏览器验证截图。
- 仅在浏览器扩展中可见或生效的改动，完成后运行 `npm run build` 更新本地 `dist/`；可通过 Vite 热重载查看的普通网页改动无需重建。按改动范围验证并如实说明验证情况。
- 文档遵循[文档中心](docs/README.md)的单一信息源原则：仅在现有说明不再准确时更新对应的唯一权威文档，其他位置只保留链接，不在多处重复维护；实现细节留在代码和测试中。
- 权限、网络访问或数据处理发生实际变化时，按[发布指南](docs/publishing/chrome-web-store.md)同步隐私说明与送审声明。
- 禁止提交 `.env` 文件、签名密钥、凭据、备份或生成的安装包。
