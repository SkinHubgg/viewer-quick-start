import { buildInspectUrl, toGameCommand } from '@skinhub/cdn/inspect'
import {
	type SkinPlacement,
	type StickerPlacement,
	emptyKeychain,
	emptySticker,
	makeKeychainPlacement,
	makeSkinPlacement,
	makeStickerPlacement,
} from '@skinhub/cdn/placement'
import { wearTierForFloat } from '@skinhub/cdn/query'
import type { SkinViewerItem } from '@skinhub/viewer'

import type { EditorItem, SkinOption, StickerSlotState } from './types'

/**
 * *** THE BRIDGE. ONE FILE THAT KNOWS BOTH VOCABULARIES, AND NOTHING ELSE DOES. ***
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * THREE NAMES FOR THE SAME SIX SLOTS, AND WHY THAT IS RIGHT RATHER THAN SLOPPY.
 *
 *   THE GAME / THE WIRE   `sticker_id`, `offset_x`, `paintwear`, `pattern`   ← `@skinhub/cdn`
 *   THE COMPONENT'S PROPS `id`, `offsetX`, `float`, `seed`                   ← `@skinhub/viewer`
 *   YOUR APP              whatever your database already calls them          ← `EditorItem`
 *
 * `@skinhub/cdn` keeps the game's names because they are what the inspect protobuf, the WeaponPaints
 * plugin columns and the CS2 attributes all call the same fields - renaming them would make an
 * encode → decode → deep-equal test a test of a translation layer. `@skinhub/viewer` uses prop names
 * because `offset_x` in a React tree is protobuf leaking into a view layer.
 *
 * *** SO SOMETHING HAS TO TRANSLATE, AND YOU HAVE TO WRITE IT. *** `@skinhub/viewer` has this exact
 * file internally (`src/item.ts`) and does NOT export it - `toSlots`, `fromSlots` and `toPlacement`
 * are private. That is a real gap: every integrator who wants "my editor state → an inspect link"
 * writes these ~40 lines again. This is what they look like.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** EVERYTHING HERE IS PURE, SYNCHRONOUS, AND BROWSER-SAFE. ***
 *
 * `@skinhub/cdn/inspect` used to wrap `cs2-inspect-lib`, which dragged `steam-user` + `node-cs2`
 * along for a Game Coordinator round trip it never made. It is now ~16 KB of maths with no imports,
 * so the link is built in the browser on every keystroke of the float slider, at no cost.
 */

/* ═════════════════════════════════════════════════════════════════════════════════════════════
 * EDITOR → THE VIEWER'S PROPS
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

/**
 * What `<SkinViewer item={…} />` takes.
 *
 * *** `weapon` AND NOT `defindex`, WHENEVER YOU HAVE IT. *** They are the same union arm's two
 * spellings and the type makes passing both a compile error, but `weapon` needs no lookup and
 * therefore cannot go stale, while `defindex` is resolved against a 63-row table checked into the
 * package and a number that table has never heard of reports `unknown-weapon`.
 *
 * *** `legacyModel` IS IDENTITY, NOT A DETAIL. *** It selects the mesh variant, and both the
 * weapon-space textures and the composite scale constants are authored per variant - so the wrong
 * value is the wrong picture rather than a slightly different one. 1,182 of 2,161 rows are legacy,
 * and the value lives on the catalogue row (`skin.legacy_model`), which is why it is carried through
 * `SkinOption` rather than guessed at.
 */
export const toViewerItem = (item: EditorItem): SkinViewerItem => ({
	weapon: item.skin.weaponId,
	paintIndex: item.skin.paintIndex,
	legacyModel: item.skin.legacyModel,
	float: item.float,
	seed: item.seed,
	statTrak: item.statTrak,
	nameTag: item.nameTag,
	/*
	 * ARRAY POSITION IS THE SLOT. `[a, null, b]` means slots 0 and 2, which is the shape a marketplace
	 * UI produces when a user has filled two of five holders - so the `null`s are passed straight
	 * through rather than filtered out.
	 */
	stickers: item.stickers.map(sticker =>
		sticker
			? {
					id: sticker.id,
					wear: sticker.wear,
					rotation: sticker.rotation,
					offsetX: sticker.offsetX,
					offsetY: sticker.offsetY,
				}
			: null,
	),
	charm: item.charm ? { id: item.charm.id, seed: item.charm.seed, offset: item.charm.offset } : null,
})

/* ═════════════════════════════════════════════════════════════════════════════════════════════
 * EDITOR → THE WIRE → AN INSPECT LINK
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

const toStickerPlacement = (sticker: StickerSlotState | null, slot: number): StickerPlacement =>
	sticker
		? makeStickerPlacement({
				slot,
				sticker_id: sticker.id,
				wear: sticker.wear,
				// The game treats an unset scale as 1 (identity) and an encoder rejects `scale <= 0`, so
				// the WeaponPaints row default of `0` means "default", not "zero-sized".
				scale: 1,
				rotation: sticker.rotation,
				offset_x: sticker.offsetX,
				offset_y: sticker.offsetY,
			})
		: emptySticker(slot)

/**
 * The editor's item as `CEconItemPreviewDataBlock` sees it.
 *
 * *** `makeSkinPlacement` IS NOT TIDINESS - IT IS THE BOUNDARY THAT KEEPS THE GAME FROM SILENTLY
 * DROPPING YOUR DATA. *** Two independent reasons, both measured:
 *
 *   The CS2 WeaponPaints plugin reads every id/seed with `uint.TryParse`, which has no sign and no
 *   exponent form. A negative, fractional or exponent-formatted `sticker_id` makes it SKIP the
 *   sticker outright - the sticker just does not appear in game, with no error anywhere.
 *
 *   `paintwear` is a protobuf `float`. Hand the encoder the double `0.154` and a decode returns
 *   `0.15399999916553497`, so encode → decode is NOT identity for any float a human typed. Quantising
 *   on the way in makes "the item I built" and "the item I decoded" compare equal, which is what a
 *   dirty-check, a cache key or a test needs.
 *
 * `buildInspectUrl` runs this internally too, so it cannot be bypassed - it is called here as well
 * because the placement is also what you would write to your own database.
 */
export const toPlacement = (item: EditorItem): SkinPlacement =>
	makeSkinPlacement({
		defindex: item.skin.defindex,
		paintindex: item.skin.paintIndex,
		paintseed: item.seed,
		paintwear: item.float,
		nametag: item.nameTag,
		// `statTrak: 0` is a real, freshly-minted counter and is NOT "no counter". `false` is.
		stattrak: item.statTrak !== false,
		stattrak_count: item.statTrak === false ? 0 : item.statTrak,
		stickers: item.stickers.map(toStickerPlacement),
		keychain: item.charm
			? makeKeychainPlacement({
					slot: 0,
					sticker_id: item.charm.id,
					offset_x: item.charm.offset[0],
					offset_y: item.charm.offset[1],
					offset_z: item.charm.offset[2],
					// `pattern` IS the charm's seed: the keychain message is the sticker message reused.
					pattern: item.charm.seed,
				})
			: emptyKeychain(),
	})

/** `steam://rungame/730/…+csgo_econ_action_preview <hex>` for the item as configured. */
export const inspectLinkFor = (item: EditorItem): string => buildInspectUrl(toPlacement(item))

/** The same thing as a console command, so it can be pasted straight into CS2. */
export const gameCommandFor = (item: EditorItem): string => toGameCommand(inspectLinkFor(item))

/* ═════════════════════════════════════════════════════════════════════════════════════════════
 * THE VIEWER TALKING BACK
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

/**
 * *** `onChange` HANDS BACK A COMPLETE ITEM, NOT A DIFF - BUT IT KNOWS NO NAMES. ***
 *
 * The frame has never seen `stickers.json`; it knows slot 2 holds sticker 4622 and where the user
 * dragged it to, and nothing else. So a naive `setItem(changed)` would blank every sticker's name
 * and image in your own UI. Merge the placement fields over the state you already have, which is
 * what this does.
 *
 * It only ever fires for a USER drag (`interactions.dragStickers` / `.dragCharm`), never for your own
 * prop changes - so there is no feedback loop to guard against.
 */
export const applyViewerChange = (item: EditorItem, changed: SkinViewerItem): EditorItem => {
	const bySlot = new Map((changed.stickers ?? []).flatMap((s, i) => (s ? [[s.slot ?? i, s] as const] : [])))

	return {
		...item,
		stickers: item.stickers.map((sticker, slot) => {
			const moved = bySlot.get(slot)
			if (!sticker || !moved) return sticker
			return {
				...sticker,
				wear: moved.wear ?? sticker.wear,
				rotation: moved.rotation ?? sticker.rotation,
				offsetX: moved.offsetX ?? sticker.offsetX,
				offsetY: moved.offsetY ?? sticker.offsetY,
			}
		}),
		charm:
			item.charm && changed.charm
				? { ...item.charm, seed: changed.charm.seed ?? item.charm.seed, offset: changed.charm.offset ?? item.charm.offset }
				: item.charm,
	}
}

/* ═════════════════════════════════════════════════════════════════════════════════════════════
 * SMALL DERIVATIONS THE UI WANTS
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

/**
 * The exterior a float lands in.
 *
 * The five cut points (0.07 / 0.15 / 0.38 / 0.45) are NOT in `items_game.json` - measured, those
 * strings appear zero times in that 6.5 MB file. They live in the CS2 client, so any marketplace has
 * to carry them; the package does, and reproduces the exporter's own `wears` array on 2,106 of 2,106
 * rows that have one.
 */
export const wearOf = (float: number) => wearTierForFloat(float)

/**
 * *** NOT EVERY FINISH RUNS 0..1, AND A SLIDER THAT ASSUMES IT LIES TO THE USER. ***
 *
 * A kit declares its own `wear_remap_min`/`wear_remap_max`, and the renderer CLAMPS into that range
 * rather than remapping - so `0.9` on a kit that stops at `0.4` renders at `0.4` and the slider's
 * last half does nothing. Take the real range off the catalogue row.
 *
 * The 55 finish-less rows have no range at all (`null`), and no wear either; `[0, 1]` is the honest
 * fallback and the UI disables the control for them.
 */
export const floatRangeFor = (skin: SkinOption): { min: number; max: number } => ({
	min: skin.minFloat ?? 0,
	max: skin.maxFloat ?? 1,
})

/** A fresh item at the kit's best condition, which is the flattering example of it. */
export const newItem = (skin: SkinOption): EditorItem => ({
	skin,
	float: floatRangeFor(skin).min,
	seed: 0,
	statTrak: false,
	nameTag: null,
	stickers: [null, null, null, null, null],
	charm: null,
})
