# 文档中心

每类信息只维护一份唯一来源；修改文档前先在下表定位归属文件，其他位置只保留链接，不复制细节。

## 单一信息源索引

| 主题           | 唯一维护位置                                                         | 覆盖内容                                                                                 |
| -------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 产品介绍与使用 | [README.md](../README.md) / [README.en.md](../README.en.md)          | 面向终端用户的功能概述、安装、上手、数据说明与许可                                       |
| 仓库协作规范   | [AGENTS.md](../AGENTS.md)                                            | 代码约定、Git 提交与交付协作要求、专题入口                                               |
| 架构与持久化   | [开发架构](development/architecture.md)                              | 模块边界、依赖方向、数据服务、存储迁移、同步与动效约束                                   |
| 扩展组件开发   | [扩展组件库](development/widgets.md)                                 | `registry.ts` 注册与表面契约、时间状态、联网授权与图片约束                               |
| 测试与验证     | [测试指南](development/testing.md)                                   | 测试分层、命令、运行环境、产物目录与编写原则                                             |
| 版本与发布     | [Chrome Web Store 发布](publishing/chrome-web-store.md)              | 版本号规则、发布渠道、更新日志、商店与图标素材、权限与送审清单                           |
| 商店商品说明   | [description.txt](store-assets/description.txt)                      | Chrome Web Store 完整上架文案原文                                                        |
| 官网与隐私政策 | [oh-my-tab-website](https://github.com/trynewthin/oh-my-tab-website) | 独立仓库维护 `src/i18n/locales/{zh-CN,en}.ts`，发布至 https://ohmytab.vercel.app/privacy |
