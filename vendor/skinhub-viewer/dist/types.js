/**
 * *** `@skinhub/viewer` - THE PUBLIC PROP CONTRACT. ***
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** WHAT THIS PACKAGE IS, AND THE ONE SENTENCE THAT DECIDES EVERY QUESTION BELOW. ***
 *
 * The renderer is a page on our origin (`/frame`). This package renders an `<iframe>` at it and
 * speaks its message protocol. Owner, 2026-08-15: *"the package is just a lightweight helper that
 * translates the postMessages thing to actual props and state that the user can control."*
 *
 * *** SO THERE IS NO `three` HERE AND THERE NEVER WILL BE. *** The design rule is *"there is no raw
 * npm renderer, ever."* An integrator installing this installs React bindings and a URL builder. The
 * whole of the 3D - the models, the shaders, the compositing, the 19.7 GB asset export - stays on our
 * side of the frame, which is what makes the logo enforceable and what removes every peer-dependency
 * question about three.js at once.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** THE RULE THIS FILE IS WRITTEN UNDER: nothing here may require knowing how SkinHub is built. ***
 *
 * Every name is either a word the CS2 economy already uses (`paintIndex`, `float`, `seed`,
 * `defindex`, `statTrak`) or a word any 3D component uses (`view`, `camera`, `quality`, `bloom`).
 * Nothing is named after a route, a store, a shader parameter or a file in our tree. A prop that only
 * makes sense once you have read our source is a bug in this file.
 *
 * *** AND ONE COROLLARY WORTH STATING, because it is the difference between a wrapper and a leak: ***
 * this file does NOT re-export `/frame`'s own vocabulary. The wire says `weaponType` and
 * `PlacementSlots` in the game's field names (`sticker_id`, `offset_x`); an integrator says `weapon`
 * and `{ id, offsetX }`. `item.ts` is the only place the two meet, and it is not exported for the
 * public surface's sake - it is exported because a marketplace holding an inspect link needs the
 * bridge in its own server code too.
 */
import { LINK } from './link.js';
/**
 * *** WHICH ITEM FIELDS UPDATE IN PLACE, WRITTEN DOWN AS A VALUE. ***
 *
 * The owner's requirement, verbatim: changing `float`, `seed`, `statTrak`, `nameTag`, the stickers or
 * the charm *"must NOT reload the viewer - that's a must to make it feel just like in our website."*
 * Changing the weapon or the paint kit *"shows nothing until the model has loaded, behind the loading
 * card"*.
 *
 * This list is the FIRST half. It is here, as a value, because {@link SkinViewerProps.loading} is
 * raised off its complement - see `SkinViewer.tsx`'s `isIdentityChange` - and because a contract an
 * integrator relies on should be readable without opening the renderer.
 */
export const CHEAP_FIELDS = ['float', 'seed', 'statTrak', 'nameTag', 'stickers', 'charm'];
/* ═════════════════════════════════════════════════════════════════════════════════════════════
 * SETTINGS
 *
 * *** FOUR GROUPS, EACH SHALLOW-MERGED OVER OUR DEFAULTS. *** decided
 * yes: `settings={{ quality: { bloom: 0 } }}` keeps the camera, the environment and the other four
 * quality fields. Every default is stated on the field, so a partial object is predictable rather
 * than something you discover by removing keys until the picture changes.
 *
 * *** AND THE MERGE HAPPENS IN THE FRAME, NOT HERE, *** which is the only reason it can be trusted:
 * `/frame` applies a patch through the same `applyFramePatch` that the URL goes through, so a value
 * this package has never heard of and a value it sets are written to the same field by the same code.
 * A second merge on this side would be a second set of defaults free to drift from the real ones.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */
/**
 * *** THE MAPS, AS A CLOSED UNION. *** The owner asked for this directly: `background` is
 * *"'transparent' or a real map id, not a free string"*.
 *
 * WHAT THAT COSTS, said out loud rather than discovered: this list is a COPY of the app's own, so a
 * map added to the export after this package was published is not typeable until the package is
 * upgraded. That is the deliberate trade - the rule is *"no back-compat
 * boilerplate, upgrade when you need to"* - and the failure is legible either way: the frame reports
 * an unknown map in its `problems` and keeps the lighting it had.
 */
export const MAP_NAMES = [
    'Ancient',
    'Anubis',
    'Baggage',
    'Cache',
    'Dust II',
    'Inferno',
    'Italy',
    'Mirage',
    'Nuke',
    'Office',
    'Overpass',
    'Train',
    'Vertigo',
    'Warehouse',
];
/*
 * *** THERE IS NO `capture()`, AND THAT IS A MEASURED DECISION RATHER THAN A MISSING FEATURE. ***
 *
 * Asked for as *"yes IF IT IS CHEAP, 100% optional"*. It is not cheap. The renderer's
 * `<Canvas>` runs with `preserveDrawingBuffer: false`, so a `toDataURL` taken from outside the render
 * loop returns a blank image; shipping a real one means the renderer draws and reads inside a single
 * frame, which is a change to a shared file in the app rather than anything this package can do. The
 * frame's protocol has no `capture` verb for the same reason.
 *
 * *** AND NOTE WHAT IT WOULD NOT SOLVE EVEN IF IT WERE FREE: *** thumbnails for a listing grid and
 * preview images for shared links both need a render that happens without a browser tab open. That is
 * a server-side product and is explicitly not in scope.
 */
/*
 * *** AND THERE IS NO `apiKey`. NOT NOW, NOT LATER. ***
 *
 * Decided: *"No, never. Anyone can copy an embed URL anyway, so a key
 * buys nothing."* The viewer is free for everyone. It is recorded here, in the type surface, because
 * the cost of adding one later is a breaking change for every integrator - so the absence has to be a
 * decision somebody can read, not an omission somebody might fix.
 */
//# sourceMappingURL=types.js.map