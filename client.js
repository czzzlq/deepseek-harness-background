// DeepSeek Harness Background — Client 半
//
// 本文件内容即 DSH「动态 Cordis 插件」的 `code.client`(纯 JavaScript 函数体,
// 返回一个 Cordis Plugin)。职责:在设置面板注册「主题 Pro」页面,提供背景切换、
// 透明度/模糊、强调色、明暗模式与自定义背景图片,并通过令牌覆盖 + 样式注入实现。

return {
  apply(ctx) {
    const theme = ctx.get('theme')
    const slots = ctx.get('slots')
    if (theme === undefined || slots === undefined) return

    const BACKGROUNDS = [
      { id: 'none', label: '默认', css: null, custom: false },
      { id: 'ocean', label: '海洋', css: 'linear-gradient(135deg,#0f2027,#203a43 50%,#2c5364)' },
      { id: 'sunset', label: '落日', css: 'linear-gradient(135deg,#ff9966,#ff5e62 55%,#c31432)' },
      { id: 'forest', label: '森林', css: 'linear-gradient(135deg,#134e5e,#71b280)' },
      { id: 'violet', label: '紫罗兰', css: 'linear-gradient(135deg,#4e54c8,#8f94fb)' },
      { id: 'midnight', label: '星空', css: 'linear-gradient(135deg,#0f0c29,#302b63 50%,#24243e)' },
      { id: 'aurora', label: '极光', css: 'linear-gradient(135deg,#00c9ff,#92fe9d)' },
      { id: 'custom', label: '自定义', css: null, custom: true },
    ]
    const ACCENTS = ['#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f97316', '#f59e0b', '#10b981', '#06b6d4']
    const MODES = [['light', '浅色'], ['dark', '深色'], ['system', '跟随系统']]
    const DEFAULT_CONFIG = { mode: 'system', background: 'none', opacity: 100, blur: 0, accent: '#3b82f6', customImage: null }

    const state = { ...DEFAULT_CONFIG }
    let userTouched = false

    let snap = null
    try { snap = theme.getTheme() } catch (e) {}
    const snapId = snap && (snap.id || snap.mode || snap.preference)
    if (snapId === 'light' || snapId === 'dark' || snapId === 'system') state.mode = snapId

    let tokenDispose = null
    let wallpaperDispose = null
    const listeners = []
    const notify = function () {
      for (let i = 0; i < listeners.length; i++) { try { listeners[i]() } catch (e) {} }
    }

    function applyTheme(next) {
      state.mode = next.mode
      state.background = next.background
      state.opacity = next.opacity
      state.blur = next.blur
      state.accent = next.accent
      state.customImage = next.customImage

      if (next.mode === 'light' || next.mode === 'dark' || next.mode === 'system') {
        try { theme.setTheme(next.mode) } catch (e) {}
      }

      const bg = BACKGROUNDS.find(function (b) { return b.id === next.background })
      const tokens = {
        '--dsw-alias-brand-primary': { light: next.accent, dark: next.accent },
      }

      let wallpaperCss = ''
      if (bg && bg.css) {
        wallpaperCss = 'background-image:' + bg.css + ';'
      } else if (bg && bg.custom && next.customImage) {
        wallpaperCss = 'background-image:url(' + next.customImage + ');'
      }
      if (wallpaperCss) {
        tokens['--dsw-alias-bg-base'] = { light: 'rgba(255,255,255,0.22)', dark: 'rgba(15,16,20,0.30)' }
      }

      if (tokenDispose) { try { tokenDispose() } catch (e) {} }
      tokenDispose = theme.overrideTokens('dsh-theme-pro', tokens)

      if (wallpaperDispose) { try { wallpaperDispose() } catch (e) {} }
      wallpaperDispose = null
      if (wallpaperCss) {
        const opacity = Math.max(0, Math.min(100, Number(next.opacity) || 0)) / 100
        const blur = Math.max(0, Number(next.blur) || 0)
        wallpaperDispose = styles.insert(
          'body::before{content:\'\';position:fixed;inset:0;z-index:-1;pointer-events:none;' +
          wallpaperCss + 'background-size:cover;background-position:center;background-repeat:no-repeat;' +
          'opacity:' + opacity + ';filter:blur(' + blur + 'px);}'
        )
      }
    }

    applyTheme(state)

    // 从 Host 加载持久化设置
    try {
      host.call('theme-pro:load').then(function (saved) {
        if (!saved || userTouched) return
        const next = { ...DEFAULT_CONFIG }
        if (saved.mode === 'light' || saved.mode === 'dark' || saved.mode === 'system') next.mode = saved.mode
        if (typeof saved.background === 'string') next.background = saved.background
        if (typeof saved.opacity === 'number') next.opacity = saved.opacity
        if (typeof saved.blur === 'number') next.blur = saved.blur
        if (typeof saved.accent === 'string' && saved.accent) next.accent = saved.accent
        if (typeof saved.customImage === 'string') next.customImage = saved.customImage
        applyTheme(next)
        notify()
      }).catch(function () {})
    } catch (e) {}

    function save() {
      try { host.call('theme-pro:save', { ...state }) } catch (e) {}
    }

    ctx.on('theme/change', function (s) {
      const id = s && (s.id || s.mode || s.preference)
      if (id === 'light' || id === 'dark' || id === 'system') {
        if (state.mode !== id) { state.mode = id; notify() }
      }
    })

    ctx.effect(function () {
      return function () {
        if (tokenDispose) { try { tokenDispose() } catch (e) {} }
        if (wallpaperDispose) { try { wallpaperDispose() } catch (e) {} }
      }
    })

    styles.insert(
      '.dthp{display:flex;flex-direction:column;gap:22px;padding:2px 4px 28px}' +
      '.dthp-g{display:flex;flex-direction:column;gap:10px}' +
      '.dthp-l{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.7}' +
      '.dthp-seg{display:flex;gap:6px}' +
      '.dthp-seg button{flex:1;padding:8px 6px;font-size:13px;border-radius:8px;cursor:pointer;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1)}' +
      '.dthp-seg button.on{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:#fff}' +
      '.dthp-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:8px}' +
      '.dthp-grid.acc{grid-template-columns:repeat(9,1fr)}' +
      '.dthp-sw{height:38px;border-radius:8px;cursor:pointer;border:2px solid transparent;box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1)}' +
      '.dthp-sw.on{border-color:var(--dsw-alias-brand-primary)}' +
      '.dthp-row{display:flex;align-items:center;gap:12px}' +
      '.dthp-row input[type=range]{flex:1}' +
      '.dthp-v{font-size:12px;opacity:.7;min-width:44px;text-align:right;font-variant-numeric:tabular-nums}' +
      '.dthp-color{width:34px;height:34px;padding:0;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;cursor:pointer;background:none}' +
      '.dthp-reset{align-self:flex-start;padding:8px 14px;font-size:13px;border-radius:8px;cursor:pointer;color:var(--dsw-alias-label-primary);background:transparent;border:1px solid var(--dsw-alias-border-l1)}' +
      '.dthp-reset:hover{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}' +
      '.dthp-upload{display:inline-flex;align-items:center;gap:6px;padding:8px 12px;font-size:12px;border-radius:8px;cursor:pointer;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:1px dashed var(--dsw-alias-border-l2)}' +
      '.dthp-upload:hover{border-color:var(--dsw-alias-brand-primary)}' +
      '.dthp-notice{font-size:12px;color:var(--dsw-alias-state-warn-primary)}'
    )

    const h = function (type, props) {
      const args = [type, props]
      for (let i = 2; i < arguments.length; i++) args.push(arguments[i])
      return React.createElement.apply(null, args)
    }

    function SettingsPanel() {
      const [cfg, setCfg] = React.useState(function () { return { ...state } })
      const [notice, setNotice] = React.useState('')

      React.useEffect(function () {
        const refresh = function () { setCfg({ ...state }) }
        listeners.push(refresh)
        return function () {
          const i = listeners.indexOf(refresh)
          if (i !== -1) listeners.splice(i, 1)
        }
      }, [])

      const update = function (patch) {
        userTouched = true
        applyTheme({ ...state, ...patch })
        setCfg({ ...state })
        save()
      }

      const modeButtons = MODES.map(function (m) {
        return h('button', {
          key: m[0],
          className: cfg.mode === m[0] ? 'on' : '',
          onClick: function () { update({ mode: m[0] }) },
        }, m[1])
      })

      const bgSwatches = BACKGROUNDS.map(function (b) {
        let style
        if (b.custom) style = { background: 'repeating-linear-gradient(45deg,#e9e9ec 0 8px,transparent 8px 16px)' }
        else if (b.css) style = { backgroundImage: b.css }
        else style = { background: '#e5e7eb' }
        return h('div', {
          key: b.id,
          title: b.label,
          className: 'dthp-sw' + (cfg.background === b.id ? ' on' : ''),
          style: style,
          onClick: function () { update({ background: b.id }) },
        })
      })

      const accentSwatches = ACCENTS.map(function (c) {
        return h('div', {
          key: c,
          title: c,
          className: 'dthp-sw' + (cfg.accent === c ? ' on' : ''),
          style: { background: c },
          onClick: function () { update({ accent: c }) },
        })
      })

      const onPickImage = function (e) {
        setNotice('')
        const file = e.target.files && e.target.files[0]
        if (!file) return
        if (file.size > 2 * 1024 * 1024) { setNotice('图片超过 2MB,请选择更小的图片'); return }
        if (typeof FileReader === 'undefined') { setNotice('当前环境不支持读取图片'); return }
        const reader = new FileReader()
        reader.onload = function () { update({ background: 'custom', customImage: reader.result }) }
        reader.onerror = function () { setNotice('图片读取失败') }
        reader.readAsDataURL(file)
      }

      const customActive = cfg.background === 'custom' && cfg.customImage

      return h('div', { className: 'dthp' },
        h('div', { className: 'dthp-g' },
          h('div', { className: 'dthp-l' }, '主题模式'),
          h('div', { className: 'dthp-seg' }, modeButtons)
        ),
        h('div', { className: 'dthp-g' },
          h('div', { className: 'dthp-l' }, '背景'),
          h('div', { className: 'dthp-grid' }, bgSwatches),
          h('label', { className: 'dthp-upload' },
            customActive ? '更换自定义背景图' : '上传自定义背景图',
            h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onChange: onPickImage })
          ),
          notice ? h('div', { className: 'dthp-notice' }, notice) : null,
          customActive ? h('div', { className: 'dthp-notice', style: { color: 'var(--dsw-alias-state-success-primary)' } }, '已应用自定义背景图') : null
        ),
        h('div', { className: 'dthp-g' },
          h('div', { className: 'dthp-l' }, '背景透明度'),
          h('div', { className: 'dthp-row' },
            h('input', {
              type: 'range', min: 0, max: 100, step: 1,
              value: cfg.opacity,
              onChange: function (e) { update({ opacity: Number(e.target.value) }) },
            }),
            h('span', { className: 'dthp-v' }, cfg.opacity + '%')
          )
        ),
        h('div', { className: 'dthp-g' },
          h('div', { className: 'dthp-l' }, '背景模糊'),
          h('div', { className: 'dthp-row' },
            h('input', {
              type: 'range', min: 0, max: 20, step: 1,
              value: cfg.blur,
              onChange: function (e) { update({ blur: Number(e.target.value) }) },
            }),
            h('span', { className: 'dthp-v' }, cfg.blur + 'px')
          )
        ),
        h('div', { className: 'dthp-g' },
          h('div', { className: 'dthp-l' }, '强调色'),
          h('div', { className: 'dthp-grid acc' }, accentSwatches),
          h('div', { className: 'dthp-row' },
            h('span', { className: 'dthp-v', style: { minWidth: 0 } }, '自定义'),
            h('input', {
              type: 'color',
              className: 'dthp-color',
              value: cfg.accent,
              onChange: function (e) { update({ accent: e.target.value }) },
            })
          )
        ),
        h('button', { className: 'dthp-reset', onClick: function () { update({ ...DEFAULT_CONFIG }) } }, '重置为默认')
      )
    }

    slots.inject('settings.section', function () {
      return slots.register(
        { name: 'settings.section', id: 'theme-pro', order: 30, label: '主题 Pro' },
        function () { return h(SettingsPanel) }
      )
    })
  },
}
