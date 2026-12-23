/* Aptitude Notebook — "Stuck?" button
   A floating button on every topic page and lesson. The reader picks the part they're stuck on and says what's unclear.
   - "Explain it to me" opens the Ask panel (ask.js) on that part with their doubt as the question, and asks
     Chrome's built-in model straight away when it's ready (otherwise Claude or ChatGPT, as in the Ask panel).
   - "Report what's missing" drafts a short report for the site: the part, the reader's words, the questions they
     asked in the Ask panel, and, when Chrome's built-in model is ready, what the notes don't cover and what to add.
     The reader edits it and sends it as a pre-filled GitHub issue (window.AptReport in app.js) or copies it.
   Load after app.js and ask.js. */
(() => {
  const R = window.AptReport, A = window.AptAsk;
  const secs = [...document.querySelectorAll('section.topic, section.part')].filter(s => s.id && s.querySelector('h2'));
  if (!R || !secs.length) return;
  const esc = R.esc;
  const NOTES = 2500;                 // characters of notes given to the model for a report
  const KINDS = [
    ['step', 'I don\'t get a step'],
    ['rule', 'A rule or formula isn\'t explained'],
    ['examples', 'I need more examples'],
    ['type', 'A question type is missing'],
    ['missing', 'The notes don\'t cover it'],
    ['wrong', 'Something looks wrong']
  ];
  const kindName = v => (KINDS.find(k => k[0] === v) || KINDS[0])[1];

  /* ---------- floating button ---------- */
  const fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'doubt-fab';
  fab.setAttribute('aria-label', 'Stuck? Get help, or tell the site what\'s missing');
  fab.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6M12 16.8v.01" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>Stuck?';
  fab.addEventListener('click', () => open());
  document.body.appendChild(fab);

  /* ---------- dialog ---------- */
  let dlg, sel, msg, out, note, sec = null, abort = null;
  const $ = s => dlg.querySelector(s);
  const build = () => {
    dlg = document.createElement('dialog');
    dlg.className = 'fb doubt'; dlg.setAttribute('aria-labelledby', 'dbt-title');
    dlg.innerHTML =
      '<form method="dialog" class="fb-form">' +
      '<div class="fb-head"><h2 id="dbt-title">Stuck on something?</h2><button type="submit" value="cancel" class="fb-x" aria-label="Close">×</button></div>' +
      '<div class="dbt-ask">' +
      '<label class="fb-l" for="dbt-sec">Which part?</label>' +
      '<select id="dbt-sec">' + secs.map(s => '<option value="' + esc(s.id) + '">' + esc(R.headOf(s)) + '</option>').join('') + '</select>' +
      '<fieldset class="dbt-kinds"><legend>What\'s the problem?</legend>' +
      KINDS.map(([v, t], i) => '<label><input type="radio" name="dbt-kind" value="' + v + '"' + (i ? '' : ' checked') + '><span>' + esc(t) + '</span></label>').join('') +
      '</fieldset>' +
      '<label class="fb-l" for="dbt-msg">What\'s unclear or missing?</label>' +
      '<textarea id="dbt-msg" rows="4" placeholder="For example: why is the remainder of 2^100 by 7 found from the cycle of 3?"></textarea>' +
      '<div class="fb-actions">' +
      (A ? '<button type="button" class="dbt-explain fb-gh">Explain it to me</button>' : '') +
      '<button type="button" class="dbt-report">Report what\'s missing</button></div>' +
      '<p class="fb-note">' + (A ? '"Explain it to me" opens the Ask panel on that part. ' : '') +
      '"Report what\'s missing" drafts a note for the site so that part can be improved.</p>' +
      '</div>' +
      '<div class="dbt-rep" hidden>' +
      '<p class="dbt-status" aria-live="polite"></p>' +
      '<label class="fb-l" for="dbt-out">Report (you can edit it)</label>' +
      '<textarea id="dbt-out" rows="11"></textarea>' +
      '<div class="fb-actions"><button type="button" class="dbt-gh fb-gh">Open on GitHub</button><button type="button" class="dbt-copy">Copy text</button>' +
      '<button type="button" class="dbt-stop" hidden>Stop</button><button type="button" class="dbt-back">Back</button></div>' +
      '<p class="fb-note">"Open on GitHub" fills in a new public issue on this site\'s repository in a new tab, where you can edit it and press Submit. It needs a free GitHub account. Leave out anything personal. No account? Copy the text and send it however you like.</p>' +
      '</div></form>';
    document.body.appendChild(dlg);
    sel = $('#dbt-sec'); msg = $('#dbt-msg'); out = $('#dbt-out'); note = $('.dbt-status');
    if (A) $('.dbt-explain').addEventListener('click', explain);
    $('.dbt-report').addEventListener('click', () => report(byId(sel.value), { text: msg.value.trim(), kind: kind() }));
    $('.dbt-back').addEventListener('click', () => view('ask'));
    $('.dbt-stop').addEventListener('click', () => { if (abort) abort.abort(); });
    $('.dbt-gh').addEventListener('click', () => send('github'));
    $('.dbt-copy').addEventListener('click', () => send('copy'));
    dlg.addEventListener('close', () => { if (abort) abort.abort(); });
  };
  const byId = id => secs.find(s => s.id === id) || secs[0];
  const kind = () => (dlg.querySelector('input[name=dbt-kind]:checked') || {}).value || 'step';
  const view = v => { $('.dbt-ask').hidden = v !== 'ask'; $('.dbt-rep').hidden = v !== 'rep'; (v === 'ask' ? msg : out).focus(); };
  const show = () => { if (!dlg.open) { if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', ''); } };

  function open(s) {
    if (!dlg) build();
    sec = s || R.current() || secs[0];
    sel.value = sec.id;
    show(); view('ask');
  }

  /* ---------- explain: hand over to the Ask panel ---------- */
  function explain() {
    const s = byId(sel.value), text = msg.value.trim();
    const q = text ? (kind() === 'step' || kind() === 'rule' ? text : kindName(kind()) + ': ' + text)
      : { step: 'Explain this step by step, with one small example.', rule: 'Why does this rule or formula work? Explain it simply.', examples: 'Give me two more worked examples like the ones in the notes.', type: 'What other question types come up on this topic, and how do I solve them?', missing: 'Explain the parts of this topic that these notes leave out.', wrong: 'Is anything in these notes wrong or misleading? Check it carefully.' }[kind()];
    dlg.close();
    A.open(s, null, { question: q, autoAsk: true });
  }

  /* ---------- report: what's missing ---------- */
  const where = s => {
    const page = R.pageTitle();
    return { title: R.headOf(s), page, link: R.linkTo(s) };
  };
  const draft = (s, o, gaps) => {
    const w = where(s), asked = A ? A.history(s) : [];
    return '**Part:** ' + w.title + ' (' + w.page + ')\n**Link:** ' + w.link + '\n**Problem:** ' + kindName(o.kind) + '\n\n' +
      (o.text || !asked.length ? '**What the reader wrote:**\n' + (o.text || '(nothing written)') + '\n' : '') +
      (asked.length ? '\n**Questions asked in "Ask about this":**\n' + asked.map(h => '- ' + h.q.replace(/\s+/g, ' ')).join('\n') + '\n' : '') +
      (gaps ? '\n' + gaps.trim() + '\n\n_The two parts above were drafted by Chrome\'s built-in model from the notes and may be wrong._\n' : '') +
      '\n---\nSent from the "Stuck?" button on the site.';
  };
  let rep = null;
  async function report(s, o) {
    if (!dlg) build();
    o = { kind: 'missing', text: '', ...o };
    if (!KINDS.find(k => k[0] === o.kind)) o.kind = 'missing';
    s = s || R.current() || secs[0];
    sec = s; sel.value = s.id;
    rep = { s, o };
    show(); view('rep');
    out.value = draft(s, o, '');
    const st = A ? await A.availability() : 'none';
    if (st !== 'available') {
      note.textContent = st === 'downloadable' || st === 'downloading'
        ? 'Check the report and add anything you like. (With Chrome\'s built-in model downloaded, which "Ask here" does once, it would also suggest what the notes are missing.)'
        : 'Check the report and add anything you like, like the step where you got lost.';
      return;
    }
    await gaps(s, o);
  }
  async function gaps(s, o) {
    const stop = $('.dbt-stop'), w = where(s), asked = A.history(s);
    note.textContent = 'Chrome\'s built-in model is noting what these notes are missing…';
    stop.hidden = false; abort = new AbortController();
    let lm = null, text = '';
    const base = out.value;
    try {
      lm = await LanguageModel.create({
        ...A.LANG, signal: abort.signal,
        initialPrompts: [{ role: 'system', content:
          'You help improve a free study site for aptitude exams (GATE, campus placements, bank, SSC, CAT). A reader got stuck on one part of the notes. ' +
          'Compare the reader\'s doubt with the notes and write a short note for the site\'s author. Do not answer the doubt itself. ' +
          'Write exactly two parts and nothing else, in under 120 words in total:\n' +
          '**What the notes are missing:** one or two sentences naming the step, rule, example or question type the notes leave out or explain unclearly.\n' +
          '**Suggested addition:** one to three short bullet points saying what to add to the notes.\n' +
          'If the notes already cover the doubt, say so in the first part and suggest how to make it easier to find.' }]
      });
      const prompt = 'Part: ' + w.title + ' (' + w.page + ')\nProblem: ' + kindName(o.kind) + '\nReader\'s doubt: ' + (o.text || '(not written)') +
        (asked.length ? '\nQuestions the reader asked the tutor about this part:\n' + asked.map(h => '- ' + h.q).join('\n') : '') +
        '\n\nNotes:\n"""\n' + A.notesOf(s, NOTES) + '\n"""';
      for await (const chunk of lm.promptStreaming(prompt, { signal: abort.signal })) {
        text = text && chunk.startsWith(text) ? chunk : text + chunk;
        out.value = draft(s, o, text);
      }
      note.textContent = text.trim() ? 'Check the report, change anything that\'s wrong, then send or copy it.' : 'The model gave no suggestion. Check the report and add anything you like.';
      if (!text.trim()) out.value = base;
    } catch (e) {
      out.value = text.trim() ? draft(s, o, text) : base;
      note.textContent = e && e.name === 'AbortError' ? 'Stopped. You can still send the report as it is.'
        : 'Chrome\'s built-in model couldn\'t add suggestions this time. The report has everything else.';
    } finally {
      if (lm) { try { lm.destroy(); } catch (e) { /* already gone */ } }
      stop.hidden = true; abort = null;
    }
  }
  async function send(how) {
    const body = out.value.trim(); if (!body || !rep) return;
    const first = (rep.o.text || '').split('\n')[0].slice(0, 60);
    const title = '[Doubt] ' + R.headOf(rep.s) + ': ' + (first || kindName(rep.o.kind));
    const btn = $(how === 'github' ? '.dbt-gh' : '.dbt-copy'), label = btn.textContent;
    if (how === 'github') { R.openIssue(title, body, 'doubt'); btn.textContent = 'Opened in a new tab'; }
    else btn.textContent = (await R.copy(title + '\n\n' + body)) ? 'Copied' : 'Couldn\'t copy';
    setTimeout(() => { btn.textContent = label; }, 2500);
  }

  window.AptDoubt = { open, report };
})();
