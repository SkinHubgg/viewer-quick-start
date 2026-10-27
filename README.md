# SkinHub quick-start

A working CS2 skin picker in Next.js, built the way a marketplace would build one. Pick an item from
the real catalogue, set its float, place stickers and a charm, watch it render in 3D - and get an
**inspect link** out the other end that any other CS2 system already understands.

It uses both packages, as a customer uses them, with no private APIs:

| | what it answers | used here for |
|---|---|---|
| [`@skinhub/cdn`](https://github.com/SkinHubgg/skinhub-cdn) | **what exists** - 2,161 finishes, 11,788 stickers, 142 charms, and the inspect-link codec | the picker, the wear tiers, the link |
| [`@skinhub/viewer`](https://github.com/SkinHubgg/skinhub-viewer) | **what it looks like** - a React component over the 3D embed | the canvas in the middle |

Everything in this repository is MIT and meant to be copied. Take the whole thing, or take
`lib/item.ts` and delete the rest.

---

## Run it

```bash
git clone https://github.com/SkinHubgg/viewer-quick-start
cd viewer-quick-start
bun install
bun dev            # http://localhost:3100
```

That is the whole setup. **No configuration, no `.env`, no key, no account, no signup** - for the
catalogue or for the viewer. The 3D itself is not in the npm package: it is an embed on
`https://skinhub.gg` that the component drives over `postMessage`, and the package points there
already, so a production integration passes no `origin` at all.

`.env.example` holds two optional overrides - point the viewer at another origin while developing,
point the catalogue at another CDN. Both have working defaults and the app runs with no `.env.local`.

Both packages come straight from npm - `@skinhub/cdn@^0.4.0` and `@skinhub/viewer@^0.4.3`, which is
what `package.json` pins. Nothing is vendored, linked or pinned to a path, so what you install is
exactly what any other customer installs.

---

## The shape of it

One piece of state, `EditorItem`. Everything on screen derives from it.

```
        ┌──────────────────────────────────────────────┐
        │  EditorItem      lib/types.ts                │
        │  skin · float · seed · statTrak · nameTag    │
        │  stickers[5] · charm                         │
        └───────┬──────────────────────────────────────┘
      lib/item.ts
    toViewerItem()   ← the ONE function you write
                │
                ▼
        SkinViewerItem
                │                       │
                ▼                       ▼
        <SkinViewer item={…}/>    toInspectLink()      ← the package's
        the 3D, live               steam://…preview 0018…
                                        │
                                   POST /api/resolve
                                        │  readInspectUrl + resolveItem
                                        ▼
                                    EditorItem   ← the loop closes
```

**You write one function.** `toViewerItem` maps *your* row shape onto the component's props - nobody
can write that for you. Everything downstream of it is the packages':

| | |
|---|---|
| `toInspectLink(item)` | a viewer item → the masked `steam://…` string a user pastes into CS2 |
| `toPlacement(item)` | a viewer item → `@skinhub/cdn`'s `SkinPlacement`, when you want the **row** rather than the string - WeaponPaints columns, a diff against a link you hold |
| `fromInspectLink(link)` | a masked link → a viewer item, or `null` if it does not decode |

`lib/item.ts` used to carry ~40 lines reimplementing `toPlacement` against the placement API. It
does not any more - that is the difference between an SDK and a docs snippet.

| file | what it teaches |
|---|---|
| **`lib/item.ts`** | **the bridge** - and how short it is now. If you read one file, read this one |
| `components/SkinPickerDialog.tsx` | the modal picker over the real catalogue - category → weapon → finish, plus search |
| `components/StickerPanel.tsx` | five slots, each with position, rotation and wear |
| `components/CharmPanel.tsx` | the charm, its seed, and its three-axis placement |
| `components/ItemPanel.tsx` | float against the kit's own range, the wear tier, StatTrak, the name plate |
| `components/ViewerSettingsPanel.tsx` | bloom, lighting vs background, and which interactions are on |
| `components/InspectLinkPanel.tsx` | the link out, and a link back in |
| `components/Studio.tsx` | all of it wired together - and the three things that would silently ruin it |
| `app/api/**` | `@skinhub/cdn` on the server. **Read `lib/catalog.ts` before you fetch the CDN from a browser** |

---

## Things that will cost you an afternoon

Each of these is measured against the current export, and each is handled somewhere in this repo.

**The CDN sends no CORS headers.** A browser `fetch()` for `data/skins.json` is blocked, and it fails
as a CORS error rather than a status code - so you cannot catch it and fall back either. Fetch it on
the server, or proxy it same-origin and pass the package a relative origin (`{ origin: '/skins-cdn' }`
is a supported value). The files are 4.4 MB and 5.7 MB, so you wanted a server route anyway.
→ `lib/catalog.ts`

**`skin.weapon.id` is an `sfui_wpnhud_*` alias on all 20 vanilla knives.** The lookups return the
exporter's row untouched, so the alias survives - and a renderer keyed off it looks for a model that
does not exist. Use `weaponOf(skins, skin).id`, and pass it the *full* list, not an already-filtered
one. → `lib/skin-option.ts`

**`skin.souvenir` does not mean a Souvenir version exists.** It is `true` on 1,456 of 2,161 rows,
including `M4A4 | Howl`; 698 rows claim both `stattrak` and `souvenir`, which no real item is. Use
`canBeSouvenir`, which derives it from the drop source (319 rows). → `lib/skin-option.ts`

**55 rows have no `wears` key at all.** 20 vanilla knives and 35 vanilla guns. `skin.wears.length`
throws on them - the single most likely crash in code written against the raw type. Use `wearsOf`,
`floatRangeOf` and `paintIndexOf`. → `lib/skin-option.ts`

**Not every finish runs 0..1.** Each kit declares its own range and the renderer *clamps* into it, so
a 0..1 slider on a kit that stops at 0.4 has a dead half and shows a number the item can never have.
→ `components/ItemPanel.tsx`

**Ids are decimal strings; the wire carries `uint32`.** `sticker.id === placement.sticker_id` matches
nothing without a `Number()`, and the symptom looks like an item with no stickers rather than a bug.
→ `app/api/stickers/route.ts`

**Your table is the game's shape and the props are not.** A CS2-shaped row keeps all six holders in
one place (five stickers *and* the keychain), stores `-1` for "no StatTrak" where the prop wants
`false`, and carries columns the viewer has never heard of - a name, an image, a price. Split it on
the way in: array position is the slot and `null` is an empty one; `statTrak` is `number | false`
rather than a boolean plus a count, because `0` is a real, freshly-minted counter; and the columns the
package does not know about are exactly the ones `onChange` will blank if you assign instead of merge.
→ `app/api/resolve/route.ts` does this whole mapping from an inspect link; `lib/types.ts` is the shape
it lands in.

**`onChange` hands back a complete item with no names in it.** The frame has never seen
`stickers.json`; it knows slot 2 holds sticker 4622 and where it was dragged to. `setItem(changed)`
would blank every name and image in your own UI - merge instead. → `applyViewerChange` in `lib/item.ts`

**Do not put a `key` on `<SkinViewer>`.** `key={skin.id}` looks like idiomatic React and would remount
the iframe on every change - a full document load, a dropped GL context, every shader recompiled. The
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

- picked a **vanilla Karambit** - 35 finishes offered, resolves to `weapon_bayonet`-style item ids with
  no `sfui_` alias leaking through
- set a float, landed **Field-Tested**, tier window `0.15 – 0.38`
- placed **Sticker | Crown (Foil)** in slot 0, nudged its rotation and offset
- placed **Charm | 8 Ball IGL**, changed its seed and its Z offset
- read the produced inspect link, replaced the item with an AWP, pasted the link back - and got the
  **same item, same metadata, and a byte-identical link**

The codec round trip is exact because every value is quantised to the wire's own precision on the way
in. `paintwear` is a protobuf `float`: hand the encoder `0.154` without that and a decode returns
`0.15399999916553497`.

---

## Not covered here

Honest list. Agents, gloves-on-hands and the `hands` / `agent` views are wired up in
`components/Studio.tsx`, but this example does not build pickers for the operator or their gloves -
`settings`, `agent` and `gloves` are props, and the pattern is the same as the skin picker.

**A weapon is one of five things the viewer can show, and this app only builds the weapon.** The other
four are each a prop of their own, and the prop is the whole integration:

```tsx
<SkinViewer sticker={{ id: 37, wear: 0.2 }} />   // the real holo/foil shader, not your flat icon
<SkinViewer charm={{ id: 5 }} />                 // the charm, off the gun
<SkinViewer collectible={{ id: 874 }} />         // a pin, coin, medal or trophy
<SkinViewer operator={{ id: 4613 }} />           // an agent alone - `agent` is who *holds* a weapon
```

Exactly one subject prop may be passed; two, or none, is a type error. The ids are catalogue ids: this
app already fetches `stickers.json` and `keychains.json`, and `fetchCollectibles` / `fetchAgents` in
`@skinhub/cdn` cover the other two. Note the spelling - a standalone `charm` takes `pattern`, while
`item.charm` calls the same number `seed`, because on a weapon `seed` is already the paint's. Nothing
else is configurable (a collectible has no second field at all), so four more pickers here would add
files and teach nothing these four lines do not.

There is no server-rendered fallback image and no `capture()`; the viewer is WebGL, and thumbnails for
a listing grid are a separate service that does not exist yet.
