(() => {
  let running = false;

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === 'START' && !running) {
      running = true;
      step();
    } else if (msg.action === 'STOP') {
      running = false;
    }
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'bulk-next' && running) step();
  });

  async function step() {
    const data = await chrome.storage.local.get({
      queue: [],
      message: '',
      sent: [],
      failed: [],
      delayMs: 8000
    });

    if (!data.queue.length) {
      running = false;
      generateCSV(data.sent, data.failed);
      notify('WhatsApp Bulk Sender', 'اكتمل الإرسال وتم إنشاء تقرير CSV.');
      return;
    }

    const number = data.queue.shift();
    await chrome.storage.local.set(data);

    const targetUrl = `https://web.whatsapp.com/send?phone=${encodeURIComponent(number)}&text=${encodeURIComponent(data.message)}`;

    let tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*', currentWindow: true });
    let tab = tabs[0];
    if (!tab) tab = await chrome.tabs.create({ url: 'https://web.whatsapp.com/' });

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (url) => { window.location.href = url; },
      args: [targetUrl]
    });

    const delay = Math.max(3000, data.delayMs);
    chrome.alarms.create('bulk-ready', { when: Date.now() + delay });

    const handler = async (alarm) => {
      if (alarm.name !== 'bulk-ready') return;
      chrome.alarms.onAlarm.removeListener(handler);
      try {
        await chrome.tabs.sendMessage(tab.id, { action: 'SEND', number, message: data.message });
      } catch {
        chrome.alarms.create('bulk-ready-retry', { when: Date.now() + 4000 });
        const retryHandler = async (a) => {
          if (a.name !== 'bulk-ready-retry') return;
          chrome.alarms.onAlarm.removeListener(retryHandler);
          try { await chrome.tabs.sendMessage(tab.id, { action: 'SEND', number, message: data.message }); } catch {}
        };
        chrome.alarms.onAlarm.addListener(retryHandler);
      }
      chrome.alarms.create('bulk-next', { when: Date.now() + delay });
    };
    chrome.alarms.onAlarm.addListener(handler);
  }

  function generateCSV(sent, failed) {
    let csv = 'number,status\n';
    (sent || []).forEach(n => { csv += `${n},sent\n`; });
    (failed || []).forEach(n => { csv += `${n},failed\n`; });
    const url = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    chrome.downloads.download({ url, filename: 'whatsapp_report.csv' });
  }

  function notify(title, message) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icon.png',
      title,
      message
    });
  }
})();