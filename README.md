# Aptitude Notebook

[![Sponsor on GitHub](https://img.shields.io/badge/Sponsor-%E2%9D%A4-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/SKM162)

A free, static study site for the aptitude sections of **GATE (General Aptitude)**, **campus placement tests** (TCS NQT, Infosys, Accenture…), **bank PO/Clerk**, **SSC CGL/CHSL** and **CAT**.

60 topics across four pages, each with a formula sheet, shortcuts (in red "pen"), common traps, a diagram and worked questions:

| Page | Topics |
| --- | --- |
| `quant.html` | Number system, HCF/LCM, fast calculation, indices/surds/logs, percentages, profit & loss, SI/CI, ratio & partnership, averages, alligation, ages, time & work, time-speed-distance, algebra, series, P&C, probability, statistics, geometry, mensuration, coordinate geometry & trigonometry |
| `reasoning.html` | Syllogisms, critical reasoning, analogy, coding-decoding, letter series, blood relations, directions, seating, puzzles, ranking, inequalities, input-output, clocks, calendars, Venn diagrams, numerical reasoning, cubes & dice, shape transformations, paper folding |
| `verbal.html` | Tenses, subject-verb agreement, articles, prepositions, parts of speech, error spotting, vocabulary roots, idioms, cloze, reading comprehension, para jumbles, para summary |
| `di.html` | DI toolkit, tables, bar, line and pie charts, caselets, GATE 2D/3D plots and maps, data sufficiency |

`learn/` holds full step-by-step lessons (concept from zero, why each formula works, solved examples, common mistakes, graded practice with solutions). Done so far: Number system, Percentages, Ratio & proportion, Profit & loss. Lessons open with a map of the question types each exam asks, and solve each type both the formula way and the shortcut way. Each revision-sheet topic with a lesson shows a **Learn it step by step** button.

`path.html` is the **learning path**: every topic in study order, grouped into stages, with what each topic needs first. Each topic only uses ideas from topics that come earlier, and the topics on every page are in that order. Each topic on the revision sheets shows its stage, what to study before it and what comes next.

Each topic ends with **From past papers**: real questions from GATE General Aptitude (CSE and DA papers, 2014–2026) and CAT, with the answer from the official key, a worked solution and a link to the original question. The full lessons show the same questions as a "Past-paper questions" part.

**Ask about this**: every topic and every lesson part has an *Ask about this* button. It opens a side panel with the topic, a few starter questions and a box for your own question.

- In desktop Chrome 148 or newer, on a computer that can run Chrome's built-in model (Gemini Nano, through the [Prompt API](https://developer.chrome.com/docs/ai/prompt-api)), **Ask here** answers on the page. The site ships no model: Chrome downloads and manages it, once. The model is loaded only when you press Ask here, keeps the conversation for that topic, and is released after 3 idle minutes, when you switch topics or when you leave the page, so it uses no memory while you are just reading. Small models explain ideas well but can get arithmetic wrong, and the panel says so.
- Everywhere else (and whenever you prefer), **Open in Claude** or **Open in ChatGPT** opens that site in a new window placed beside this one, with the topic, a short part of the notes and your question already filled in.

The code is `assets/ask.js` (loaded after `app.js` on the four topic pages and every lesson); the settings (idle minutes, how much of the notes is sent) are at its top.

**Stuck?**: a floating button on the four topic pages and every lesson. The reader picks the part they're stuck on, the kind of problem (a step, a rule, more examples, a missing question type, the notes don't cover it, something looks wrong) and writes what's unclear. Then:

- **Explain it to me** opens the Ask panel on that part with the doubt as the question, and asks Chrome's built-in model at once when it's ready (otherwise the same Claude or ChatGPT buttons as Ask).
- **Report what's missing** drafts a short report for this repo: the part and its link, the reader's words and the questions they asked in the Ask panel on that part. When Chrome's built-in model is ready, it adds what the notes are missing and a suggested addition (marked as drafted by the model). The reader edits it and sends it as a pre-filled GitHub issue, the same way as **Send feedback**, or copies it.

The Ask panel also has a "Notes didn't cover this? Report what's missing" link that opens the same report. The code is `assets/doubt.js` (loaded after `ask.js`); it uses `window.AptAsk` from `ask.js` and `window.AptReport` from `app.js`.

`index.html` is a syllabus map: every topic against every exam, filterable, with "revised" ticks saved in the browser (localStorage).

Interactive bits: unit-digit finder, SI vs CI chart, alligation calculator, two-dice probability grid, clock-angle tool, day-of-week (odd days) calculator, shape transformation demo.

## Publish on GitHub Pages

1. Create a new public repository on GitHub, e.g. `aptitude-notebook`.
2. Upload everything in this folder (keep the `assets/` and `tools/` folders and the `.nojekyll` file):
   ```bash
   git init
   git add .
   git commit -m "Aptitude Notebook"
   git branch -M main
   git remote add origin https://github.com/<your-username>/aptitude-notebook.git
   git push -u origin main
   ```
   Or use **Add file → Upload files** on the GitHub website.
3. In the repo, go to **Settings → Pages**, set **Source** to *Deploy from a branch*, choose `main` and `/ (root)`, and save.
4. After a minute the site is live at `https://<your-username>.github.io/aptitude-notebook/`.

No build step is needed. Fonts and KaTeX (for formulas) load from public CDNs.

## Adding or editing topics

Each topic is one block on its page:

```html
<section class="topic" id="my-topic" data-exams="GATE,Placements,Bank,SSC,CAT">
  <h2>Topic name</h2>
  <ul class="fs"><li class="key">Highlighted formula \( a^2 + b^2 \)</li></ul>
  <p class="trick">A shortcut, written in red pen.</p>
  <p class="trap">A common mistake.</p>
  <details class="ex"><summary><span>Question</span></summary><div class="sol"><p>Answer</p></div></details>
</section>
```

Formulas use KaTeX: `\( … \)` inline, `$$ … $$` for display. The table of contents, search, exam tags and the "Mark as revised" box are added automatically.

To add a lesson, copy `learn/percentages.html`, set `<body data-lesson="<topic-id>">` to the topic's id, and write the parts as `<section class="part" id="...">` blocks.

After adding, renaming or moving topics or lessons, rebuild:

```bash
python3 tools/build_path.py    # study order: edit data/path.json first; reorders the topic pages, writes path.html and assets/path.js
python3 tools/build_pyq.py     # past-paper questions: edit data/pyq.json first; writes assets/pyq.js
python3 tools/build_index.py   # home-page map and lesson links
python3 tools/bump_assets.py   # last: versions the CSS and JS links so browsers fetch the new files
```

A new topic must be added to `data/path.json` (with its `needs`), or `build_path.py` stops with an error. To add a past-paper question, add an entry to `data/pyq.json` with the topic id; the format is described at the top of `tools/build_pyq.py`.

## Feedback

Every page has a **Send feedback** link in its footer. It opens a short form (something wrong, missing or unclear, an idea, what helped) that fills in a new issue on this repository, with the page and the section the reader was on. The issue opens on GitHub in a new tab, where the reader can edit it and press Submit; it needs a free GitHub account, and readers without one can copy the text instead. The site stores nothing and needs no keys. The code is at the end of `assets/app.js` (`window.AptReport` builds the issue links, `window.AptFeedback.open()` opens the form).

## Support

If these notes help you, you can [sponsor the project on GitHub](https://github.com/sponsors/SKM162). It keeps the site free and helps add new sections.
