/**
 * Spacing Inspector - content.js
 * 注入到每個頁面，負責繪製 margin / padding / gap 色塊與數字標籤。
 */
;(function () {
  'use strict'

  // ─── Constants ──────────────────────────────────────────────────────────────

  const OVERLAY_ID = '__spacing-inspector-overlay__'
  const LEGEND_ID = '__spacing-inspector-legend__'

  const COLORS = {
    margin: 'rgba(246, 178, 107, 0.6)',
    padding: 'rgba(147, 196, 125, 0.6)',
    gap: 'rgba(100, 149, 237, 0.6)',
  }

  const MODE_LABELS = {
    all: 'All (margin + padding + gap)',
    margin: 'Margin only',
    padding: 'Padding only',
    gap: 'Gap only',
  }

  // ─── State ───────────────────────────────────────────────────────────────────

  let isActive = false
  let mode = 'all' // 'all' | 'margin' | 'padding' | 'gap'
  let container = null
  let rafId = null

  // ─── Helpers ─────────────────────────────────────────────────────────────────

  const parsePx = (v) => Math.round(parseFloat(v)) || 0

  /**
   * 建立帶數字標籤的色塊（fixed 定位）
   */
  function createSpacingBox({ top, left, width, height, bgColor, value }) {
    if (width <= 0 || height <= 0) return null

    const div = document.createElement('div')
    Object.assign(div.style, {
      position: 'fixed',
      top: `${top}px`,
      left: `${left}px`,
      width: `${width}px`,
      height: `${height}px`,
      background: bgColor,
      pointerEvents: 'none',
      boxSizing: 'border-box',
      zIndex: '999',
    })

    // 一律顯示數字；空間小時字體更小
    const isSmall = width < 14 || height < 12
    const label = document.createElement('span')
    label.textContent = String(value)
    Object.assign(label.style, {
      position: 'absolute',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      fontSize: isSmall ? '7px' : '9px',
      fontFamily: 'monospace',
      fontWeight: 'bold',
      color: '#fff',
      background: 'rgba(0,0,0,0.72)',
      padding: isSmall ? '0px 2px' : '1px 3px',
      borderRadius: '2px',
      lineHeight: '1.2',
      whiteSpace: 'nowrap',
      pointerEvents: 'none',
    })
    div.appendChild(label)

    return div
  }

  /**
   * 繪製 margin 四邊色塊
   */
  function appendMarginOverlays(frag, rect, m) {
    const bg = COLORS.margin
    const configs = [
      // top
      { top: rect.top - m.top, left: rect.left - m.left, width: rect.width + m.left + m.right, height: m.top, value: m.top },
      // bottom
      { top: rect.bottom, left: rect.left - m.left, width: rect.width + m.left + m.right, height: m.bottom, value: m.bottom },
      // left
      { top: rect.top, left: rect.left - m.left, width: m.left, height: rect.height, value: m.left },
      // right
      { top: rect.top, left: rect.right, width: m.right, height: rect.height, value: m.right },
    ]
    for (const c of configs) {
      if (c.value <= 0) continue
      const box = createSpacingBox({ ...c, bgColor: bg })
      if (box) frag.appendChild(box)
    }
  }

  /**
   * 繪製 padding 四邊色塊
   */
  function appendPaddingOverlays(frag, rect, p) {
    const bg = COLORS.padding
    const configs = [
      // top
      { top: rect.top, left: rect.left, width: rect.width, height: p.top, value: p.top },
      // bottom
      { top: rect.bottom - p.bottom, left: rect.left, width: rect.width, height: p.bottom, value: p.bottom },
      // left（扣除上下 padding 高度，避免重疊）
      { top: rect.top + p.top, left: rect.left, width: p.left, height: rect.height - p.top - p.bottom, value: p.left },
      // right（扣除上下 padding 高度，避免重疊）
      { top: rect.top + p.top, left: rect.right - p.right, width: p.right, height: rect.height - p.top - p.bottom, value: p.right },
    ]
    for (const c of configs) {
      if (c.value <= 0) continue
      const box = createSpacingBox({ ...c, bgColor: bg })
      if (box) frag.appendChild(box)
    }
  }

  /**
   * 繪製 flex / grid gap 色塊
   * 掃描容器的直接子元素，找出相鄰元素間的實際空隙位置
   */
  function appendGapOverlays(frag, el, style) {
    const display = style.display
    if (!display.includes('flex') && !display.includes('grid')) return

    const colGap = parsePx(style.columnGap)
    const rowGap = parsePx(style.rowGap)
    if (colGap === 0 && rowGap === 0) return

    const children = Array.from(el.children).filter((child) => {
      const cs = window.getComputedStyle(child)
      return cs.display !== 'none' && cs.visibility !== 'hidden'
    })
    if (children.length < 2) return

    const bg = COLORS.gap

    for (let i = 0; i < children.length - 1; i++) {
      const a = children[i].getBoundingClientRect()
      const b = children[i + 1].getBoundingClientRect()

      // 水平間距（column gap）
      if (colGap > 0 && Math.round(b.left) > Math.round(a.right)) {
        const box = createSpacingBox({
          top: Math.min(a.top, b.top),
          left: a.right,
          width: b.left - a.right,
          height: Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top),
          bgColor: bg,
          value: colGap,
        })
        if (box) frag.appendChild(box)
      }

      // 垂直間距（row gap）
      if (rowGap > 0 && Math.round(b.top) > Math.round(a.bottom)) {
        const box = createSpacingBox({
          top: a.bottom,
          left: Math.min(a.left, b.left),
          width: Math.max(a.right, b.right) - Math.min(a.left, b.left),
          height: b.top - a.bottom,
          bgColor: bg,
          value: rowGap,
        })
        if (box) frag.appendChild(box)
      }
    }
  }

  /**
   * 建立右下角圖例
   */
  function createLegend() {
    const legend = document.createElement('div')
    legend.id = LEGEND_ID
    Object.assign(legend.style, {
      position: 'fixed',
      bottom: '8px',
      right: '8px',
      background: 'rgba(0,0,0,0.85)',
      color: '#fff',
      fontSize: '10px',
      fontFamily: 'monospace',
      padding: '8px 12px',
      borderRadius: '6px',
      zIndex: '2147483647',
      lineHeight: '2',
      pointerEvents: 'none',
      userSelect: 'none',
    })
    updateLegendContent(legend)
    return legend
  }

  function updateLegendContent(legend) {
    if (!legend) return
    const dot = (color) =>
      `<span style="display:inline-block;width:10px;height:10px;background:${color};border-radius:2px;margin-right:5px;vertical-align:middle;"></span>`
    const showMargin = mode === 'all' || mode === 'margin'
    const showPadding = mode === 'all' || mode === 'padding'
    const showGap = mode === 'all' || mode === 'gap'
    const items = [
      showMargin ? `${dot(COLORS.margin)}margin` : null,
      showPadding ? `${dot(COLORS.padding)}padding` : null,
      showGap ? `${dot(COLORS.gap)}gap` : null,
      `<span style="opacity:.45;font-size:9px;">Mode: ${MODE_LABELS[mode]}</span>`,
      `<span style="opacity:.45;font-size:9px;">Alt+Shift+G 關閉</span>`,
    ].filter(Boolean)
    legend.innerHTML = items.join('<br>')
  }

  // ─── Core render ─────────────────────────────────────────────────────────────

  function renderAll() {
    if (!container || !isActive) return

    const frag = document.createDocumentFragment()
    const vh = window.innerHeight
    const vw = window.innerWidth
    const showMargin = mode === 'all' || mode === 'margin'
    const showPadding = mode === 'all' || mode === 'padding'
    const showGap = mode === 'all' || mode === 'gap'

    const selector = `body *:not(#${OVERLAY_ID}):not(#${OVERLAY_ID} *):not(#${LEGEND_ID}):not(#${LEGEND_ID} *)`
    const elements = document.querySelectorAll(selector)

    for (const el of elements) {
      const rect = el.getBoundingClientRect()

      // viewport 外跳過
      if (rect.bottom < -50 || rect.top > vh + 50) continue
      if (rect.right < -50 || rect.left > vw + 50) continue
      if (rect.width < 2 && rect.height < 2) continue

      const style = window.getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden') continue

      if (showMargin) {
        const m = {
          top: parsePx(style.marginTop),
          right: parsePx(style.marginRight),
          bottom: parsePx(style.marginBottom),
          left: parsePx(style.marginLeft),
        }
        if (m.top || m.right || m.bottom || m.left)
          appendMarginOverlays(frag, rect, m)
      }

      if (showPadding) {
        const p = {
          top: parsePx(style.paddingTop),
          right: parsePx(style.paddingRight),
          bottom: parsePx(style.paddingBottom),
          left: parsePx(style.paddingLeft),
        }
        if (p.top || p.right || p.bottom || p.left)
          appendPaddingOverlays(frag, rect, p)
      }

      if (showGap) appendGapOverlays(frag, el, style)
    }

    container.innerHTML = ''
    container.appendChild(frag)
  }

  function scheduleRender() {
    if (rafId !== null) cancelAnimationFrame(rafId)
    rafId = requestAnimationFrame(() => {
      renderAll()
      rafId = null
    })
  }

  // ─── Activate / Deactivate ───────────────────────────────────────────────────

  function activate() {
    if (container) return

    container = document.createElement('div')
    container.id = OVERLAY_ID
    Object.assign(container.style, {
      position: 'fixed',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '2147483646',
      overflow: 'hidden',
    })
    document.body.appendChild(container)
    document.body.appendChild(createLegend())

    window.addEventListener('scroll', scheduleRender, { passive: true })
    window.addEventListener('resize', scheduleRender, { passive: true })

    scheduleRender()
  }

  function deactivate() {
    container?.remove()
    container = null
    document.getElementById(LEGEND_ID)?.remove()
    window.removeEventListener('scroll', scheduleRender)
    window.removeEventListener('resize', scheduleRender)
    if (rafId !== null) {
      cancelAnimationFrame(rafId)
      rafId = null
    }
  }

  function toggle() {
    isActive = !isActive
    isActive ? activate() : deactivate()
  }

  function setMode(m) {
    mode = m
    updateLegendContent(document.getElementById(LEGEND_ID))
    if (isActive) scheduleRender()
  }

  // ─── Keyboard shortcuts ──────────────────────────────────────────────────────

  document.addEventListener('keydown', (e) => {
    if (!e.altKey || !e.shiftKey) return
    switch (e.key) {
      case 'G': toggle(); break
      case '1': setMode('all'); break
      case '2': setMode('margin'); break
      case '3': setMode('padding'); break
      case '4': setMode('gap'); break
    }
  })

  // ─── Message listener（來自 background.js / popup.js）─────────────────────────

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    switch (message.action) {
      case 'toggle':
        toggle()
        break
      case 'setMode':
        setMode(message.mode)
        break
      // 供 popup 查詢當前狀態
      case 'getState':
        break
    }
    sendResponse({ isActive, mode })
    return true
  })
})()
