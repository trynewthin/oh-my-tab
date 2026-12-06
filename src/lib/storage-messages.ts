import { i18n, resources } from "@/i18n"

// 兼容存储 API 已公开的同步标签和异常文案。
type StorageMessage =
  keyof (typeof resources)["zh-CN"]["translation"]["core"]["storage"]

export const storageMessage = (key: StorageMessage) =>
  i18n.t(`core.storage.${key}`)
