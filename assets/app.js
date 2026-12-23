/* Aptitude Notebook — shared page behaviour (TOC, progress, search, math, widgets) */
{
  const KEY = 'aptprep:done:v1';
  const page = document.body.dataset.page || 'home';
  const load = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch (e) { return new Set(); } };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch (e) { /* storage unavailable */ } };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.AptStore = { load, save, KEY };

  /* ---------- learning path: "before this" links ---------- */
  const PATH = (window.APT_PATH && window.APT_PATH.topics) || {};
  const rel = document.body.dataset.page === 'learn' ? '../' : '';
  const here = document.body.dataset.page;
  const tlink = id => {
    const t = PATH[id]; if (!t) return esc(id);
    return '<a href="' + (t.page === here ? '' : rel + t.page + '.html') + '#' + id + '">' + esc(t.title) + '</a>';
  };
  document.querySelectorAll('section.topic').forEach(sec => {
    const t = PATH[sec.id]; if (!t) return;
    const p = document.createElement('p');
    p.className = 'path-line';
    p.innerHTML = '<a class="stage" href="' + rel + 'path.html#track-' + t.page + '">Stage ' + t.stage + ': ' + esc(t.stageTitle) + '</a>' +
      (t.needs.length ? ' <span>Before this: ' + t.needs.map(tlink).join(', ') + '</span>' : ' <span>No prerequisites</span>') +
      (t.next ? ' <span>Next: ' + tlink(t.next) + '</span>' : '');
    sec.querySelector('h2').after(p);
  });
  if (here === 'path') {
    const d = load();
    document.querySelectorAll('[data-topic]').forEach(li => li.classList.toggle('done', d.has(li.dataset.topic)));
  }

  /* ---------- past-paper questions ---------- */
  const PYQ = window.APT_PYQ || {};
  const pyqHTML = list => list.map(q => {
    let ans = q.ans;
    const m = /^[A-D]$/.test(q.ans) && q.opts.find(o => o.startsWith('(' + q.ans + ')'));
    if (m) ans = m;
    return '<div class="pyq-q"><p class="pyq-src"><span class="ex-' + esc(q.exam.toLowerCase()) + '">' + esc(q.src) + '</span></p>' + q.q +
      (q.fig ? '<p class="pyq-fig">The original question has a figure. ' + q.fig + ' <a href="' + esc(q.url) + '" target="_blank" rel="noopener">See it with the question</a>.</p>' : '') +
      (q.opts.length ? '<ul class="pyq-opts">' + q.opts.map(o => '<li>' + o + '</li>').join('') + '</ul>' : '<p class="pyq-num">Type the answer (no options).</p>') +
      '<details class="ex"><summary><span>Answer and working</span></summary><div class="sol"><p><b>Answer: ' + ans + '</b></p>' + q.sol +
      (q.rem ? '<p class="pyq-rem">' + q.rem + '</p>' : '') +
      '<p class="pyq-link"><a href="' + esc(q.url) + '" target="_blank" rel="noopener">Original question</a></p></div></details></div>';
  }).join('');
  const pyqIntro = n => '<p class="pyq-intro">' + n + ' real question' + (n > 1 ? 's' : '') + ' from past GATE (General Aptitude, CSE and DA papers) and CAT papers, newest first. Every answer was checked against the official key and worked through again.</p>';
  document.querySelectorAll('section.topic').forEach(sec => {
    const list = PYQ[sec.id]; if (!list || !list.length) return;
    const d = document.createElement('details');
    d.className = 'pyq';
    d.innerHTML = '<summary><span>From past papers · ' + list.length + ' question' + (list.length > 1 ? 's' : '') + '</span></summary>' + pyqIntro(list.length) + pyqHTML(list);
    sec.appendChild(d);
  });
  {
    const ls = document.body.dataset.lesson, wrap = document.getElementById('wrap');
    const list = ls && PYQ[ls];
    if (list && list.length && wrap) {
      const s = document.createElement('section');
      s.className = 'part'; s.id = 'past-papers';
      s.innerHTML = '<h2>Past-paper questions</h2>' + pyqIntro(list.length) + '<p>Try each one on paper before you open the answer.</p>' + pyqHTML(list);
      wrap.before(s);
    }
  }

  /* ---------- math ---------- */
  const renderMath = () => {
    if (window.renderMathInElement) {
      renderMathInElement(document.body, {
        delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\(', right: '\\)', display: false }],
        throwOnError: false
      });
    }
  };
  if (document.readyState === 'complete') renderMath(); else window.addEventListener('load', renderMath);

  /* open every worked solution when printing a cheat sheet */
  window.addEventListener('beforeprint', () => document.querySelectorAll('details').forEach(d => d.open = true));

  /* ---------- topic pages ---------- */
  const topics = [...document.querySelectorAll('.topic')];
  const tocList = document.getElementById('toc-list');
  if (topics.length && tocList) {
    let done = load();
    topics.forEach(t => {
      const h = t.querySelector('h2');
      const head = document.createElement('div');
      head.className = 'topic-head';
      h.replaceWith(head);
      head.appendChild(h);
      const lab = document.createElement('label');
      lab.className = 'done';
      lab.innerHTML = '<input type="checkbox"> Mark as revised';
      const cb = lab.querySelector('input');
      cb.checked = done.has(page + '#' + t.id);
      cb.addEventListener('change', () => {
        done = load();
        cb.checked ? done.add(page + '#' + t.id) : done.delete(page + '#' + t.id);
        save(done); paintToc();
      });
      head.appendChild(lab);
      const L = window.APT_LESSONS && window.APT_LESSONS[t.id];
      if (L) {
        const a = document.createElement('a');
        a.className = 'learn'; a.href = L.href;
        a.textContent = 'Learn it step by step';
        head.insertBefore(a, lab);
      }
      if (t.dataset.exams) {
        const ex = document.createElement('div');
        ex.className = 'exams';
        ex.innerHTML = t.dataset.exams.split(',').map(x => '<span>' + esc(x.trim()) + '</span>').join('');
        head.after(ex);
      }
    });
    const paintToc = () => {
      const d = load();
      tocList.innerHTML = topics.map(t => {
        const ok = d.has(page + '#' + t.id);
        return '<li><a href="#' + t.id + '" data-id="' + t.id + '"><span>' + esc(t.querySelector('h2').textContent) + '</span>' + (ok ? '<span class="tick" aria-label="revised">✓</span>' : '') + '</a></li>';
      }).join('');
      const n = topics.filter(t => d.has(page + '#' + t.id)).length;
      const p = document.getElementById('toc-prog');
      if (p) p.innerHTML = n + ' of ' + topics.length + ' topics revised<div class="bar"><i style="width:' + (100 * n / topics.length) + '%"></i></div>';
    };
    paintToc();

    /* scroll spy */
    const spy = new IntersectionObserver(es => {
      es.forEach(e => {
        if (e.isIntersecting) {
          tocList.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.id === e.target.id));
        }
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    topics.forEach(t => spy.observe(t));

    /* search */
    const q = document.getElementById('toc-search');
    const empty = document.getElementById('empty');
    if (q) q.addEventListener('input', () => {
      const v = q.value.trim().toLowerCase();
      let shown = 0;
      topics.forEach(t => {
        const hit = !v || t.textContent.toLowerCase().includes(v);
        t.hidden = !hit; if (hit) shown++;
      });
      tocList.querySelectorAll('li').forEach((li, i) => li.hidden = topics[i].hidden);
      if (empty) empty.style.display = shown ? 'none' : 'block';
    });
  }

  /* ---------- lesson pages ---------- */
  const parts = [...document.querySelectorAll('section.part')];
  const lesson = document.body.dataset.lesson;
  if (lesson && parts.length && tocList) {
    const ptitle = p => { const h = p.querySelector('h2').cloneNode(true); h.querySelectorAll('.n').forEach(x => x.remove()); return h.textContent.trim(); };
    tocList.innerHTML = parts.map(p => '<li><a href="#' + p.id + '" data-id="' + p.id + '"><span>' + esc(ptitle(p)) + '</span></a></li>').join('');
    const lspy = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting) tocList.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.id === e.target.id)); });
    }, { rootMargin: '-20% 0px -70% 0px' });
    parts.forEach(p => lspy.observe(p));
    const key = 'learn#' + lesson;
    const paintL = () => {
      const d = load(), ok = d.has(key);
      const pr = document.getElementById('toc-prog');
      if (pr) pr.innerHTML = ok ? '<span class="ok">✓ Lesson completed</span>' : parts.length + ' parts in this lesson';
      document.querySelectorAll('.lesson-done input').forEach(i => i.checked = ok);
    };
    document.querySelectorAll('.lesson-done input').forEach(i => i.addEventListener('change', () => {
      const d = load(); i.checked ? d.add(key) : d.delete(key); save(d); paintL();
    }));
    paintL();
  }

  /* ---------- widgets ---------- */
  const $ = id => document.getElementById(id);
  const fmt = (x, d = 2) => Number(x).toLocaleString('en-IN', { maximumFractionDigits: d });

  // Unit digit of a^b
  if ($('w-unit')) {
    const a = $('ud-a'), b = $('ud-b'), o = $('ud-out');
    const run = () => {
      const base = Math.abs(parseInt(a.value, 10) || 0) % 10, e = Math.max(0, parseInt(b.value, 10) || 0);
      if (e === 0) { o.innerHTML = '1<small>anything (non-zero) to the power 0 is 1</small>'; return; }
      const cyc = []; let x = base;
      do { cyc.push(x); x = (x * base) % 10; } while (x !== cyc[0] && cyc.length < 4);
      const r = e % cyc.length, ans = cyc[(r === 0 ? cyc.length : r) - 1];
      o.innerHTML = ans + '<small>cycle of ' + base + ': ' + cyc.join(', ') + ' (length ' + cyc.length + ') · ' + e + ' mod ' + cyc.length + ' = ' + r + (r === 0 ? ' → take the last in cycle' : '') + '</small>';
    };
    [a, b].forEach(i => i.addEventListener('input', run)); run();
  }

  // SI vs CI
  if ($('w-interest')) {
    const P = $('in-p'), R = $('in-r'), N = $('in-n'), o = $('in-out'), s = $('in-svg');
    const draw = () => {
      const p = +P.value || 0, r = +R.value || 0, n = +N.value || 0;
      $('in-rv').textContent = r + '%'; $('in-nv').textContent = n + ' yr';
      const si = p * r * n / 100, ci = p * (Math.pow(1 + r / 100, n) - 1);
      o.innerHTML = '<div class="wrow"><div class="out">₹' + fmt(si, 0) + '<small>simple interest</small></div><div class="out">₹' + fmt(ci, 0) + '<small>compound interest (yearly)</small></div><div class="out">₹' + fmt(ci - si, 0) + '<small>CI − SI</small></div></div>';
      const W = s.clientWidth || 500, H = s.clientHeight || 240, pad = 34;
      const max = p * Math.pow(1 + r / 100, n) || 1;
      const X = t => pad + (W - pad - 10) * t / Math.max(n, 1), Y = v => H - 24 - (H - 40) * v / max;
      let si_d = '', ci_d = '';
      for (let t = 0; t <= n; t += Math.max(n / 40, .05)) {
        si_d += (si_d ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(p + p * r * t / 100).toFixed(1);
        ci_d += (ci_d ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(p * Math.pow(1 + r / 100, t)).toFixed(1);
      }
      s.innerHTML = '<line x1="' + pad + '" y1="' + (H - 24) + '" x2="' + (W - 6) + '" y2="' + (H - 24) + '" class="sl" stroke-width="1"/>' +
        '<line x1="' + pad + '" y1="' + Y(p) + '" x2="' + (W - 6) + '" y2="' + Y(p) + '" class="sl" stroke-dasharray="4 4"/>' +
        '<text x="' + (pad + 4) + '" y="' + (Y(p) - 6) + '" class="soft" font-size="12">principal</text>' +
        '<path d="' + si_d + '" fill="none" class="sb" stroke-width="3"/>' +
        '<path d="' + ci_d + '" fill="none" class="sr" stroke-width="3"/>' +
        '<text x="' + (W - 10) + '" y="' + (Y(p + si) + 16) + '" text-anchor="end" class="blue" font-size="13">SI: straight line</text>' +
        '<text x="' + (W - 10) + '" y="' + (Y(p + ci) - 8) + '" text-anchor="end" class="red" font-size="13">CI: curves up</text>' +
        '<text x="' + pad + '" y="' + (H - 6) + '" class="soft" font-size="12">0</text><text x="' + (W - 8) + '" y="' + (H - 6) + '" text-anchor="end" class="soft" font-size="12">' + n + ' years</text>';
    };
    [P, R, N].forEach(i => i.addEventListener('input', draw));
    const ro = new ResizeObserver(draw); ro.observe(s); draw();
  }

  // Alligation
  if ($('w-alli')) {
    const c = $('al-c'), d = $('al-d'), m = $('al-m'), o = $('al-out');
    const run = () => {
      const C = +c.value, D = +d.value, M = +m.value;
      const lo = Math.min(C, D), hi = Math.max(C, D);
      if (!(M > lo && M < hi)) { o.innerHTML = '—<small>the mean must lie strictly between the two values</small>'; return; }
      const a = Math.abs(D - M), b = Math.abs(M - C);
      const g = (x, y) => { x = Math.round(x * 1000); y = Math.round(y * 1000); while (y) [x, y] = [y, x % y]; return x / 1000; };
      const k = g(a, b);
      o.innerHTML = fmt(a / k, 3) + ' : ' + fmt(b / k, 3) + '<small>quantity of ' + C + ' : quantity of ' + D + ' = |' + D + ' − ' + M + '| : |' + M + ' − ' + C + '|</small>';
    };
    [c, d, m].forEach(i => i.addEventListener('input', run)); run();
  }

  // Two dice
  if ($('w-dice')) {
    const g = $('dice-grid'), chips = $('dice-chips'), o = $('dice-out');
    let sel = 7;
    const paint = () => {
      let h = '<div class="h">+</div>';
      for (let j = 1; j <= 6; j++) h += '<div class="h">' + j + '</div>';
      for (let i = 1; i <= 6; i++) {
        h += '<div class="h">' + i + '</div>';
        for (let j = 1; j <= 6; j++) h += '<div class="' + (i + j === sel ? 'on' : '') + '">' + (i + j) + '</div>';
      }
      g.innerHTML = h;
      const ways = 6 - Math.abs(7 - sel);
      o.innerHTML = 'P(sum = ' + sel + ') = ' + ways + '/36' + '<small>ways for sum s = 6 − |7 − s|</small>';
      chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === sel));
    };
    chips.innerHTML = Array.from({ length: 11 }, (_, i) => '<button type="button" data-s="' + (i + 2) + '">' + (i + 2) + '</button>').join('');
    chips.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { sel = +b.dataset.s; paint(); } });
    paint();
  }

  // Clock angle
  if ($('w-clock')) {
    const H = $('ck-h'), M = $('ck-m'), o = $('ck-out'), s = $('ck-svg');
    const run = () => {
      const h = ((+H.value % 12) + 12) % 12, m = Math.min(59, Math.max(0, +M.value || 0));
      let ang = Math.abs(30 * h - 5.5 * m); if (ang > 180) ang = 360 - ang;
      o.innerHTML = fmt(ang, 1) + '°<small>|30×' + h + ' − 5.5×' + m + '| = ' + fmt(Math.abs(30 * h - 5.5 * m), 1) + '° → smaller angle ' + fmt(ang, 1) + '°</small>';
      const ha = (30 * h + 0.5 * m - 90) * Math.PI / 180, ma = (6 * m - 90) * Math.PI / 180;
      let t = '';
      for (let i = 1; i <= 12; i++) { const a = (i * 30 - 90) * Math.PI / 180; t += '<text x="' + (100 + 76 * Math.cos(a)).toFixed(1) + '" y="' + (105 + 76 * Math.sin(a)).toFixed(1) + '" text-anchor="middle" font-size="13" class="soft">' + i + '</text>'; }
      s.innerHTML = '<circle cx="100" cy="100" r="92" class="fp sb" stroke-width="3"/>' + t +
        '<line x1="100" y1="100" x2="' + (100 + 48 * Math.cos(ha)).toFixed(1) + '" y2="' + (100 + 48 * Math.sin(ha)).toFixed(1) + '" class="si" stroke-width="6" stroke-linecap="round"/>' +
        '<line x1="100" y1="100" x2="' + (100 + 70 * Math.cos(ma)).toFixed(1) + '" y2="' + (100 + 70 * Math.sin(ma)).toFixed(1) + '" class="sr" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="100" cy="100" r="5" class="blue"/>';
    };
    [H, M].forEach(i => i.addEventListener('input', run)); run();
  }

  // Day of week via odd days
  if ($('w-day')) {
    const D = $('dy-d'), o = $('dy-out');
    const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const run = () => {
      const v = D.value; if (!v) return;
      const [y, mo, d] = v.split('-').map(Number);
      const dt = new Date(Date.UTC(y, mo - 1, d));
      const yy = y - 1, c = Math.floor(yy / 100) * 100, rest = yy - Math.floor(yy / 400) * 400;
      const cent = Math.floor(rest / 100), yrs = rest % 100;
      const centOdd = [0, 5, 3, 1][cent];
      const leaps = Math.floor(yrs / 4), yrOdd = (yrs + leaps) % 7;
      const mdays = [31, (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      let md = 0; for (let i = 0; i < mo - 1; i++) md += mdays[i];
      md += d;
      o.innerHTML = names[dt.getUTCDay()] + '<small>odd days: ' + (cent * 100) + ' extra centuries → ' + centOdd + ', ' + yrs + ' years (' + leaps + ' leap) → ' + yrOdd + ', days into ' + y + ' = ' + md + ' → ' + (md % 7) + '. Total ' + (centOdd + yrOdd + md % 7) + ' mod 7 = ' + ((centOdd + yrOdd + md) % 7) + ' (0 = Sunday)</small>';
    };
    D.addEventListener('input', run); run();
  }

  // Fraction ↔ percent table
  if ($('w-pct')) {
    const rows = [];
    for (let n = 2; n <= 20; n++) rows.push([n, 100 / n]);
    $('w-pct').innerHTML = '<div class="scroll"><table><thead><tr><th>Fraction</th><th class="n">%</th><th>Fraction</th><th class="n">%</th></tr></thead><tbody>' +
      rows.slice(0, 10).map((r, i) => {
        const s = rows[i + 10];
        const cell = x => x ? '<td>1/' + x[0] + '</td><td class="n">' + fmt(x[1], 2) + '%</td>' : '<td></td><td></td>';
        return '<tr>' + cell(r) + cell(s) + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  // Spatial: transform the letter F
  if ($('w-shape')) {
    const g = $('sh-g'), o = $('sh-out');
    let ops = [];
    const tf = { r90: 'rotate(90)', r180: 'rotate(180)', r270: 'rotate(-90)', mv: 'scale(-1,1)', mh: 'scale(1,-1)' };
    const label = { r90: '90° clockwise', r180: '180°', r270: '90° anticlockwise', mv: 'mirror (left↔right)', mh: 'water image (top↔bottom)' };
    const paint = () => {
      g.setAttribute('transform', 'translate(80 80) ' + ops.slice().reverse().map(k => tf[k]).join(' '));
      o.textContent = ops.length ? ops.map(k => label[k]).join(' → ') : 'Original shape';
    };
    $('sh-btns').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.k === 'reset') ops = []; else ops.push(b.dataset.k);
      paint();
    });
    paint();
  }

  // Percentage change explorer
  if ($('w-pchange')) {
    const A = $('pc-old'), B = $('pc-new'), o = $('pc-out');
    const run = () => {
      const a = +A.value, b = +B.value;
      if (!a) { o.innerHTML = '—<small>enter a non-zero starting value</small>'; return; }
      const ch = (b - a) / a * 100, m = b / a;
      o.innerHTML = (ch >= 0 ? '+' : '') + fmt(ch, 2) + '%<small>change = (' + fmt(b) + ' − ' + fmt(a) + ') ÷ ' + fmt(a) + ' × 100 · multiplier ×' + fmt(m, 4) + ' · going back needs ' + (ch >= 0 ? '−' : '+') + fmt(Math.abs((a - b) / b * 100), 2) + '%</small>';
    };
    [A, B].forEach(i => i.addEventListener('input', run)); run();
  }

  // Successive percentage changes
  if ($('w-succ')) {
    const A = $('sc-a'), B = $('sc-b'), o = $('sc-out');
    const run = () => {
      const a = +A.value || 0, b = +B.value || 0, net = a + b + a * b / 100;
      o.innerHTML = (net >= 0 ? '+' : '') + fmt(net, 2) + '%<small>' + a + ' + ' + b + ' + (' + a + ' × ' + b + ')/100 = ' + fmt(net, 2) + ' · multipliers ' + fmt(1 + a / 100, 4) + ' × ' + fmt(1 + b / 100, 4) + ' = ' + fmt((1 + a / 100) * (1 + b / 100), 4) + '</small>';
    };
    [A, B].forEach(i => i.addEventListener('input', run)); run();
  }

  // Divide an amount in a ratio
  if ($('w-ratio')) {
    const R = $('rt-r'), T = $('rt-t'), o = $('rt-out');
    const run = () => {
      const parts = R.value.split(/[:,\s]+/).map(Number).filter(x => x > 0), t = +T.value || 0;
      if (parts.length < 2) { o.innerHTML = '—<small>type a ratio like 2:3:5</small>'; return; }
      const sum = parts.reduce((x, y) => x + y, 0), one = t / sum;
      o.innerHTML = parts.map(p => fmt(p * one)).join(' : ') + '<small>' + sum + ' parts in all → 1 part = ' + fmt(t) + ' ÷ ' + sum + ' = ' + fmt(one) + '</small>';
    };
    [R, T].forEach(i => i.addEventListener('input', run)); run();
  }

  // CP → MP → SP chain
  if ($('w-chain')) {
    const C = $('ch-cp'), M = $('ch-m'), D = $('ch-d'), o = $('ch-out');
    const run = () => {
      const cp = +C.value || 0, m = +M.value || 0, d = +D.value || 0;
      $('ch-mv').textContent = m + '%'; $('ch-dv').textContent = d + '%';
      const mp = cp * (1 + m / 100), sp = mp * (1 - d / 100), pr = cp ? (sp - cp) / cp * 100 : 0;
      o.innerHTML = '<div class="wrow"><div class="out">₹' + fmt(mp) + '<small>marked price</small></div><div class="out">₹' + fmt(sp) + '<small>selling price</small></div><div class="out" style="color:' + (pr >= 0 ? 'var(--green)' : 'var(--red)') + '">' + (pr >= 0 ? '+' : '') + fmt(pr, 2) + '%<small>' + (pr >= 0 ? 'profit' : 'loss') + ' on CP = ' + m + ' − ' + d + ' − ' + m + '×' + d + '/100</small></div></div>';
    };
    [C, M, D].forEach(i => i.addEventListener('input', run)); run();
  }

  // Factor explorer
  if ($('w-factors')) {
    const N = $('fx-n'), o = $('fx-out');
    const run = () => {
      let n = Math.floor(+N.value);
      if (!(n >= 2 && n <= 1e9)) { o.innerHTML = '—<small>enter a whole number from 2 to 1,000,000,000</small>'; return; }
      const f = []; let m = n;
      for (let p = 2; p * p <= m; p++) { let e = 0; while (m % p === 0) { m /= p; e++; } if (e) f.push([p, e]); }
      if (m > 1) f.push([m, 1]);
      const tot = f.reduce((a, [, e]) => a * (e + 1), 1);
      const odd = f.filter(([p]) => p !== 2).reduce((a, [, e]) => a * (e + 1), 1);
      const sq = f.reduce((a, [, e]) => a * (Math.floor(e / 2) + 1), 1);
      const sum = f.reduce((a, [p, e]) => a * (Math.pow(p, e + 1) - 1) / (p - 1), 1);
      const fac = f.map(([p, e]) => p + (e > 1 ? '<sup>' + e + '</sup>' : '')).join(' × ');
      o.innerHTML = '<div class="out">' + fmt(n, 0) + ' = ' + fac + '<small>' + (tot === 2 ? 'prime' : 'composite') + '</small></div>' +
        '<div class="wrow" style="margin-top:10px"><div class="out">' + tot + '<small>factors: ' + f.map(([, e]) => '(' + e + '+1)').join('') + '</small></div>' +
        '<div class="out">' + odd + ' / ' + (tot - odd) + '<small>odd / even factors</small></div>' +
        '<div class="out">' + sq + '<small>perfect-square factors</small></div>' +
        '<div class="out">' + fmt(sum, 0) + '<small>sum of factors</small></div></div>';
    };
    N.addEventListener('input', run); run();
  }

  // Remainder of a^b mod m, with the cycle
  if ($('w-powmod')) {
    const A = $('pm-a'), B = $('pm-b'), M = $('pm-m'), o = $('pm-out');
    const run = () => {
      const a = Math.floor(+A.value), b = Math.floor(+B.value), m = Math.floor(+M.value);
      if (!(m >= 2 && m <= 10000 && b >= 0 && b <= 1e9)) { o.innerHTML = '—<small>divisor 2–10,000, power 0–1,000,000,000</small>'; return; }
      const base = ((a % m) + m) % m, seen = new Map(), seq = [];
      let x = 1, k = 0, r;
      while (k <= b) {
        if (k > 0) { if (seen.has(x)) break; seen.set(x, k); seq.push(x); }
        if (k === b) { r = x; break; }
        x = (x * base) % m; k++;
      }
      if (r === undefined) {
        const start = seen.get(x), len = seq.length - start + 1;
        r = seq[start - 1 + ((b - start) % len)];
      }
      const shown = seq.slice(0, 12).join(', ') + (seq.length > 12 ? ', …' : '');
      const neg = base > m / 2 ? ' (' + a + ' ≡ ' + (base - m) + ' mod ' + m + ')' : '';
      o.innerHTML = r + '<small>' + a + '<sup>' + b + '</sup> mod ' + m + ' = ' + r + neg + ' · powers cycle: ' + shown + '</small>';
    };
    [A, B, M].forEach(i => i.addEventListener('input', run)); run();
  }
}

/* ---------- reports to the repo (feedback, doubts) ----------
   Reports open as a pre-filled GitHub issue in a new tab, so the site needs no server and no keys.
   The reader sees and can edit the text on GitHub, and nothing is posted until they press Submit there.
   Readers without a GitHub account can copy the text instead. */
{
  const REPO = 'SKM162/aptitude-notebook';
  const URL_MAX = 7000;                  // GitHub refuses very long "new issue" links; stay well under
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PAGES = { home: 'Syllabus map', path: 'Learning path', quant: 'Quantitative aptitude', reasoning: 'Reasoning and spatial aptitude', verbal: 'Verbal ability', di: 'Data interpretation' };
  const page = document.body.dataset.page || 'home';
  const pageTitle = () => {
    if (PAGES[page]) return PAGES[page];
    const h = document.querySelector('main h1');
    return 'Lesson: ' + (h ? h.textContent.trim() : document.title);
  };
  const headOf = sec => {
    const h = sec.querySelector('h2'); if (!h) return sec.id;
    const c = h.cloneNode(true); c.querySelectorAll('.n').forEach(x => x.remove());
    return c.textContent.trim();
  };
  // The topic or lesson part the reader is looking at: the last one whose top is above the middle of the screen.
  const current = () => {
    const secs = [...document.querySelectorAll('section.topic, section.part')];
    let best = null;
    for (const s of secs) { if (s.getBoundingClientRect().top <= innerHeight * 0.5) best = s; else break; }
    return best || secs[0] || null;
  };
  const linkTo = sec => location.origin + location.pathname + (sec && sec.id ? '#' + sec.id : '');
  const issueUrl = (title, body, label) => {
    const base = 'https://github.com/' + REPO + '/issues/new?' + (label ? 'labels=' + encodeURIComponent(label) + '&' : '') + 'title=' + encodeURIComponent(title) + '&body=';
    let b = body;
    while (b.length > 200 && (base + encodeURIComponent(b)).length > URL_MAX) b = b.slice(0, Math.floor(b.length * 0.85));
    if (b !== body) b = b.replace(/\s+\S*$/, '') + '\n\n…(cut to fit a GitHub link; use "Copy" on the site for the full text)';
    return base + encodeURIComponent(b);
  };
  const openIssue = (title, body, label) => window.open(issueUrl(title, body, label), '_blank', 'noopener,noreferrer');
  const copy = async text => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { /* not allowed */ }
      t.remove(); return ok;
    }
  };
  window.AptReport = { repo: REPO, pageTitle, headOf, current, linkTo, issueUrl, openIssue, copy, esc };

  /* ---------- "Send feedback" (footer link) ---------- */
  const KINDS = [
    ['wrong', 'Something is wrong', 'A wrong answer, formula, link or typo'],
    ['missing', 'Missing or unclear', 'A step, rule or question type that isn\'t covered'],
    ['idea', 'An idea', 'Something the site could do'],
    ['helped', 'What helped', 'What worked well for you']
  ];
  let dlg = null;
  const build = () => {
    dlg = document.createElement('dialog');
    dlg.className = 'fb'; dlg.setAttribute('aria-labelledby', 'fb-title');
    dlg.innerHTML =
      '<form method="dialog" class="fb-form">' +
      '<div class="fb-head"><h2 id="fb-title">Send feedback</h2><button type="submit" value="cancel" class="fb-x" aria-label="Close">×</button></div>' +
      '<fieldset class="fb-kinds"><legend>What is it about?</legend>' +
      KINDS.map(([v, t, d], i) => '<label><input type="radio" name="fb-kind" value="' + v + '"' + (i ? '' : ' checked') + '><span><b>' + esc(t) + '</b><small>' + esc(d) + '</small></span></label>').join('') +
      '</fieldset>' +
      '<label class="fb-l" for="fb-msg">Your feedback</label>' +
      '<textarea id="fb-msg" rows="5" required placeholder="For example: in the percentages topic, the second worked question skips how 0.8 × 1.25 = 1 was found."></textarea>' +
      '<label class="fb-where"><input type="checkbox" id="fb-incl" checked> <span>Include where I am: <b class="fb-place"></b></span></label>' +
      '<div class="fb-actions"><button type="button" class="fb-gh">Open on GitHub</button><button type="button" class="fb-copy">Copy text</button></div>' +
      '<p class="fb-note">"Open on GitHub" fills in a new public issue on this site\'s repository in a new tab. You can edit it there, and it\'s posted only when you press Submit. It needs a free GitHub account. No account? Copy the text and send it however you like.</p>' +
      '</form>';
    document.body.appendChild(dlg);
    dlg.querySelector('.fb-gh').addEventListener('click', () => send('github'));
    dlg.querySelector('.fb-copy').addEventListener('click', () => send('copy'));
  };
  let sec = null;
  const report = () => {
    const kind = KINDS.find(k => k[0] === (dlg.querySelector('input[name=fb-kind]:checked') || {}).value) || KINDS[0];
    const msg = dlg.querySelector('#fb-msg').value.trim();
    const incl = dlg.querySelector('#fb-incl').checked;
    const title = '[Feedback] ' + kind[1] + ': ' + (msg.split('\n')[0].slice(0, 70) || pageTitle());
    const body = '**Kind:** ' + kind[1] + '\n' +
      (incl ? '**Page:** ' + pageTitle() + ' (' + linkTo(sec) + ')\n' + (sec ? '**Section:** ' + headOf(sec) + '\n' : '') : '') +
      '\n' + msg + '\n\n---\nSent from the feedback form on the site.';
    return { title, body, msg };
  };
  async function send(how) {
    const r = report(), btn = dlg.querySelector(how === 'github' ? '.fb-gh' : '.fb-copy');
    if (!r.msg) { dlg.querySelector('#fb-msg').focus(); dlg.querySelector('.fb-note').textContent = 'Write your feedback first.'; return; }
    if (how === 'github') { openIssue(r.title, r.body, 'feedback'); btn.textContent = 'Opened in a new tab'; }
    else btn.textContent = (await copy(r.title + '\n\n' + r.body)) ? 'Copied' : 'Couldn\'t copy';
    setTimeout(() => { btn.textContent = how === 'github' ? 'Open on GitHub' : 'Copy text'; }, 2500);
  }
  window.AptFeedback = {
    open(opts) {
      if (!dlg) build();
      opts = opts || {};
      sec = opts.section || current();
      dlg.querySelector('.fb-place').textContent = pageTitle() + (sec ? ', ' + headOf(sec) : '');
      if (opts.kind) { const r = dlg.querySelector('input[name=fb-kind][value=' + opts.kind + ']'); if (r) r.checked = true; }
      if (opts.text != null) dlg.querySelector('#fb-msg').value = opts.text;
      if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
      dlg.querySelector('#fb-msg').focus();
    }
  };
  document.querySelectorAll('a.feedback').forEach(a => a.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;   // let "open in new tab" go straight to GitHub
    e.preventDefault(); window.AptFeedback.open();
  }));
}
