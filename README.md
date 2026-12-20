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

`vercel.json` maps each subdomain to its folder with a host-based rewrite:

- `roofing.swirestudio.com/*` serves `sundance/*`
- `coffee.swirestudio.com/*` serves `coffee/*`
- any other host at `/` serves `landing/`, a small page linking to each site

Vercel checks for a real file before it applies rewrites. That is why the landing page lives in `landing/` and not in a root `index.html`: a root `index.html` would win over the rewrite, and `roofing.swirestudio.com/` would show the landing page.

To add another site, build it in its own folder, allow that folder in `.vercelignore` (for example `!/example`), then add a rule like the coffee one to `rewrites`, above the `"/"` fallback, and add the domain to the project under Settings, Domains:

```json
{
  "source": "/:path*",
  "has": [{ "type": "host", "value": "example.swirestudio.com" }],
  "destination": "/example/:path*"
}
```

Host conditions do not run under `vercel dev`, so test routing on a preview deployment with the real domains attached. Every response also gets an `X-Robots-Tag: noindex` header, because these are concept sites and not real businesses.
