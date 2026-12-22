# Low Water Coffee Roasters photo credits

Credits pending. Source URLs, photographers and licenses will be filled in during the final polish pass.

| Slot | File | What it shows | Source URL | Photographer | License |
| --- | --- | --- | --- | --- | --- |
| Hero | `images/src/hero.jpg` | A pour-over with a gooseneck kettle, outdoors among pine trees | Credits pending | Credits pending | Credits pending |
| Café | `images/src/cafe.jpg` | A roaster writing on a clipboard beside a coffee roaster | Credits pending | Credits pending | Credits pending |
| Product: Crossing | `images/src/crossing.png` | A tan 12 oz Low Water bag, Crossing label | Supplied by Swire Studio | Credits pending | Credits pending |
| Product: Clear Fork | `images/src/clearfork.png` | A periwinkle 12 oz Low Water bag, Clear Fork label | Supplied by Swire Studio | Credits pending | Credits pending |
| Product: Slow Water | `images/src/slowwater.png` | A peach 12 oz Low Water bag, Slow Water label | Supplied by Swire Studio | Credits pending | Credits pending |

## Image outputs

`python3 tools/process-photos.py coffee` builds these from the originals in `images/src/` (git-ignored for new local files and left out of the deploy). JPG is quality 80; WebP starts at quality 80 and steps down only if it would be larger than its JPG.

| Output | Crop | Widths |
| --- | --- | --- |
| `hero` | 4:5, phones and desktop | 400, 800, 1120 |
| `hero-wide` | 16:10, 600 to 1023px | 760, 1200, 1900 |
| `cafe` | 5:4 | 480, 800, 1200, 1600 |
| `crossing`, `clearfork`, `slowwater` | 4:5, product cards | 400, 800, 1120 |

The site icon (`images/favicon.svg`) is drawn for this concept and is not a stock asset.
