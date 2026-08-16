/**
 * *** PROPS → A URL, AND THEN PROPS → PATCHES. ***
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** THE TWO DOORS, AND WHY THIS PACKAGE USES BOTH RATHER THAN PICKING ONE. ***
 *
 * `/frame` can be driven by a query string or by `set` messages, and both go through the same
 * applier on the far side. This package uses the URL for the FIRST render and messages for every
 * render after it, and the split is not an optimisation - it is the only arrangement that gets both
 * properties an integrator will judge us on:
 *
 *   THE FIRST PAINT IS THEIR ITEM, not ours swapped a tick later. A frame that booted on our default
 *   AK and was corrected by a message would show the wrong gun for one round trip, on a product page.
 *
 *   NO LATER PROP CHANGE TOUCHES THE `src`. *** THIS IS THE LOAD-BEARING ONE. *** Rewriting `src`
 *   reloads the document, which throws away the GL context, re-downloads the model and re-runs every
 *   shader compile - i.e. it turns a float slider into a five-second stall. So the URL is built once,
 *   frozen, and everything after it is a patch. See `SkinViewer.tsx`, where the same rule is enforced
 *   on the element.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** AND THE REASON {@link diffState} IS A DIFF RATHER THAN "SEND THE WHOLE STATE EVERY TIME". ***
 *
 * Sending everything would be correct - the frame's merge returns the SAME OBJECT when the values it
 * is handed are the values it already has, so a restated `weaponType` costs nothing and does not
 * reload. It would still be wrong, for one reason: `stickers` is an ARRAY WE REBUILD ON EVERY RENDER.
 * The renderer holds its sticker draft against that array BY IDENTITY, so a fresh six-slot tuple
 * arriving on every tick of somebody's float slider would re-seed the draft sixty times a second and
 * fight the user's own drag. The frame's own protocol file warns about exactly this.
 *
 * So the diff is structural: a field is in the patch only if its VALUE moved.
 */
import type { FrameInteractions, FrameItem, FramePatch, FrameSettings } from './protocol.js';
import type { SkinViewerError, SkinViewerProps, ViewerGloves, ViewerView } from './types.js';
/**
 * Why the frame is showing its instruction card instead of an item. See `SkinViewer.tsx` and the
 * `?help=` note in `EMBED.md`.
 */
export type HelpReason = 'no-item' | 'bad-link' | 'unknown-weapon';
/**
 * Everything this package can tell the frame, resolved from one render's props.
 *
 * *** ABSENT MEANS "SAY NOTHING", NOT "USE THE DEFAULT", *** all the way down. An integrator who never
 * passes `settings.quality.bloom` must not have `bloom=1` written into their URL, because then OUR
 * default is frozen into THEIR embed and the day we change it their picture does not move. The
 * defaults live in one place - the frame - and this file's job is to be quiet about everything the
 * caller did not mention.
 */
export type DesiredState = {
    /** `null` when the props named no renderable item; {@link help} then says why. */
    item: FrameItem | null;
    /** The integrator's own inspect link, forwarded verbatim as `?i=`. See `item.ts`. */
    inspectPayload: string | null;
    help: HelpReason | null;
    subjectError: SkinViewerError | null;
    view?: ViewerView;
    agent?: {
        id?: number;
        pose?: string | null;
    };
    /** `undefined` says nothing; `null` is the wearer's OWN default pair, which is a real value. */
    gloves?: ViewerGloves | null;
    settings?: FrameSettings;
    interactions?: FrameInteractions;
    editingSlot?: number;
};
/**
 * One render's props as {@link DesiredState}. Pure, synchronous, no React - so it can run in a
 * `useState` initialiser during SSR as well as on every subsequent render.
 *
 * *** IT TAKES A `Partial<>` OF ITS OWN PROP TYPE ON PURPOSE. *** The types make a missing item a
 * compile error; this function is what happens when the types were bypassed - plain JavaScript, an
 * `any`, a query that had not resolved - and its whole value is that it has an answer for that case
 * rather than a `TypeError`.
 */
export declare const resolveState: (props: Partial<SkinViewerProps>) => DesiredState;
/**
 * The initial `<iframe src>`, and the state that URL actually expressed.
 *
 * *** THE SECOND RETURN VALUE IS NOT BOOKKEEPING - IT IS THE BASELINE EVERY LATER PATCH IS MEASURED
 * AGAINST. *** One field is deliberately NOT encodable: the stickers, which the query string can only
 * carry inside an `?i=` payload. Rather than re-encode a placement into an inspect link here - a
 * second implementation of a codec whose only job would be to disagree with the frame's decoder - the
 * stickers are simply left out of the URL and reported as unsent, so the first diff after the frame
 * announces itself carries them. They are a CHEAP field, so they arrive without a loading card, and
 * in practice they arrive long before the model has finished downloading.
 *
 * When the integrator gave us an inspect link there is nothing to encode: their own payload goes
 * through as `?i=` and carries the stickers with it.
 */
export declare const frameUrl: (origin: string, desired: DesiredState) => {
    src: string;
    expressed: DesiredState;
};
/**
 * *** WHICH FIELDS RELOAD THE FRAME. *** `EMBED.md`'s cheap-vs-reload table, as a value.
 *
 * The component reads this to decide when to raise a caller's `loading` slot, so the slot is raised
 * on exactly the changes that actually cover the canvas rather than on a guess. `view` and the agent
 * are the same class but are not fields of the item, so they are handled beside it.
 */
export declare const IDENTITY_FIELDS: readonly ["weaponType", "paintIndex", "legacyModel"];
/** `undefined` when nothing moved, which is what lets the component skip the `postMessage` entirely. */
export declare const diffState: (previous: DesiredState, next: DesiredState) => FramePatch | undefined;
/** True when a patch would cover the canvas - see {@link IDENTITY_FIELDS}. */
export declare const coversCanvas: (patch: FramePatch, view: ViewerView | undefined) => boolean;
//# sourceMappingURL=state.d.ts.map