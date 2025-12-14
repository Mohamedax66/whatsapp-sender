function updateProgress(sent, total) {
  const bar = document.getElementById('progress-bar');
  const percent = total ? Math.round((sent / total) * 100) : 0;
  bar.style.width = percent + '%';
  document.getElementById('status').textContent = `تم إرسال ${sent} من ${total}`;
}

// عند الضغط على زر البدء
document.getElementById('start').addEventListener('click', async () => {
  const numbers = document.getElementById('numbers').value
    .split('\n').map(n => n.trim()).filter(Boolean);
  const message = document.getElementById('message').value.trim();
  const delaySec = Math.max(3, parseInt(document.getElementById('delay').value || '8', 10));

  if (!numbers.length || !message) {
    alert('ادخل الأرقام والرسالة');
    return;
  }

  // نخزن الرسالة الأخيرة عشان تظهر تلقائيًا في المرات القادمة
  await chrome.storage.local.set({ lastMessage: message });

  await chrome.storage.local.set({
    queue: numbers,
    message,
    sent: [],
    failed: [],
    delayMs: delaySec * 1000
  });

  updateProgress(0, numbers.length);
  document.getElementById('status').textContent = 'تم البدء، افتح تبويب WhatsApp Web.';
  chrome.runtime.sendMessage({ action: 'START' });
});

// عند فتح الـ popup نقرأ الرسالة المخزنة ونحطها في مربع الرسالة
window.addEventListener('DOMContentLoaded', async () => {
  const data = await chrome.storage.local.get({ lastMessage: '' });
  if (data.lastMessage) {
    document.getElementById('message').value = data.lastMessage;
  }
});

// تحديث شريط التقدم عند تغير البيانات
chrome.storage.onChanged.addListener((_changes, area) => {
  if (area !== 'local') return;
  chrome.storage.local.get(['sent', 'failed', 'queue'], data => {
    const total = (data.sent?.length || 0) + (data.failed?.length || 0) + (data.queue?.length || 0);
    const sent = data.sent?.length || 0;
    updateProgress(sent, total);
  });
});