/**
 * popup.js
 * 與 content.js 溝通，管理 popup UI 狀態。
 */

const btnToggle = document.getElementById('btn-toggle')
const modeButtons = document.querySelectorAll('[data-mode]')

// ─── 向 active tab 的 content.js 發送訊息 ────────────────────────────────────

async function sendToContent(message) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) return null
  try {
    return await chrome.tabs.sendMessage(tab.id, message)
  }
  catch {
    // content script 未注入（chrome:// 頁面等）
    return null
  }
}

// ─── 更新 UI 狀態 ─────────────────────────────────────────────────────────────

function applyState({ isActive, mode }) {
  // Toggle button
  btnToggle.textContent = isActive ? 'ON — Click to disable' : 'OFF — Click to enable'
  btnToggle.classList.toggle('active', isActive)

  // Mode buttons
  modeButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode)
  })
}

// ─── 事件綁定 ─────────────────────────────────────────────────────────────────

btnToggle.addEventListener('click', async () => {
  const state = await sendToContent({ action: 'toggle' })
  if (state) applyState(state)
})

modeButtons.forEach((btn) => {
  btn.addEventListener('click', async () => {
    const state = await sendToContent({ action: 'setMode', mode: btn.dataset.mode })
    if (state) applyState(state)
  })
})

// ─── 初始化：讀取 content.js 當前狀態 ─────────────────────────────────────────

;(async () => {
  const state = await sendToContent({ action: 'getState' })
  if (state) applyState(state)
})()
