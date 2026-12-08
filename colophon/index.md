# Colophon

Source: https://cengizhandemiir.github.io/colophon/

Static HTML, one stylesheet and a few small scripts. No build step, no cookies and nothing loaded from another site.

## Layout

A sticky header, wide bands with a label column on the home page, and a single column for the text with a table of contents beside each write-up on wide screens.

## Type

Headings and text are set in Archivo, a variable grotesque whose width axis lets the big headings run condensed. Labels and code are in IBM Plex Mono. Both are under the [SIL Open Font License](https://cengizhandemiir.github.io/assets/fonts/OFL.txt) and served from this site, cut down to Latin and Latin Extended so Turkish letters work. Tables and figures use tabular numerals so columns line up.

## Colour

Off-white in light mode and near-black in dark mode, grey for “before” and one safety-orange accent for “after”, for links and for the robot. The theme follows the system unless you pick one in the header. The choice stays in this browser’s local storage and goes nowhere else.

## Motion

Headings rise word by word, sections fade in as they scroll into view, and pages cross-fade with the browser’s view transitions. The intro plays once per visit. With reduced motion turned on, everything is simply there.

## The workshop

The home page opens on a small 3D workshop built with [three.js](https://threejs.org): a robot drives between four stations, one for each stage of my path so far. Everything in it is made in code, with no models or textures. It loads only with WebGL 2, without reduced motion and without data saver. The button under the intro switches to a plain list, and the site remembers that choice. three.js is under the [MIT licence](https://cengizhandemiir.github.io/assets/vendor/three-LICENSE.txt).

## Figures

The charts in the write-ups are HTML and CSS: a row per measurement, a dot or bar positioned with a percentage. The log-scale positions are computed once with a short script and written into the page. The agent run on the home page is an SVG sequence diagram drawn from the list of steps beside it; the list is the content and reads the same without JavaScript. There is no chart library and no image to go out of date.

## JavaScript

One small script sets the theme, opens the menu on narrow screens, runs the reveals and marks the current heading in the table of contents. The agent run, the workshop and three.js load only on the home page. Without JavaScript every page reads the same, in the system’s theme.

## For readers and programs

Every page has a Markdown copy at `index.md` in the same folder, listed in [`/llms.txt`](https://cengizhandemiir.github.io/llms.txt). Notes are also in an [RSS feed](https://cengizhandemiir.github.io/feed.xml).

## Hosting

GitHub Pages serves the repository [cengizhandemiir.github.io](https://github.com/cengizhandemiir/cengizhandemiir.github.io) as it is.
