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

After adding or renaming topics, refresh the home-page map:

```bash
python3 tools/build_index.py
```

## Support

If these notes help you, you can [sponsor the project on GitHub](https://github.com/sponsors/SKM162). It keeps the site free and helps add new sections.
