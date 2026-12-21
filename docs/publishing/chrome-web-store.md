# Chrome Web Store 发布

[返回文档中心](../README.md)

审核状态以 Chrome Web Store 开发者后台为准，版本更新内容以对应 GitHub Release 为准。

## 版本号规则

扩展版本采用三段式 `X.Y.Z`（以 `1.6.0` 为例）：

| 位次       | 含义     | 更新条件与授权                                                                                                                                    |
| ---------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 第一位 `X` | 项目版本 | 按年度更新，或经维护者明确授权后更新。                                                                                                            |
| 第二位 `Y` | 特别更新 | 发生重大变更时，经维护者明确授权后更新。                                                                                                          |
| 第三位 `Z` | 常规更新 | 常规项目更新、需求调整与问题修复，无需维护者授权即可推进；不存在十进制进位限制（如 `1.6.9999` 亦可），仅受 Chrome 清单单段整数上限 `65535` 约束。 |

## 发布渠道

常规推送默认不发版：推送到 `nightly`、`stable` 或发起 PR 时，工作流仅执行检查、构建、E2E 并上传安装包产物（仅修改 `**/*.md`、`docs/**`、`.agents/**` 会被 `paths-ignore` 跳过）；标签推送不受 `paths-ignore` 限制。

| 渠道    | 触发发版方式                                                                                    | 版本与分发                                                                                                                             |
| ------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Nightly | 在 `nightly` 分支手动运行 Build extension 并勾选 `publish`，或推送 `vX.Y.Z-nightly.<标识>` 标签 | 生成 `vX.Y.Z-nightly.YYYYMMDD.构建序号`（手动）或对应标签的 GitHub 预发布，包含 ZIP 和 CRX；不提交 Chrome 商店，不替代 Latest 正式版。 |
| Stable  | 将版本提交合入 `stable`，再推送对应的 `vX.Y.Z` 标签                                             | 生成无后缀的正式 Release 和安装包，并按现有凭据及 `chrome-web-store` 环境规则提交 Chrome 商店。                                        |

发版标签的版本号必须与 `package.json`、`public/manifest.json` 一致；其他后缀标签不会触发商店发布。Nightly 的展示版本写入构建产物的 `version_name`，清单的数字 `version` 保持 Chrome 支持的格式。

## 更新日志

每个新发行版都需要中英文更新日志。正式版维护 `src/content/current-release.yaml`，Nightly 维护 `src/content/nightly-release.yaml`。推送会触发发布时，随代码一起更新对应文件，写清本次实际交付的新增功能、修复或其他可感知的变化。两个文件的基础版本号跟随扩展版本，Nightly 的完整版本号由构建注入。

应用「关于 → 更新日志」和 GitHub Release 使用同一份渠道日志。发布流程会校验版本和双语条目，并检查每种语言是否相较该渠道上次发布新增了条目。已发布标签的重跑可以复用原日志。

## 材料位置

- `docs/store-assets/description.txt`：完整商品说明原文。
- `docs/store-assets/`：商店功能截图与宣传图（规格与生成步骤见下文）。
- `docs/brand/oh-my-tab-icon.svg`：可编辑图标源文件（生成与用途见下文）。
- [oh-my-tab-website](https://github.com/trynewthin/oh-my-tab-website) 仓库的 `src/i18n/locales/{zh-CN,en}.ts`：隐私政策正文，发布到 https://ohmytab.vercel.app/privacy。
- `public/manifest.json`：清单与权限的唯一来源。
- `packages/`：待上传的 Chrome Store ZIP（已忽略）；`scripts/release/verify-packages.py` 校验包根目录含 `manifest.json` 且无 `.pem` / `.key` 残留。
- `materials/`：按平台分类的本地准备区（已忽略）；确认随仓库维护的成品再复制到 `docs/store-assets/`。

## 图标素材

运行 `npm run icons` 从可编辑源文件生成 SVG、1024px PNG 和扩展尺寸 PNG。深色版本提高蓝色主体与折面的亮度，用于深色底图。

| 用途                                   | 浅色底图                                                                            | 深色底图                                                                          |
| -------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 圆角底板，用于独立图标和海报           | [SVG](../brand/oh-my-tab-icon-light.svg) · [PNG](../brand/oh-my-tab-icon-light.png) | [SVG](../brand/oh-my-tab-icon-dark.svg) · [PNG](../brand/oh-my-tab-icon-dark.png) |
| 无背景标识，用于标签、叠图和自定义底色 | [SVG](../brand/oh-my-tab-mark-light.svg) · [PNG](../brand/oh-my-tab-mark-light.png) | [SVG](../brand/oh-my-tab-mark-dark.svg) · [PNG](../brand/oh-my-tab-mark-dark.png) |

标签预览使用 `public/icons/mark-*.png` 透明图标；网页 favicon 使用透明 SVG，按系统深浅色切换配色，并提供 PNG 回退。扩展清单继续使用 `icon-*.png` 底板图标。

## 单一用途

提供可自定义的新标签页，帮助用户整理和访问常用网站，并从新标签页发起搜索。书签、布局、顶栏入口与操作配置、偏好（含标签材质与效果蔓延范围）和图片保存在本地；用户可以导出备份，或主动通过自选 HTTPS WebDAV 服务手动传输。若之前使用过旧版独立便签，其内容和启用状态仍只保存在当前浏览器，不参与备份或 WebDAV，清除全部数据时一并删除。

## 权限说明

- `activeTab`：用户点击工具栏快捷收藏时读取当前标签页标题和网址，用于填写收藏表单。
- `search`：用户提交搜索时通过 Chrome Search API 使用浏览器默认搜索服务。
- `storage` / `unlimitedStorage`：在本地保存书签、布局、顶栏配置、个性化、原图、缓存和设备连接设置；原图不受默认配额限制。
- `bookmarks`（可选）：用户主动授权导入后读取书签标题、网址和目录结构，不修改浏览器原有书签。
- HTTPS 主机（可选）：访问用户选择的 WebDAV、搜索联想、图标服务及手动触发的天气和 RSS；运行时只申请当前功能所需的具体主机。

隐私后台须如实申报本地存储的网站标题、网址和便签文字、搜索输入向所选服务的传输、域名向图标服务的传输、手动天气坐标与完整订阅源 URL 的传输，以及用户指定 WebDAV 服务接收的凭据和完整备份；不得声明“不处理用户数据”。产品不出售数据，不将数据用于单一用途之外的目的，也不执行远程代码。

## 生成商店图片

1. 启动开发页面：`npm run dev -- --host 127.0.0.1`。
2. 在另一个终端运行 `npm run store-assets`。
3. 脚本校验五张功能图为 1280×800 RGB PNG，宣传图为 440×280 和 1400×560。
4. 人工确认截图来自当前界面和公开示例数据，没有测试标记或个人信息。

## 送审前检查

1. 运行 `npm run check`、`npm run build`、`npm test` 和 `npm run test:extension`。
2. 运行 `scripts/release/verify-packages.py` 确认打包结构与密钥检查通过。
3. 确认 https://ohmytab.vercel.app/privacy 已发布当前政策，后台数据声明与之一致。
4. 上传 `docs/store-assets/` 中的商品说明、功能截图和宣传图。
5. 逐条对照 `public/manifest.json` 填写权限理由，不沿用旧版本的权限列表。
6. 按「更新日志」写好本次正式版中英文条目，确认基础版本与清单一致。
7. 在后台完成账号验证、两步验证和隐私声明后提交审核。
