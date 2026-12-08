# cengizhandemiir.github.io

Personal site of Cengizhan Demir, software engineer in Istanbul. Live at https://cengizhandemiir.github.io.

Plain HTML, one stylesheet and a few small scripts, served by GitHub Pages as they are. No framework, no build step.

## Run locally

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173.

## After editing a page

```bash
python3 scripts/twins.py
```

This rewrites every `index.md` next to its `index.html`, plus `llms.txt`, `feed.xml` and `sitemap.xml`. Commit them with the page.

## Layout

- `index.html`, `tr/index.html`: home, in English and Turkish: the 3D workshop, selected work, the agent run, about and notes
- `about/`, `tr/hakkimda/`: the longer story, in English and Turkish
- `work/<slug>/`: write-ups with figures and a table of contents; `work/index.html` lists them
- `notes/<slug>/`: short notes; `notes/index.html` lists them, `feed.xml` carries them
- `cv/`, `now/`, `uses/`, `colophon/`, `404.html`
- `assets/css/site.css`: the whole design, light and dark; `assets/css/workshop.css` loads with the workshop
- `assets/js/site.js`: theme, menu, reveals, view-transition names, the workshop switch and the table of contents highlight
- `assets/js/trace.js`: the agent-run player; `assets/js/workshop.js`: the 3D workshop
- `assets/vendor/three.min.js`: three.js 0.187.0 as one ES module, MIT licence beside it
- `assets/fonts/`: Archivo (variable, normal and italic) and IBM Plex Mono, Latin and Latin Extended subsets; an Inter 600 subset for the heybooster wordmark
- `assets/img/`: portrait, icons and the social image

## Design

- A sticky header; home bands have a 13rem label column. Article text column of 44rem, with a table of contents beside write-ups from 70rem up.
- Archivo for headings and text (display headings at 70–80% width, weight 800–820), IBM Plex Mono for labels and code.
- Colours are `light-dark()` pairs on `:root`, so one set of variables covers both themes. `data-theme` on `<html>` forces light or dark; an inline script in `<head>` applies the stored choice before the first paint. One accent, safety orange (`--accent`, `--accent-ink`).
- Grey (`--before`) for the old value, the accent (`--after`, also links) for the new one.
- Motion tokens on `:root`: `--ease-out`, `--ease-in-out`, `--dur-*`, `--stagger`, `--rise`. `[data-reveal]` fades up, `[data-split]` reveals word by word, both once, via IntersectionObserver; `prefers-reduced-motion` turns them off.
- The workshop starts only with WebGL 2, without reduced motion and without data saver; `localStorage.ws = "classic"` keeps the plain list. Its content comes from the `#ws-data` JSON in the page.
- The agent run is an `<ol class="trace-steps">` whose items carry `data-at`, `data-from`, `data-to` and `data-label`; `trace.js` draws the lanes from them.
- Charts are HTML and CSS: dot plots (`.dp`), unit charts (`.units`), waterfalls (`.wf-row`) and before/after tables (`td.b`, `td.a`). Positions are percentages set with custom properties (`--l`, `--r`, `--p`, `--s`, `--w`); log-scale positions are `(log10(v) − log10(min)) / (log10(max) − log10(min)) × 100`.

## Licences

The fonts are under the SIL Open Font License 1.1, see `assets/fonts/OFL.txt`. three.js is under the MIT licence, see `assets/vendor/three-LICENSE.txt`. Text and images are © Cengizhan Demir.
