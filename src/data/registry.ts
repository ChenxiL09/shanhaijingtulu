/** 内容表的 id 同时用作存档键，重复时尽早失败，避免覆盖旧数据。 */
export function byId<T extends { id: string }>(list: T[]): Record<string, T> {
  const result: Record<string, T> = {}
  for (const entry of list) {
    if (Object.hasOwn(result, entry.id)) throw new Error('重复的配置项 ' + entry.id)
    result[entry.id] = entry
  }
  return result
}
