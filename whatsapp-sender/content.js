(() => {
  const SEND_SELECTORS = [
    'button span[data-icon="send"]',
    'div[aria-label="Send"]',
    'button[aria-label="Send"]',
    'span[data-icon="send"]'
  ];

  chrome.runtime.onMessage.addListener(async (msg) => {
    if (msg.action !== 'SEND') return;
    try {
      await waitForReady();
      const ok = typeMessageAndSend(msg.message) || clickSend() || pressEnter();
      await markResult(msg.number, ok);
      chrome.runtime.sendMessage({ action: 'START' });
    } catch (e) {
      await markResult(msg.number, false);
      chrome.runtime.sendMessage({ action: 'START' });
    }
  });

  function waitForReady() {
    return new Promise((resolve, reject) => {
      let tries = 0;
      const timer = setInterval(() => {
        const input = document.querySelector('div[contenteditable="true"]');
        const btn = findSendBtn();
        const chatLoaded = !!document.querySelector('#app');
        if (chatLoaded && input && btn) {
          clearInterval(timer);
          resolve();
        }
        if (++tries > 60) {
          clearInterval(timer);
          reject(new Error('Chat not ready'));
        }
      }, 500);
    });
  }

  function findSendBtn() {
    for (const sel of SEND_SELECTORS) {
      const el = document.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  function typeMessageAndSend(message) {
    const input = document.querySelector('div[contenteditable="true"]');
    if (!input) return false;
    input.textContent = message;
    input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    const sendBtn = findSendBtn();
    if (sendBtn) {
      (sendBtn.closest('button') || sendBtn).click();
      return true;
    }
    return false;
  }

  function clickSend() {
    const btn = findSendBtn();
    if (!btn) return false;
    const clickable = btn.closest('button') || btn;
    try {
      clickable.click();
      return true;
    } catch {
      return false;
    }
  }

  function pressEnter() {
    const input = document.querySelector('div[contenteditable="true"]');
    if (!input) return false;
    input.focus();
    ['keydown', 'keypress', 'keyup'].forEach(type => {
      input.dispatchEvent(new KeyboardEvent(type, {
        bubbles: true,
        cancelable: true,
        key: 'Enter',
        code: 'Enter'
      }));
    });
    return true;
  }

  async function markResult(number, ok) {
    const data = await chrome.storage.local.get({ sent: [], failed: [] });
    if (ok) data.sent.push(number);
    else data.failed.push(number);
    await chrome.storage.local.set(data);
  }
})();