# swire-concepts
Concept websites by Swire Studio. Fictional brands, built as real, working sites to show design and development work.

## Sites

| Folder | Brand | Domain | Status |
| --- | --- | --- | --- |
| `sundance/` | Sundance Roofing Co. | roofing.swirestudio.com | Built, photo credits pending, two photos to be replaced (see `sundance/CREDITS.md`) |
| `coffee/` | Low Water Coffee Roasters | coffee.swirestudio.com | Built, photo credits pending (see `coffee/CREDITS.md`) |

Each site is plain HTML, CSS and vanilla JS. No framework, no build step. The approved designs live in `design-reference/`.

## Local development

Serve the repo root with any static server:

```bash
npx serve -l 5173 .
```

Then open http://localhost:5173/sundance/ or http://localhost:5173/coffee/ (the landing page is at http://localhost:5173/landing/).

Each site has a check script (screenshots, its interactions driven by keyboard, hand-calculated price cases, console errors). With the server running:

```bash
cd tools && npm install && cd .. && node tools/check-sundance.js && node tools/check-coffee.js
```

Both sites collapse the section links behind a menu button where the full nav no longer fits on one line: below 1160px on Sundance and below 640px on Low Water. The booking and phone actions (Sundance) and the Bag button (Low Water) stay in the header; on Sundance they share one row with the logo and menu button from 790px, and below that move to their own bar above the logo and menu button. On Sundance the logo is on the left and the menu button on the right at every width, and Tab follows the header left to right and top to bottom. A one-line script in each page head adds a `js` class, so without JavaScript the links stay in the header. Both check scripts run the shared menu checks in `tools/check-menu.js`, which also save `tools/screenshots/<site>-375-menu.png`.

Photos are cropped and encoded with `python3 tools/process-photos.py <site>`; see the script's header for details.

## Deploy

One Vercel project serves every site from `main`. In the project's Settings, Build and Deployment:

| Setting | Value |
| --- | --- |
| Framework Preset | Other |
| Root Directory | blank (the repo root) |
| Build Command | none (turn on Override and leave it empty) |
| Output Directory | `.` (the repo root; turn on Override) |
| Install Command | none (turn on Override and leave it empty) |

Because the whole repo root is the output, `.vercelignore` is an allowlist: it ignores everything at the root, then allows only `sundance/`, `coffee/`, `landing/` and `vercel.json`. Inside those folders it also drops every `*.md` file and both `images/src/` folders. So `tools/`, `design-reference/`, this README and the credits files are never served.

Under Settings, Domains, add both subdomains to the project:

- `roofing.swirestudio.com`
- `coffee.swirestudio.com`

Then add the DNS record Vercel shows for each one (a CNAME at the `swirestudio.com` DNS host). The project's own `*.vercel.app` address shows the landing page.

## Routing on Vercel

`vercel.json` maps each subdomain to its folder with host-based rewrites, listed in this order:

- `roofing.swirestudio.com/` serves `sundance/index.html`, and `roofing.swirestudio.com/*` serves `sundance/*`
- `coffee.swirestudio.com/` serves `coffee/index.html`, and `coffee.swirestudio.com/*` serves `coffee/*`
- `/` on any other host (such as `swire-concepts.vercel.app`) serves `landing/index.html`, a small page linking to each site

Each site needs its own rule for `/`. Vercel compiles `"/:path*"` to a pattern that matches `/styles.css` but not the bare `/`, so without it the subdomain root falls through to the landing rule. The `/` rules point at `index.html` so every destination is a real file.

Vercel checks for a real file before it applies rewrites. That is why the landing page lives in `landing/` and not in a root `index.html`: a root `index.html` would win over the rewrites on every host. It also means the `/sundance/` and `/coffee/` paths work on any host. Relative links in each site (`styles.css`, `main.js`, `images/...`) resolve against the subdomain root and go through the `/:path*` rule.

To add another site, build it in its own folder, allow that folder in `.vercelignore` (for example `!/example`), add both rules below to `rewrites` above the landing rule, add the host to the landing rule's `missing` list, and add the domain to the project under Settings, Domains:

```json
{
  "source": "/",
  "has": [{ "type": "host", "value": "example.swirestudio.com" }],
  "destination": "/example/index.html"
},
{
  "source": "/:path*",
  "has": [{ "type": "host", "value": "example.swirestudio.com" }],
  "destination": "/example/:path*"
}
```

`vercel dev` needs a Vercel login, and the domains only reach production, so check host routing on the live domains after a deploy. Every response also gets an `X-Robots-Tag: noindex` header, because these are concept sites and not real businesses.
