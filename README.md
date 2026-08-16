# SkinHub quick-start

A working CS2 skin picker in Next.js, built the way a marketplace would build one. Pick an item from
the real catalogue, set its float, place stickers and a charm, watch it render in 3D — and get an
**inspect link** out the other end that any other CS2 system already understands.

It uses both packages, as a customer uses them, with no private APIs:

| | what it answers | used here for |
|---|---|---|
| [`@skinhub/cdn`](https://github.com/SkinHubgg/skinhub-cdn) | **what exists** — 2,161 finishes, 11,788 stickers, 142 charms, and the inspect-link codec | the picker, the wear tiers, the link |
| [`@skinhub/viewer`](https://github.com/SkinHubgg/skinhub-viewer) | **what it looks like** — a React component over the 3D embed | the canvas in the middle |

Everything in this repository is MIT and meant to be copied. Take the whole thing, or take
`lib/item.ts` and delete the rest.

---

## Run it

```bash
bun install
bun dev            # http://localhost:3100
```

You also need somewhere serving the viewer's `/frame` page, because the 3D is not in the npm package —
it is an embed this component drives over `postMessage`. Set it in `.env.local`:

```bash
NEXT_PUBLIC_SKINHUB_ORIGIN=http://localhost:3000   # the default
```

> **`https://skinhub.gg/frame` is not live yet — it answers 404 today.** Until it is, point that
> variable at a SkinHub dev server. This is why the origin is a variable in `.env.example` and a prop
> on the component rather than a constant buried in a file.

The catalogue needs no key, no account and no signup. Neither does the viewer.

<details>
<summary><b>One temporary wrinkle: <code>vendor/skinhub-viewer</code></b></summary>

`@skinhub/cdn` installs from npm normally. `@skinhub/viewer` is **not published yet**, so a build of
it is vendored into `vendor/` and `package.json` points at that path — which keeps this repository
installable from a clean clone with nothing else checked out beside it.

The alternatives were each tried and each failed:

| | |
|---|---|
| `"@skinhub/viewer": "^0.1.0"` | `bun install` dies — `GET .../@skinhub%2fviewer - 404` |
| `"file:../viewer-package"` | only works on a machine that happens to have the sibling checkout |
| `"github:SkinHubgg/skinhub-viewer"` | the viewer repo gitignores `dist/` and has no `prepare` script, so a git install arrives with no build in it |

**When it is published this is a three-line change:** delete `vendor/`, delete
`scripts/vendor-viewer.mjs` and its `vendor:viewer` script entry, and set
`"@skinhub/viewer": "^0.1.0"`. Nothing else in the repository refers to any of it.

</details>

---

## The shape of it

One piece of state, `EditorItem`. Everything on screen derives from it.

```
        ┌──────────────────────────────────────────────┐
        │  EditorItem      lib/types.ts                │
        │  skin · float · seed · statTrak · nameTag    │
        │  stickers[5] · charm                         │
        └───────┬───────────────────────┬──────────────┘
      lib/item.ts                    lib/item.ts
    toViewerItem()                 toPlacement()
                │                       │
                ▼                       ▼
        <SkinViewer item={…}/>    buildInspectUrl()
        the 3D, live               steam://…preview 0018…
                                        │
                                   POST /api/resolve
                                        │  readInspectUrl + resolveItem
                                        ▼
                                    EditorItem   ← the loop closes
```

| file | what it teaches |
|---|---|
| **`lib/item.ts`** | **the bridge.** Editor state → viewer props, and editor state → inspect link. If you read one file, read this one |
| `components/SkinPickerDialog.tsx` | the modal picker over the real catalogue — category → weapon → finish, plus search |
| `components/StickerPanel.tsx` | five slots, each with position, rotation and wear |
| `components/CharmPanel.tsx` | the charm, its seed, and its three-axis placement |
| `components/ItemPanel.tsx` | float against the kit's own range, the wear tier, StatTrak, the name plate |
| `components/ViewerSettingsPanel.tsx` | bloom, lighting vs background, and which interactions are on |
| `components/InspectLinkPanel.tsx` | the link out, and a link back in |
| `components/Studio.tsx` | all of it wired together — and the three things that would silently ruin it |
| `app/api/**` | `@skinhub/cdn` on the server. **Read `lib/catalog.ts` before you fetch the CDN from a browser** |

---

## Things that will cost you an afternoon

Each of these is measured against the current export, and each is handled somewhere in this repo.

**The CDN sends no CORS headers.** A browser `fetch()` for `data/skins.json` is blocked, and it fails
as a CORS error rather than a status code — so you cannot catch it and fall back either. Fetch it on
the server, or proxy it same-origin and pass the package a relative origin (`{ origin: '/skins-cdn' }`
is a supported value). The files are 4.4 MB and 5.7 MB, so you wanted a server route anyway.
→ `lib/catalog.ts`

**`skin.weapon.id` is an `sfui_wpnhud_*` alias on all 20 vanilla knives.** The lookups return the
exporter's row untouched, so the alias survives — and a renderer keyed off it looks for a model that
does not exist. Use `weaponOf(skins, skin).id`, and pass it the *full* list, not an already-filtered
one. → `lib/skin-option.ts`

**`skin.souvenir` does not mean a Souvenir version exists.** It is `true` on 1,456 of 2,161 rows,
including `M4A4 | Howl`; 698 rows claim both `stattrak` and `souvenir`, which no real item is. Use
`canBeSouvenir`, which derives it from the drop source (319 rows). → `lib/skin-option.ts`

**55 rows have no `wears` key at all.** 20 vanilla knives and 35 vanilla guns. `skin.wears.length`
throws on them — the single most likely crash in code written against the raw type. Use `wearsOf`,
`floatRangeOf` and `paintIndexOf`. → `lib/skin-option.ts`

**Not every finish runs 0..1.** Each kit declares its own range and the renderer *clamps* into it, so
a 0..1 slider on a kit that stops at 0.4 has a dead half and shows a number the item can never have.
→ `components/ItemPanel.tsx`

**Ids are decimal strings; the wire carries `uint32`.** `sticker.id === placement.sticker_id` matches
nothing without a `Number()`, and the symptom looks like an item with no stickers rather than a bug.
→ `app/api/stickers/route.ts`

**`onChange` hands back a complete item with no names in it.** The frame has never seen
`stickers.json`; it knows slot 2 holds sticker 4622 and where it was dragged to. `setItem(changed)`
would blank every name and image in your own UI — merge instead. → `applyViewerChange` in `lib/item.ts`

**Do not put a `key` on `<SkinViewer>`.** `key={skin.id}` looks like idiomatic React and would remount
the iframe on every change — a full document load, a dropped GL context, every shader recompiled. The
frame already covers itself on an identity change. → `components/Studio.tsx`

**`onReady` is not "the picture is on screen".** It means *stopped loading*, it fires again after every
identity change, and it fires after a *failed* load too. It can also arrive before the frame's own
loading cover has finished animating away, so a host that swaps its skeleton on `ready` flashes the
frame's card underneath. This example passes no `loading` node and lets the frame's own cover do the
work. → `components/Studio.tsx`

**Only masked inspect links carry item data.** The `S…A…D…` inventory and market form carries three
ids and nothing else; resolving one needed a Game Coordinator round trip Valve has shut down. Check
`isLegacyInspectUrl` before decoding so the user gets an explanation instead of a parse error.
→ `app/api/resolve/route.ts`

---

## Verified

Driven end to end with Playwright against the real catalogue:

- picked a **vanilla Karambit** — 35 finishes offered, resolves to `weapon_bayonet`-style item ids with
  no `sfui_` alias leaking through
- set a float, landed **Field-Tested**, tier window `0.15 – 0.38`
- placed **Sticker | Crown (Foil)** in slot 0, nudged its rotation and offset
- placed **Charm | 8 Ball IGL**, changed its seed and its Z offset
- read the produced inspect link, replaced the item with an AWP, pasted the link back — and got the
  **same item, same metadata, and a byte-identical link**

The codec round trip is exact because every value is quantised to the wire's own precision on the way
in. `paintwear` is a protobuf `float`: hand the encoder `0.154` without that and a decode returns
`0.15399999916553497`.

---

## Not covered here

Honest list. Agents, gloves-on-hands and the `hands` / `agent` views are wired up in
`components/Studio.tsx`, but this example does not build pickers for the operator or their gloves —
`settings`, `agent` and `gloves` are props, and the pattern is the same as the skin picker.

There is no server-rendered fallback image and no `capture()`; the viewer is WebGL, and thumbnails for
a listing grid are a separate service that does not exist yet.
