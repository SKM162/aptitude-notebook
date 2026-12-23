/* Aptitude Notebook — "Ask about this"
   Every topic and lesson part gets an Ask button. It opens a side panel where you type a question.
   - In desktop Chrome with its built-in model (Prompt API, Chrome 148+), the answer is written on the page.
     The model is only loaded when you press "Ask here", and it is released after a few idle minutes,
     so it takes no memory while you're just reading.
   - Everywhere else, the question (with the topic and a short part of your notes) opens in Claude or
     ChatGPT in a new window placed beside this one.
   Load after app.js. It shares window.AptAsk, which the "Stuck?" button (doubt.js) uses. */
(() => {
  const IDLE_MIN = 3;                     // release the on-device model after this many idle minutes
  const NOTES_ON_DEVICE = 3000;           // characters of notes given to the on-device model
  const URL_BUDGET = 3500;                // longest encoded prompt we put in a Claude/ChatGPT link
  const LANG = { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] };
  const SITES = {
    claude: { name: 'Claude', url: q => 'https://claude.ai/new?q=' + encodeURIComponent(q) },
    chatgpt: { name: 'ChatGPT', url: q => 'https://chatgpt.com/?q=' + encodeURIComponent(q) }
  };
  const PAGES = { quant: 'Quantitative aptitude', reasoning: 'Reasoning and spatial aptitude', verbal: 'Verbal ability', di: 'Data interpretation' };
  const page = document.body.dataset.page;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hasAPI = () => typeof self.LanguageModel === 'function' || typeof self.LanguageModel === 'object';

  /* ---------- what each button is about ---------- */
  const lessonTitle = () => { const h = document.querySelector('main h1'); return h ? h.textContent.trim() : document.title; };
  const area = () => PAGES[page] || 'Full lesson: ' + lessonTitle();
  const titleOf = sec => {
    const h = sec.querySelector('h2'); if (!h) return sec.id;
    const c = h.cloneNode(true); c.querySelectorAll('.n').forEach(x => x.remove());
    return c.textContent.trim();
  };
  // The section's text, with formulas written back as TeX and buttons, widgets and figures left out.
  const notesOf = (sec, max) => {
    const c = sec.cloneNode(true);
    c.querySelectorAll('.katex').forEach(k => {
      const a = k.querySelector('annotation');
      k.replaceWith(document.createTextNode(a ? ' ' + a.textContent.trim() + ' ' : k.textContent));
    });
    c.querySelectorAll('script,style,svg,button,input,select,textarea,label,figure,.widget,.pyq,.path-line,.exams,.ask-btn,.ask-row,.learn,.done').forEach(e => e.remove());
    c.querySelectorAll('p,li,h2,h3,tr,summary,div,section').forEach(e => e.append('\n'));
    c.querySelectorAll('td,th').forEach(e => e.append(' | '));
    let t = c.textContent.replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n[\s|]*/g, '\n').trim();
    if (t.length > max) t = t.slice(0, max).replace(/\s+\S*$/, '') + ' …';
    return t;
  };

  /* ---------- buttons ---------- */
  const makeBtn = sec => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ask-btn';
    b.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 13v.01M12 10.5c0-1.6 2-1.5 2-3a2 2 0 0 0-4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>Ask about this';
    b.setAttribute('aria-label', 'Ask about ' + titleOf(sec));
    b.addEventListener('click', () => open(sec, b));
    return b;
  };
  document.querySelectorAll('section.topic').forEach(sec => {
    const head = sec.querySelector('.topic-head'), h = sec.querySelector('h2');
    if (head) head.insertBefore(makeBtn(sec), head.querySelector('.done'));
    else if (h) { const p = document.createElement('p'); p.className = 'ask-row'; p.appendChild(makeBtn(sec)); h.after(p); }
  });
  document.querySelectorAll('section.part').forEach(sec => {
    const h = sec.querySelector(':scope > h2'); if (!h) return;
    const p = document.createElement('p'); p.className = 'ask-row'; p.appendChild(makeBtn(sec)); h.after(p);
  });
  if (!document.querySelector('.ask-btn')) return;
  const hist = {};                        // questions and answers asked on this page, per topic, for doubt reports

  /* ---------- panel ---------- */
  let panel, log, qbox, note, hereBtn, stopBtn, cur = null, opener = null;
  const build = () => {
    panel = document.createElement('aside');
    panel.className = 'ask-panel'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-labelledby', 'ask-title');
    panel.innerHTML =
      '<div class="ask-head"><div><p class="ask-kicker">Ask about</p><h2 id="ask-title"></h2><p class="ask-where"></p></div>' +
      '<button type="button" class="ask-x" aria-label="Close the Ask panel">×</button></div>' +
      '<div class="ask-log" aria-live="polite"></div>' +
      '<div class="ask-form">' +
      '<div class="ask-chips" aria-label="Starter questions">' +
      ['Explain this simply, with one small example.', 'Why does this formula or rule work?', 'What mistakes do students make here?', 'Give me one practice question, and the answer only when I ask.']
        .map(s => '<button type="button">' + esc(s) + '</button>').join('') + '</div>' +
      '<label for="ask-q">Your question</label>' +
      '<textarea id="ask-q" rows="3" placeholder="For example: what does co-prime mean?"></textarea>' +
      '<div class="ask-actions">' +
      '<button type="button" class="ask-here" hidden>Ask here</button>' +
      '<button type="button" class="ask-stop" hidden>Stop</button>' +
      '<button type="button" class="ask-out" data-site="claude">Open in Claude</button>' +
      '<button type="button" class="ask-out" data-site="chatgpt">Open in ChatGPT</button>' +
      '</div><p class="ask-note"></p>' +
      '<p class="ask-gap" hidden><button type="button">Notes didn\'t cover this? Report what\'s missing</button></p></div>';
    document.body.appendChild(panel);
    log = panel.querySelector('.ask-log'); qbox = panel.querySelector('#ask-q'); note = panel.querySelector('.ask-note');
    hereBtn = panel.querySelector('.ask-here'); stopBtn = panel.querySelector('.ask-stop');
    panel.querySelector('.ask-x').addEventListener('click', close);
    panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
    panel.querySelector('.ask-chips').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      qbox.value = b.textContent; qbox.focus();
    });
    qbox.addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); (hereBtn.hidden ? panel.querySelector('.ask-out') : hereBtn).click(); }
    });
    hereBtn.addEventListener('click', askHere);
    stopBtn.addEventListener('click', () => { if (abort) abort.abort(); });
    panel.querySelectorAll('.ask-out').forEach(b => b.addEventListener('click', () => openSite(b.dataset.site)));
    const gap = panel.querySelector('.ask-gap');
    if (window.AptDoubt) {
      gap.hidden = false;
      gap.querySelector('button').addEventListener('click', () => {
        const sec = cur && cur.sec, q = qbox.value.trim();
        close(); window.AptDoubt.report(sec, { text: q });
      });
    }
  };

  // opts.question fills the box; opts.autoAsk asks Chrome's model straight away when it is ready to use.
  function open(sec, btn, opts) {
    if (!panel) build();
    const key = (page || '') + '#' + sec.id;
    if (!cur || cur.key !== key) {
      if (busy && abort) abort.abort();
      cur = { key, sec, title: titleOf(sec), where: area() };
      log.innerHTML = '';
      qbox.value = '';
      if (session && sessionKey !== key) release('switched');
    }
    opener = btn;
    panel.querySelector('#ask-title').textContent = cur.title;
    panel.querySelector('.ask-where').textContent = cur.where;
    if (opts && opts.question) qbox.value = opts.question;
    panel.hidden = false;
    document.body.classList.add('ask-open');
    checkModel().then(() => { if (opts && opts.autoAsk && ['available', 'loaded'].includes(state)) askHere(); });
    qbox.focus();
  }
  function close() {
    if (!panel) return;
    panel.hidden = true;
    document.body.classList.remove('ask-open');
    if (opener && opener.isConnected) opener.focus();
  }

  /* ---------- Claude / ChatGPT in a window beside this one ---------- */
  const question = () => qbox.value.trim() || 'Explain this topic simply, with one small worked example.';
  function outsidePrompt(q) {
    const head = 'I am preparing for the aptitude sections of exams like GATE (General Aptitude) and campus placement tests. ' +
      'I am studying "' + cur.title + '" (' + cur.where + ').';
    const tail = '\n\nMy question: ' + q + '\n\nPlease explain in simple steps, with a small example where it helps.';
    let n = 1400, p;
    do {
      const notes = n > 120 ? notesOf(cur.sec, n) : '';
      p = head + (notes ? '\n\nMy notes on it:\n"""\n' + notes + '\n"""' : '') + tail;
      n -= 200;
    } while (encodeURIComponent(p).length > URL_BUDGET && n > 0);
    return p;
  }
  function openSite(id) {
    const s = SITES[id], url = s.url(outsidePrompt(question()));
    const sw = screen.availWidth || 1280, sh = screen.availHeight || 800;
    const w = Math.max(420, Math.min(760, Math.round(sw / 2))), h = Math.max(500, sh - 40);
    const left = (screen.availLeft || 0) + sw - w, top = (screen.availTop || 0) + 20;
    // noopener: the AI site gets no handle back to this page
    window.open(url, 'apt-ask-' + id, 'popup,noopener,noreferrer,width=' + w + ',height=' + h + ',left=' + left + ',top=' + top);
    setNote(s.name + ' opened in a new window with this topic and your question. If nothing opened, allow pop-ups for this site.', '');
  }

  /* ---------- Chrome's built-in model ---------- */
  let state = 'checking', session = null, sessionKey = null, idle = null, busy = false, abort = null;
  const setNote = (text, cls) => { note.textContent = text; note.className = 'ask-note' + (cls ? ' ' + cls : ''); };
  async function availability() {
    if (!hasAPI()) return 'none';
    try { return await LanguageModel.availability(LANG); }
    catch (e) { try { return await LanguageModel.availability(); } catch (e2) { return 'unavailable'; } }
  }
  async function checkModel() {
    if (busy) return;
    if (session) { state = 'loaded'; paint(); return; }
    state = await availability();
    paint();
  }
  function paint() {
    const usable = ['available', 'downloadable', 'downloading', 'loaded'].includes(state);
    hereBtn.hidden = !usable || busy;
    stopBtn.hidden = !busy;
    hereBtn.textContent = state === 'downloadable' ? 'Download model and ask here' : 'Ask here';
    if (busy) return;
    const msgs = {
      none: ['Answers on this page need Chrome\'s built-in AI (desktop Chrome 148 or newer). In this browser, your question opens in Claude or ChatGPT in a window beside this one.', ''],
      unavailable: ['This computer can\'t run Chrome\'s built-in model, so your question opens in Claude or ChatGPT in a window beside this one.', ''],
      downloadable: ['"Ask here" uses Chrome\'s built-in model, which Chrome downloads once the first time (a few GB; it needs 22 GB of free disk and an unmetered connection). After that it works offline. Or open Claude or ChatGPT instead.', 'warn'],
      downloading: ['Chrome is still downloading its built-in model. You can press "Ask here" and it will answer once the download finishes.', ''],
      available: ['"Ask here" answers on this page with Chrome\'s built-in model. It loads only when you ask and is released after ' + IDLE_MIN + ' idle minutes. It explains ideas well but can get arithmetic wrong, so check numbers yourself.', ''],
      loaded: ['The model is loaded for this topic. It is released after ' + IDLE_MIN + ' idle minutes, or when you leave the page. Check its arithmetic yourself.', ''],
      checking: ['', '']
    };
    const [t, c] = msgs[state] || msgs.unavailable;
    setNote(t, c);
  }
  const systemPrompt = () =>
    'You are a patient tutor helping a student prepare for the aptitude sections of GATE, campus placement tests, bank, SSC and CAT exams. ' +
    'The student is reading the notes below on their study site. Answer their questions about this topic in simple words, step by step, ' +
    'in under 200 words unless they ask for more. Use a small worked example when it helps. Write maths in plain text, like a^2 + b^2 or 3/4. ' +
    'For any calculation, show each step so the student can check it. If you are not sure, say so.\n\n' +
    'Topic: ' + cur.title + ' (' + cur.where + ')\nNotes:\n' + notesOf(cur.sec, NOTES_ON_DEVICE);

  function release(why) {
    clearTimeout(idle); idle = null;
    if (session) { try { session.destroy(); } catch (e) { /* already gone */ } }
    session = null; sessionKey = null;
    if (panel && !busy) {
      if (why === 'idle') { state = 'available'; paint(); setNote('The model was released after ' + IDLE_MIN + ' idle minutes to free memory. Asking again loads it again.', ''); }
      else if (why === 'switched') state = 'available';
    }
  }
  const armIdle = () => { clearTimeout(idle); idle = setTimeout(() => release('idle'), IDLE_MIN * 60000); };
  window.addEventListener('pagehide', () => release('leave'));

  function bubble(cls, html) {
    const d = document.createElement('div');
    d.className = 'ask-msg ' + cls; d.innerHTML = html;
    log.appendChild(d); log.scrollTop = log.scrollHeight;
    return d;
  }
  // A small, safe Markdown subset: everything is escaped first.
  function md(src) {
    const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
    const out = []; let list = null;
    const endList = () => { if (list) { out.push('</' + list + '>'); list = null; } };
    src.split('\n').forEach(line => {
      const ul = line.match(/^\s*[-*•]\s+(.*)/), ol = line.match(/^\s*\d+[.)]\s+(.*)/), hd = line.match(/^\s*#{1,6}\s+(.*)/);
      if (ul || ol) {
        const want = ul ? 'ul' : 'ol';
        if (list !== want) { endList(); out.push('<' + want + '>'); list = want; }
        out.push('<li>' + inline((ul || ol)[1]) + '</li>');
      } else if (!line.trim()) endList();
      else { endList(); out.push(hd ? '<p><b>' + inline(hd[1]) + '</b></p>' : '<p>' + inline(line) + '</p>'); }
    });
    endList();
    return out.join('');
  }

  async function askHere() {
    if (busy || !cur) return;
    const q = question(), key = cur.key;
    if (!qbox.value.trim()) qbox.value = q;
    busy = true; clearTimeout(idle); paint();
    bubble('me', '<p>' + esc(q) + '</p>');
    const ans = bubble('ai', '<p class="ask-wait">Thinking…</p>');
    abort = new AbortController();
    let text = '';
    try {
      if (!session || sessionKey !== key) {
        release('switched');
        ans.innerHTML = '<p class="ask-wait">Loading Chrome\'s built-in model…</p>';
        session = await LanguageModel.create({
          ...LANG,
          initialPrompts: [{ role: 'system', content: systemPrompt() }],
          signal: abort.signal,
          monitor(m) {
            m.addEventListener('downloadprogress', e => {
              ans.innerHTML = '<p class="ask-wait">Chrome is downloading its built-in model: ' + Math.round((e.loaded || 0) * 100) + '%. This happens only once.</p>';
            });
          }
        });
        sessionKey = key;
        ans.innerHTML = '<p class="ask-wait">Thinking…</p>';
      }
      const stream = session.promptStreaming(q, { signal: abort.signal });
      let frame = 0;
      const draw = () => { frame = 0; ans.innerHTML = md(text); log.scrollTop = log.scrollHeight; };
      for await (const chunk of stream) {
        // Older Chrome builds sent the whole answer so far; newer ones send only the new part.
        text = text && chunk.startsWith(text) ? chunk : text + chunk;
        if (!frame) frame = requestAnimationFrame(draw);
      }
      if (frame) cancelAnimationFrame(frame);
      draw();
      if (!text.trim()) ans.innerHTML = '<p class="ask-wait">No answer came back. Try asking in other words, or open Claude or ChatGPT.</p>';
      else (hist[key] = hist[key] || []).push({ q, a: text });
      qbox.value = '';
    } catch (e) {
      const name = e && e.name;
      if (name === 'AbortError') {
        ans.innerHTML = (text ? md(text) : '') + '<p class="ask-wait">Stopped.</p>';
        if (!sessionKey) release('error');
      } else {
        release('error');
        const why = name === 'QuotaExceededError' ? 'The question and notes were too long for the on-device model. Ask a shorter question, or open Claude or ChatGPT.'
          : name === 'NotAllowedError' ? 'Chrome didn\'t allow its built-in model here (it may be turned off on this computer). Open Claude or ChatGPT instead.'
          : name === 'NotSupportedError' ? 'Chrome\'s built-in model can\'t answer in English on this computer. Open Claude or ChatGPT instead.'
          : 'Chrome\'s built-in model couldn\'t answer (' + esc((e && e.message) || 'unknown error') + '). Open Claude or ChatGPT instead.';
        ans.innerHTML = '<p class="ask-err">' + why + '</p>';
      }
    } finally {
      busy = false; abort = null;
      if (session) { state = 'loaded'; armIdle(); } else state = await availability();
      paint();
      if (window.renderMathInElement) {
        try { renderMathInElement(ans, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\(', right: '\\)', display: false }, { left: '\\[', right: '\\]', display: true }], throwOnError: false }); } catch (e) { /* plain text is fine */ }
      }
    }
  }

  window.AptAsk = {
    open, titleOf, notesOf, area, LANG, availability,
    history: sec => (hist[(page || '') + '#' + sec.id] || []).slice()
  };
})();
