// DeepSeek Harness Background — Host 半
//
// 本文件内容即 DSH「动态 Cordis 插件」的 `code.host`(纯 JavaScript 函数体,
// 返回一个 Cordis Plugin)。职责:通过 `fs` 服务持久化主题设置,并向 Client
// 暴露两个包私有 RPC:theme-pro:load / theme-pro:save。

return {
  apply(ctx) {
    const fs = ctx.get('fs')

    // 持久化位置(按顺序取第一个可写者)。请把第一条绝对路径替换为你自己的
    // DSH_HOME 目录:Windows 通常为 `C:/Users/<你>/.dsh`,macOS/Linux 通常为 `~/.dsh`。
    const paths = [
      'C:/Users/33144/.dsh/theme-pro.json',
      '.dsh-theme-pro.json',
    ]

    async function readConfig() {
      if (fs === undefined) return null
      for (let i = 0; i < paths.length; i++) {
        try {
          const target = await fs.resolve(paths[i])
          const text = await fs.readText(target)
          if (text) {
            const parsed = JSON.parse(text)
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
          }
        } catch (e) { /* 文件不存在或不可读,尝试下一个位置 */ }
      }
      return null
    }

    async function writeConfig(config) {
      if (fs === undefined) return { ok: false, reason: 'no-fs' }
      let content
      try { content = JSON.stringify(config) } catch (e) { return { ok: false, reason: 'bad-json' } }
      let last = 'unknown'
      for (let i = 0; i < paths.length; i++) {
        try {
          const target = await fs.resolve(paths[i])
          await fs.writeText(target, content)
          return { ok: true, path: fs.processPath(target) }
        } catch (e) { last = String(e && e.message ? e.message : e) }
      }
      return { ok: false, reason: last }
    }

    harness.handle('theme-pro:load', async function () { return readConfig() })
    harness.handle('theme-pro:save', async function (args) { return writeConfig(args) })
  },
}
