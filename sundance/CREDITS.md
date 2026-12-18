# Sundance Roofing Co. photo credits

## Status: photos still needed

No stock photos are in the site yet. The build environment could reach the Unsplash image CDN, but unsplash.com itself sits behind a bot check, and Pexels refused the connection. Without the photo pages there was no way to confirm each photographer and license. So every picture slot keeps the styled placeholder from the design for now.

| Slot | Shot needed | Crop | Output widths |
| --- | --- | --- | --- |
| Hero | A roofer inspecting shingles on a residential roof, ideally a close, natural working shot | 4:5 portrait | 400, 760, 1380 |
| Materials, card 1 | Architectural (laminated, dimensional) asphalt shingles, close enough to see the layered tabs | 16:10 | 400, 800, 1240 |
| Materials, card 2 | Impact-resistant (Class 4) shingles. Sits on a dark card, so a moodier or darker shot fits best | 16:10 | 400, 800, 1240 |
| Materials, card 3 | A standing seam metal roof, with the raised seams clearly visible | 16:10 | 400, 800, 1240 |

### Candidates found by web search (not yet reviewed)

These came from search results only. Nobody has opened the pages to check the image, the photographer or the license, so confirm all three before you use them.

- Standing seam: "White dormer window on a standing seam metal roof" by Meg (@megindoors), https://unsplash.com/photos/szK65IvJ5OQ
- Shingles: "Closeup photo of gray roof shingles" by Koushik Chowdavarapu, https://unsplash.com/photos/closeup-photo-of-gray-roof-shingles-U5oLpyexNdQ
- Hero: try the Unsplash searches "roof inspection", "roofer" and "roofing contractor". Skip anything marked Unsplash+, since those photos are not free under the Unsplash License.

## Adding the photos

1. Download the originals into `sundance/images/src/` (this folder is git-ignored) as `hero.jpg`, `architectural.jpg`, `class4.jpg` and `metal.jpg`.
2. From the repo root, run `python3 tools/process-photos.py`. It center-crops each photo to its slot's ratio and writes WebP (quality 80) and JPG files at every output width.
3. In `sundance/index.html`, put a `<picture>` inside each `data-picture-slot` element, replacing the placeholder text. The slot CSS already handles the fit.

Hero:

```html
<picture>
  <source type="image/webp" srcset="images/hero-400.webp 400w, images/hero-760.webp 760w, images/hero-1380.webp 1380w" sizes="(min-width: 1036px) 380px, (min-width: 768px) calc(100vw - 80px), calc(100vw - 40px)">
  <img src="images/hero-760.jpg" srcset="images/hero-400.jpg 400w, images/hero-760.jpg 760w, images/hero-1380.jpg 1380w" sizes="(min-width: 1036px) 380px, (min-width: 768px) calc(100vw - 80px), calc(100vw - 40px)" width="760" height="950" alt="DESCRIBE THE PHOTO" fetchpriority="high">
</picture>
```

Material cards (swap `architectural` for `class4` or `metal`):

```html
<picture>
  <source type="image/webp" srcset="images/architectural-400.webp 400w, images/architectural-800.webp 800w, images/architectural-1240.webp 1240w" sizes="(min-width: 960px) 373px, (min-width: 660px) 50vw, 100vw">
  <img src="images/architectural-800.jpg" srcset="images/architectural-400.jpg 400w, images/architectural-800.jpg 800w, images/architectural-1240.jpg 1240w" sizes="(min-width: 960px) 373px, (min-width: 660px) 50vw, 100vw" width="800" height="500" alt="DESCRIBE THE PHOTO" loading="lazy" decoding="async">
</picture>
```

Write alt text that describes what is in each photo, for example "A roofer kneeling on a shingle roof, checking a hail-damaged tab".

4. Fill in the table below for each photo.

## Credits

| Slot | Source URL | Photographer | License |
| --- | --- | --- | --- |
| Hero | | | |
| Architectural shingle | | | |
| Class 4 impact-resistant | | | |
| Standing seam metal | | | |

The site icon (`images/favicon.svg`) is drawn from the logo mark in the design file.
