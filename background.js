/**
 * background.js（Service Worker）
 * 負責接收 manifest commands 快捷鍵，轉發給 content.js。
 */

const COMMAND_TO_ACTION = {
  'toggle-inspector': { action: 'toggle' },
  'mode-all': { action: 'setMode', mode: 'all' },
  'mode-margin': { action: 'setMode', mode: 'margin' },
  'mode-padding': { action: 'setMode', mode: 'padding' },
  'mode-gap': { action: 'setMode', mode: 'gap' },
}

chrome.commands.onCommand.addListener((command) => {
  const message = COMMAND_TO_ACTION[command]
  if (!message) return

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tabId = tabs[0]?.id
    if (tabId == null) return
    chrome.tabs.sendMessage(tabId, message).catch(() => {
      // content script 尚未注入（例如 chrome:// 頁面）時靜默忽略
    })
  })
})
