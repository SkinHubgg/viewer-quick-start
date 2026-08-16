/**
 * *** THE BRIDGE - an integrator's item into the frame's item, and back out again. ***
 *
 * This is the package's actual work. Everything else is an `<iframe>` and a message listener.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** THE TWO VOCABULARIES, AND WHY WE DO NOT JUST PICK ONE. ***
 *
 * The frame speaks the renderer's names (`weaponType`) and the GAME's names (`sticker_id`,
 * `offset_x`, `pattern`), because those are what the shader parameters, the WeaponPaints columns and
 * the inspect codec all call the same six slots. That is right for the wire and wrong for a prop: an
 * integrator writing `offset_x` in a React tree is writing protobuf into their view layer.
 *
 * So there are two, and exactly one file that knows both. A field renamed on either side breaks HERE,
 * at compile time, rather than becoming a picture that is quietly missing a sticker.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** AND THE PIECE THE FRAME CANNOT DO FOR ITSELF: AN INSPECT LINK'S IDENTITY. ***
 *
 * `?i=` carries an item's CONFIGURATION - float, seed, StatTrak, the plate, five stickers and the
 * charm - and the frame decodes all of it. What it does not carry, for the frame, is WHICH WEAPON: a
 * link says `defindex: 7` and the renderer wants `weapon_ak47`, and the app's own `SkinViewer`
 * says so in a comment naming this package as the place the table lives:
 *
 *     "the 63-row table between them lives in `@skinhub/viewer`'s `src/weapons.ts` - an in-flight file
 *      outside this app's dependency graph."
 *
 * Which makes `inspectLink` a first-class prop rather than a documented gap. This file resolves the
 * identity here, on the host, and hands the frame both halves. An integrator never decodes a link to
 * use us - That is stated as a requirement and it is the path the product exists for.
 */
import type { FrameItem, PlacementSlots } from './protocol.js';
import type { SkinViewerCharm, SkinViewerError, SkinViewerItem, SkinViewerSticker, ViewerSubject } from './types.js';
/**
 * The public sticker list and charm as the six-slot tuple the frame validates.
 *
 * *** ARRAY POSITION IS THE SLOT UNLESS A STICKER NAMES ITS OWN, *** which is what makes
 * `stickers={[a, null, b]}` mean slots 0 and 2 - the shape a marketplace's own UI produces when a user
 * has filled two of five holders. A sticker naming a slot outside `0..4` is dropped rather than
 * wrapped, because a sixth sticker slot is the charm's and putting a sticker there would be a picture
 * nobody asked for.
 *
 * RETURNS `undefined` WHEN THERE IS NOTHING PLACED, so an item with no stickers sends no `stickers`
 * key at all and cannot disturb the frame's sticker draft. See `patch.ts`.
 */
export declare const toSlots: (stickers: readonly (SkinViewerSticker | null)[] | undefined, charm: SkinViewerCharm | null | undefined) => PlacementSlots | undefined;
/** The six-slot tuple back into the public shape - what `onChange` hands an integrator. */
export declare const fromSlots: (slots: PlacementSlots | undefined) => {
    stickers: SkinViewerSticker[];
    charm: SkinViewerCharm | null;
};
export type ResolvedSubject = {
    item: FrameItem;
    inspectPayload: string | null;
    error: null;
}
/**
 * *** NO ITEM AND NO GUESS. *** Every failure here produces a null item, and `SkinViewer` then asks
 * the frame for its instruction card rather than letting it fall back to our default AK - which
 * would look exactly like a successful render of the wrong gun, and is the one outcome worth more
 * than all the rest of this file to avoid.
 */
 | {
    item: null;
    inspectPayload: null;
    error: SkinViewerError;
};
/**
 * *** THE ONE FUNCTION THE WHOLE PROP SURFACE FUNNELS THROUGH. *** Either arm of
 * {@link ViewerSubject}, plus the runtime cases the types were supposed to prevent, into one item.
 *
 * IT IS PURE AND SYNCHRONOUS - no fetch, no React, no catalogue - which is what lets the component
 * build the frame's URL in a `useState` initialiser and have the FIRST PAINT be the integrator's item
 * rather than ours swapped a tick later.
 */
export declare const resolveSubject: (subject: Partial<ViewerSubject>) => ResolvedSubject;
/**
 * The frame's item as the public one - what {@link SkinViewerProps.onChange} hands back.
 *
 * *** ALWAYS THE `{ weapon }` FORM, NEVER `{ defindex }`. *** The frame reports a `weaponType`, and
 * turning it back into a number is a lookup that can fail for a weapon shipped after this package
 * was built. An integrator who needs the number has `defindexForWeaponId` exported for it, where the
 * failure is theirs to see rather than ours to hide.
 */
export declare const toPublicItem: (item: FrameItem) => SkinViewerItem;
//# sourceMappingURL=item.d.ts.map