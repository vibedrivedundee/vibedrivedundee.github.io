/* VIBE Drive — chat widget
 * Adds a floating chat button to any page that includes this file.
 * Sends each message to the Make webhook and shows the "answer" field it returns.
 */
(function () {
  'use strict';

  // ---- Settings -------------------------------------------------------
  var ENDPOINT = window.VIBE_CHAT_ENDPOINT ||
    'https://hook.eu1.make.com/kqh8cad8oththpihnxy9s5th3pgsjxlkb';
  var CONTACT_EMAIL = 'vibedrive.motorschool@gmail.com';
  var CONTACT_URL = 'contact.html';
  var TIMEOUT_MS = 40000;
  var MAX_LEN = 500;
  var GREETING = "Hi! I'm the VIBE Drive virtual assistant. " +
    'Ask me about lessons, prices, areas we cover or how to book.';

  // ---- Session ID (one per browser tab) ---------------------------------
  function makeId() {
    var chars = 'abcdefghijklmnopqrstuvwxyz0123456789', out = '', i;
    var arr = new Uint8Array(8);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (i = 0; i < 8; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    for (i = 0; i < 8; i++) out += chars[arr[i] % chars.length];
    return out;
  }
  var sessionId;
  try {
    sessionId = sessionStorage.getItem('vd_chat_session');
    if (!sessionId) {
      sessionId = makeId();
      sessionStorage.setItem('vd_chat_session', sessionId);
    }
  } catch (e) {
    sessionId = makeId();
  }

  // ---- Styles ---------------------------------------------------------
  var css = '' +
    '.vdc-btn{position:fixed;right:20px;bottom:20px;z-index:99998;width:58px;height:58px;border-radius:50%;' +
    'border:0;background:#0C2340;color:#fff;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25);' +
    'display:flex;align-items:center;justify-content:center;transition:transform .15s}' +
    '.vdc-btn:hover{transform:scale(1.06)}' +
    '.vdc-btn:focus-visible,.vdc-send:focus-visible,.vdc-close:focus-visible,.vdc-input:focus-visible{outline:3px solid #D9A441;outline-offset:2px}' +
    '.vdc-btn .vdc-dot{position:absolute;top:12px;right:12px;width:11px;height:11px;border-radius:50%;background:#D9A441;border:2px solid #0C2340}' +
    '.vdc-panel{position:fixed;right:20px;bottom:92px;z-index:99999;width:370px;max-width:calc(100vw - 32px);' +
    'height:540px;max-height:calc(100vh - 120px);background:#fff;border:1px solid #E4E1D8;border-radius:14px;' +
    'box-shadow:0 10px 36px rgba(0,0,0,.28);display:none;flex-direction:column;overflow:hidden;' +
    'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#1C1C1C}' +
    '.vdc-panel.vdc-open{display:flex}' +
    '.vdc-head{background:#0C2340;color:#fff;padding:14px 16px;display:flex;align-items:center;justify-content:space-between}' +
    '.vdc-title{font-weight:700;font-size:.98rem}.vdc-title span{color:#D9A441}' +
    '.vdc-sub{font-size:.75rem;opacity:.8;font-weight:400;margin-top:2px}' +
    '.vdc-close{background:none;border:0;color:#fff;font-size:1.5rem;line-height:1;cursor:pointer;padding:2px 8px;border-radius:6px}' +
    '.vdc-msgs{flex:1;overflow-y:auto;padding:14px;background:#FAFAF8;display:flex;flex-direction:column;gap:10px}' +
    '.vdc-msg{max-width:86%;padding:10px 13px;border-radius:14px;font-size:.92rem;line-height:1.45;word-wrap:break-word;overflow-wrap:anywhere}' +
    '.vdc-bot{align-self:flex-start;background:#fff;border:1px solid #E4E1D8;border-bottom-left-radius:4px}' +
    '.vdc-user{align-self:flex-end;background:#0C2340;color:#fff;border-bottom-right-radius:4px}' +
    '.vdc-msg a{color:#0C2340;font-weight:600;text-decoration:underline}.vdc-user a{color:#fff}' +
    '.vdc-typing{display:flex;gap:4px;padding:12px 14px}' +
    '.vdc-typing i{width:7px;height:7px;border-radius:50%;background:#9a9a9a;animation:vdc-b 1.2s infinite ease-in-out}' +
    '.vdc-typing i:nth-child(2){animation-delay:.15s}.vdc-typing i:nth-child(3){animation-delay:.3s}' +
    '@keyframes vdc-b{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-5px);opacity:1}}' +
    '.vdc-note{font-size:.72rem;color:#6b6b6b;padding:8px 14px;border-top:1px solid #E4E1D8;background:#fff}' +
    '.vdc-form{display:flex;gap:8px;padding:10px 12px 12px;background:#fff;border-top:1px solid #E4E1D8}' +
    '.vdc-input{flex:1;border:1px solid #cfcbbf;border-radius:10px;padding:10px 12px;font:inherit;font-size:.92rem;min-width:0}' +
    '.vdc-send{background:#0C2340;color:#fff;border:0;border-radius:10px;padding:0 16px;font-weight:600;cursor:pointer}' +
    '.vdc-send:disabled{opacity:.5;cursor:default}' +
    '@media (max-width:480px){.vdc-panel{right:8px;left:8px;bottom:84px;width:auto;max-width:none;height:calc(100vh - 110px)}.vdc-btn{right:14px;bottom:14px}}' +
    '@media (prefers-reduced-motion:reduce){.vdc-typing i{animation:none}.vdc-btn{transition:none}}';

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // ---- Markup ---------------------------------------------------------
  function el(tag, cls, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  var btn = el('button', 'vdc-btn', { type: 'button', 'aria-label': 'Open chat', 'aria-expanded': 'false' });
  btn.innerHTML =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' +
    '<span class="vdc-dot"></span>';

  var panel = el('div', 'vdc-panel', { role: 'dialog', 'aria-label': 'VIBE Drive chat' });
  var head = el('div', 'vdc-head');
  var titleBox = el('div');
  var title = el('div', 'vdc-title');
  title.innerHTML = 'VIBE <span>Drive</span> assistant';
  var sub = el('div', 'vdc-sub');
  sub.textContent = 'Automated answers, 24/7';
  titleBox.appendChild(title);
  titleBox.appendChild(sub);
  var closeBtn = el('button', 'vdc-close', { type: 'button', 'aria-label': 'Close chat' });
  closeBtn.textContent = '\u00d7';
  head.appendChild(titleBox);
  head.appendChild(closeBtn);

  var msgs = el('div', 'vdc-msgs', { 'aria-live': 'polite' });
  var note = el('div', 'vdc-note');
  note.textContent = 'Chats are recorded to help us improve our service. ' +
    "Please don't share personal or payment details here.";
  var form = el('form', 'vdc-form', { autocomplete: 'off' });
  var input = el('input', 'vdc-input', {
    type: 'text', maxlength: String(MAX_LEN), placeholder: 'Type your question\u2026', 'aria-label': 'Your message'
  });
  var send = el('button', 'vdc-send', { type: 'submit' });
  send.textContent = 'Send';
  form.appendChild(input);
  form.appendChild(send);

  panel.appendChild(head);
  panel.appendChild(msgs);
  panel.appendChild(note);
  panel.appendChild(form);

  // ---- Text helpers (escape first, then link, so nothing can inject HTML) ----
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function formatBot(text) {
    var safe = escapeHtml(text);
    // web links
    safe = safe.replace(/https?:\/\/[^\s<]+/g, function (u) {
      var trail = '';
      var m = u.match(/[.,;:!?)]+$/);
      if (m) { trail = m[0]; u = u.slice(0, -trail.length); }
      return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>' + trail;
    });
    // email addresses (skip any that already sit inside a link we just built)
    safe = safe.replace(/(^|[\s(>])([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, function (all, pre, addr) {
      return pre + '<a href="mailto:' + addr + '">' + addr + '</a>';
    });
    return safe.replace(/\n/g, '<br>');
  }

  function addMsg(text, who) {
    var m = el('div', 'vdc-msg ' + (who === 'user' ? 'vdc-user' : 'vdc-bot'));
    if (who === 'user') m.textContent = text; else m.innerHTML = formatBot(text);
    msgs.appendChild(m);
    msgs.scrollTop = msgs.scrollHeight;
    return m;
  }
  function showTyping() {
    var t = el('div', 'vdc-msg vdc-bot vdc-typing', { 'aria-label': 'Assistant is typing' });
    t.innerHTML = '<i></i><i></i><i></i>';
    msgs.appendChild(t);
    msgs.scrollTop = msgs.scrollHeight;
    return t;
  }

  // ---- Behaviour --------------------------------------------------------
  var busy = false, greeted = false;

  function openPanel() {
    panel.classList.add('vdc-open');
    btn.setAttribute('aria-expanded', 'true');
    if (!greeted) { addMsg(GREETING, 'bot'); greeted = true; }
    setTimeout(function () { input.focus(); }, 50);
  }
  function closePanel() {
    panel.classList.remove('vdc-open');
    btn.setAttribute('aria-expanded', 'false');
    btn.focus();
  }
  btn.addEventListener('click', function () {
    if (panel.classList.contains('vdc-open')) closePanel(); else openPanel();
  });
  closeBtn.addEventListener('click', closePanel);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && panel.classList.contains('vdc-open')) closePanel();
  });

  function fallbackText() {
    return "Sorry, I couldn't get an answer just now. Please email " + CONTACT_EMAIL +
      ' or use our contact form: ' + CONTACT_URL;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text || busy) return;
    busy = true;
    send.disabled = true;
    input.value = '';
    addMsg(text, 'user');
    var typing = showTyping();

    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, TIMEOUT_MS);

    fetch(ENDPOINT, {
      method: 'POST',
      // text/plain keeps this a "simple" request, so no CORS pre-check is needed
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ sessionId: sessionId, message: text }),
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(function (raw) {
        // Accepts either {"answer": "..."} or a plain-text reply
        var answer = '';
        try {
          var data = JSON.parse(raw);
          if (data && typeof data.answer === 'string') answer = data.answer.trim();
          else if (typeof data === 'string') answer = data.trim();
        } catch (err) {
          answer = String(raw).trim();
        }
        if (!answer) throw new Error('Empty answer');
        typing.remove();
        addMsg(answer, 'bot');
      })
      .catch(function () {
        typing.remove();
        addMsg(fallbackText(), 'bot');
      })
      .then(function () {
        clearTimeout(timer);
        busy = false;
        send.disabled = false;
        input.focus();
      });
  });

  // ---- Attach to the page --------------------------------------------------
  function attach() {
    document.body.appendChild(panel);
    document.body.appendChild(btn);
  }
  if (document.body) attach(); else document.addEventListener('DOMContentLoaded', attach);
})();
