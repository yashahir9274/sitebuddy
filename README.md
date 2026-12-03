# SiteBuddy

A little mascot for any website that **notices what happens on the page**. It frowns at form errors, cheers when someone adds to cart, naps when nobody's around, and puts on sunglasses in dark mode.

- **One script tag.** No npm, no React, no build step. Works on WordPress, Shopify, Webflow, Wix and plain HTML.
- **Free builder, no API key.** Design yours at the website, match your brand colour, copy one line.
- **Small.** Pure SVG, no images to download. Under 10 KB gzipped.
- **Polite.** Respects `prefers-reduced-motion`, works with a keyboard, has a hide button, and talks through an `aria-live` region.

## Install

Paste before `</body>`:

```html
<script src="https://cdn.jsdelivr.net/gh/yashahir9274/sitebuddy@main/src/sitebuddy.js"
  data-shape="cat" data-color="#F7A8C4"
  data-greeting="Hi there!"></script>
```

Or make your own in the builder (`builder.html`) and copy the tag it gives you.

## Use your own face

In the builder, choose **My face**. There are two ways to make it:

- **Selfie (free).** The webcam takes 12 quick photos: straight, left, right, up, down, happy, worried, eyes closed, surprised, confused, sad and waving. The photos never leave the browser.
- **AI from one photo.** Upload one photo. The builder uses *your own* OpenAI API key to draw you as a mascot (cartoon, 3D clay, pixel or flat) in all 12 poses. The key and photo go straight from your browser to `api.openai.com`; SiteBuddy has no server and never sees them. OpenAI bills you for the 12 images.

Then download the face image (a 4 × 3 grid of 256 px faces), upload it to your site, and use its link:

```html
<script src="https://cdn.jsdelivr.net/gh/yashahir9274/sitebuddy@main/src/sitebuddy.js"
  data-name="Sam" data-sprite="https://yoursite.com/uploads/sitebuddy-face.png"></script>
```

The face turns toward the cursor, blinks, and switches expression for every reaction below. You can also make the image yourself: 12 square frames in this order, left to right, top to bottom: `center left right up down happy worried sleep poke confused sad wave`.

## What it notices

| On your page | The buddy |
| --- | --- |
| A form field fails validation | Looks worried and asks the visitor to check the form |
| A form is submitted | Hops and throws confetti |
| A click on Add to cart (Shopify, WooCommerce, or any `data-buddy="celebrate"`) | Celebrates; set `data-buddy-say` on the button for a custom line |
| No activity for 30 seconds | Falls asleep, wakes on any movement |
| The cursor heads for the browser tabs | Shows your `exitMessage` once |
| The visitor comes back from another tab | Says welcome back |
| The page title contains "404" or "not found" | Looks confused and links home |
| The page is dark | Wears sunglasses |
| The visitor scrolls to the bottom | Waves |
| Someone clicks it | Squishes and says the next line from `tips` |

## Options

Set any of these as `data-*` attributes (`exitMessage` becomes `data-exit-message`), or as `window.SiteBuddyConfig = {...}` before the script.

| Option | Default | Values |
| --- | --- | --- |
| `name` | `Buddy` | Used in the accessible label |
| `shape` | `round` | `round` `square` `cat` `ghost` `bot` |
| `color` | `#FFC93C` | Any hex colour |
| `eyes` | `big` | `big` `oval` `dot` |
| `hat` | `none` | `none` `cap` `crown` `party` `beanie` |
| `extra` | `blush` | `none` `blush` `glasses` `bowtie` |
| `size` | `120` | Width in pixels |
| `position` | `bottom-right` | `bottom-right` `bottom-left` `inline` |
| `target` | | Selector to mount into when `position` is `inline` |
| `idle` | `30000` | Milliseconds before it sleeps, `0` to never sleep |
| `greeting` | | Said once on load |
| `exitMessage` | | Said once when a visitor is leaving |
| `tips` | | Lines for clicks, separated by `\|` |
| `darkMode` | `auto` | `auto` `on` `off` |
| `notFound` | `auto` | `auto` `true` `false` |
| `homeUrl` | `/` | Link shown on 404 pages |
| `sprite` | | Link to a face image from the builder; replaces the drawn character |
| `events` | `true` | `false` for a mascot that only watches the cursor |
| `dismissible` | `true` | Shows a hide button (remembered for the browser session) |

Add `data-manual` to load the script without creating a buddy.

## JavaScript API

```js
const buddy = SiteBuddy.main;            // the one made from the script tag
buddy.say('Free shipping over $50');     // speech bubble
buddy.react('happy');                    // happy | worried | sleep | wave | confused | poke | sad | idle
buddy.pointAt('#signup', 'Start here');  // looks at and outlines an element
buddy.set({ color: '#7BE0A8', hat: 'crown' });
buddy.hide(); buddy.show();

// From anywhere, no reference needed:
window.dispatchEvent(new CustomEvent('sitebuddy', { detail: { mood: 'happy', say: 'Order placed!' } }));

// Your own extra buddy:
SiteBuddy.create({ shape: 'bot', position: 'inline', target: '#hero', size: 200 });
```

## Run the site locally

It's static files. From this folder:

```
npx serve .
```

Then open `index.html` (landing page and live demo) or `builder.html` (the mascot builder).

## Ads

The grey "Ad space" boxes on the landing page and builder are where ad code goes. The widget itself never shows ads.

## License

MIT
