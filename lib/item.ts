import { toGameCommand } from '@skinhub/cdn/inspect'
import { wearTierForFloat } from '@skinhub/cdn/query'
import { type SkinViewerItem, toInspectLink } from '@skinhub/viewer'

import type { EditorItem, SkinOption } from './types'

/**
 * *** THE BRIDGE - and it is one function long, because the package does the rest. ***
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * WHAT YOU HAVE TO WRITE, AND WHAT YOU DO NOT.
 *
 * You write {@link toViewerItem}: YOUR row shape → the component's props. Nobody can write that for
 * you, because only you know what your database calls things.
 *
 * You do NOT write the encoder. `@skinhub/viewer` exports the return journey:
 *
 *   `toInspectLink(item)`   a viewer item → the masked `steam://…` string a user pastes into CS2.
 *   `toPlacement(item)`     a viewer item → `@skinhub/cdn`'s `SkinPlacement`. Reach for this one when
 *                           you want the ROW rather than the string - WeaponPaints columns, a diff
 *                           against a link you already hold, another `@skinhub/cdn` helper.
 *   `fromInspectLink(link)` a masked link → a viewer item, or `null` if it does not decode.
 *
 * *** THIS FILE USED TO CONTAIN ~40 LINES REIMPLEMENTING `toPlacement` AGAINST `@skinhub/cdn`'s
 * PLACEMENT API, AND EVERY INTEGRATOR WAS GOING TO WRITE THE SAME ONES *** - from the same three
 * facts that are easy to get wrong and silent when you do:
 *
 *   - `statTrak: 0` is a REAL, freshly-minted counter; `false` is no module. Not one nullable number.
 *   - an unset sticker `scale` is `1`, not `0` - an encoder rejects `scale <= 0`, so passing the
 *     WeaponPaints row default of `0` straight through produces a link that will not build.
 *   - a charm's seed rides in `pattern`, because the keychain message is the sticker message reused.
 *
 * They are the package's problem now. That is the difference between an SDK and a docs snippet.
 */

/* ═════════════════════════════════════════════════════════════════════════════════════════════
 * EDITOR → THE VIEWER'S PROPS  (the one direction that is genuinely yours)
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

/**
 * What `<SkinViewer item={…} />` takes.
 *
 * *** `weapon` AND NOT `defindex`, WHENEVER YOU HAVE IT. *** They are the same union arm's two
 * spellings and the type makes passing both a compile error. `weapon` needs no lookup and therefore
 * cannot go stale; `defindex` is resolved against a 63-row table checked into the package, and a
 * number that table has never heard of reports `unknown-weapon`.
 *
 * *** `legacyModel` IS IDENTITY, NOT A DETAIL. *** It selects the mesh variant, and both the
 * weapon-space textures and the composite scale constants are authored per variant - so the wrong
 * value is the wrong picture rather than a slightly different one. 1,182 of 2,161 rows are legacy,
 * and the value lives on the catalogue row (`skin.legacy_model`), which is why `SkinOption` carries
 * it rather than guessing.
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
 * EDITOR → AN INSPECT LINK  (the package's job)
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

/**
 * The item on screen, as the string a user pastes into CS2.
 *
 * *** `toInspectLink` THROWS FOR A WEAPON THE PACKAGE HAS NO DEFINDEX FOR, AND THAT IS THE HONEST
 * ANSWER. *** An inspect link identifies its item by number; a link carrying `defindex: 0` would look
 * like a link, copy like a link, and open an empty CS2 inspect screen. So the failure is surfaced
 * rather than encoded.
 *
 * It is reachable in a real app: the catalogue comes off the CDN and can name a weapon shipped after
 * the installed package was built. The renderer tolerates that (it resolves models from the asset
 * export, not from the table) - only the link cannot be built. Hence `string | Error` rather than a
 * throw into a React render.
 */
export const inspectLinkFor = (item: EditorItem): string | Error => {
	try {
		return toInspectLink(toViewerItem(item))
	} catch (cause) {
		return cause instanceof Error ? cause : new Error(String(cause))
	}
}

/** The same thing as a console command, so it can be pasted straight into CS2's developer console. */
export const gameCommandFor = (item: EditorItem): string | Error => {
	const link = inspectLinkFor(item)
	return link instanceof Error ? link : toGameCommand(link)
}

/* ═════════════════════════════════════════════════════════════════════════════════════════════
 * THE VIEWER TALKING BACK
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

/**
 * *** `onChange` HANDS BACK A COMPLETE ITEM, NOT A DIFF - BUT IT KNOWS NO NAMES. ***
 *
 * The frame has never seen `stickers.json`; it knows slot 2 holds sticker 4622 and where the user
 * dragged it to, and nothing else. So a naive `setItem(changed)` would blank every sticker's name and
 * image in your own UI. Merge the placement fields over the state you already have.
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
