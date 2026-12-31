# pratikaman.com

My resume. Plain HTML, CSS and a little JavaScript, served by GitHub Pages from `main`.

## Versions

Each design has its own branch, so any of them can come back.

| Branch | Look |
| --- | --- |
| `v4` | Pen on paper, drawn with [drawably](https://www.drawably.dev/) |
| `v3` | Green terminal, with the vibes list |
| `v2`, `v1`, `bash_themed` | Earlier ones from 2024 |

To put one back, for example `v3`:

```
git checkout origin/v3 -- index.html style.css
git commit -m "Go back to v3"
git push
```

To return to the pen version, do the same with `origin/v4`. The site updates in about a minute.

Apps added after a switch only exist in the version that was live at the time, so copy them over if you switch.

## Adding an app to the vibes list

Copy an `<li>` in `index.html`, change the words, and put an SVG path on a 64 by 64 square in `data-draw`. The pen redraws it by hand. Without one, the app gets a scribble. Then update "37 files" near the top.

## Doodling

On a tablet, or anywhere a stylus is detected, a "Doodle" button appears. With it on, the pen draws on the page and fingers still scroll. Doodles are kept in the visitor's own browser (`localStorage`) and are never sent anywhere.

## Credits

Strokes and font by [drawably](https://github.com/danielwh2/drawably) (MIT). I added a few missing characters to the font.
