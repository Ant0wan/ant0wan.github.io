# antoinebarthelemy.com

Interesting things I found, mostly about science: diving, caving, sailing and
freediving; mathematics,
chemistry, biology, geology, computer science and literature.

A static site served by GitHub Pages. Plain HTML, CSS and JavaScript: no build
step, no framework, no dependencies (except `marked` and `highlight.js` from a
CDN on the cheatsheets page). Every figure is computed in the browser.

## Run locally

Open any `.html` file directly, or serve the folder:

```sh
python3 -m http.server 8000   # then http://localhost:8000
```

## Site map

```
Home (index.html)
├── Explore
│   ├── Diving
│   │   ├── Physics of Diving: ppo2, volumes, oxygen-chart
│   │   └── GUE (plan-a-dive): standard-gases, gas-cost, course-cost
│   ├── Caving
│   ├── Sailing
│   └── Freediving
├── Understand
│   ├── Mathematics: sigfigs
│   ├── Chemistry: periodic-table → element?z=…, compounds
│   ├── Biology
│   ├── Geology
│   │   ├── Mineralogy: minerals
│   │   ├── Stratigraphy: chronostrat
│   │   └── Paleontology: morphospace
│   ├── Computer Science: cheatsheets
│   ├── Literature: books
│   └── Physics (hidden for now)
└── (not linked yet: about-me, diver-profile)
```

## Layout

Pages stay at the root so their URLs never change. Everything they load lives in `assets/`.

```
*.html                 one file per page
favicon.ico, CNAME     must stay at the root for GitHub Pages
assets/
  css/
    site.css           shared styles and theme colours
    periodic.css       element cells (periodic table, element pages)
    pages/<page>.css   styles of a single page
  js/
    core/site.js       theme toggle and chart colour helpers, loaded by every page
    lib/               shared code (hydrogen.js: atomic orbitals)
    data/              data sets: elements, compounds, minerals, ICS chart
    bg/                faint animated backgrounds
    pages/<page>.js    the script of a single page (index.js: the 3D site map)
  img/
```

**Rule:** `assets/js/pages/X.js` and `assets/css/pages/X.css` belong to `X.html`
and nothing else. Anything used by two pages goes in `lib/`, `data/` or `bg/`.

## Backgrounds

Each section has its own faint animated background in `assets/js/bg/`:

| Script            | Used on                          | Debug        |
|-------------------|----------------------------------|--------------|
| `fish.js`         | home, Explore, Understand, Diving, Caving, Sailing, Freediving, Biology | `?fish=debug` |
| `math.js`         | Mathematics, sigfigs             | `?math=debug` |
| `orbitals.js`     | Chemistry, compounds             | `?orbitals=debug` |
| `geo-section.js`  | Geology, mineralogy, minerals, stratigraphy, chronostrat | `?section=debug` |
| `tree-of-life.js` | Paleontology, morphospace        | `?tree=debug` |
| `cs.js`           | Computer Science, cheatsheets, About me | `?cs=debug` |
| `book-pages.js`   | Literature, books                | `?pages=debug` |
| `physics.js`      | Physics                          | `?physics=debug` |

Add the debug parameter to a page URL to see its background clearly. A subsection
uses its parent's background; when none is chosen, use the fish. The periodic
table and element pages have no background.

## Theme

Light and dark. A small inline script in each page's `<head>` sets the theme
before the first paint (no flash), from `?theme=`, `localStorage`, `window.name`
or the OS preference, in that order. `assets/js/core/site.js` handles the toggle,
carries the theme across links (so it also works over `file://`), and gives
canvas charts the theme colours through `themeColors()`.

## Adding a page

1. Copy a page of the same section, keep its `<head>` and footer.
2. Put its script in `assets/js/pages/<page>.js` and its styles in
   `assets/css/pages/<page>.css`.
3. Link it from its parent's table of contents, set the `pager` links, and add
   it to the site map in `assets/js/pages/index.js`.
4. In a bibliography, order the books from beginner to in-depth.
