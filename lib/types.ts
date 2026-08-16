import type { CategorySummary, SkinCategoryKey, WearShort, WeaponType } from '@skinhub/cdn/query'

/**
 * *** THE WIRE BETWEEN THIS APP'S ROUTE HANDLERS AND ITS BROWSER CODE. ***
 *
 * Note what is NOT here: a second copy of `WeaponType` or `CategorySummary`. Those are
 * `@skinhub/cdn/query`'s own types and they cross the wire unchanged, because `listWeaponTypes` and
 * `listCategories` already return exactly the shape a picker's left rail wants. Re-declaring them
 * would only create something free to drift.
 *
 * `SkinOption` and below ARE ours, because they are the projection: `skins.json` rows are ~1 KB
 * each and a picker needs eight fields off them.
 *
 * The type-only imports cost nothing at runtime - `@skinhub/cdn/query` is pure and network-free
 * (`test/query.test.ts` in the package asserts it by walking the import graph), and a `import type`
 * erases entirely anyway.
 */

export type { CategorySummary, SkinCategoryKey, WeaponType }

/** `GET /api/weapons` - the picker's left rail and its weapon grid, ~63 rows. */
export type WeaponsResponse = {
	categories: CategorySummary[]
	weapons: WeaponType[]
}

/**
 * One finish, as a picker tile.
 *
 * *** `weaponId` IS `weaponOf(skins, skin).id` AND NEVER `skin.weapon.id`. *** On all 20 VANILLA
 * knife rows the raw field is an `sfui_wpnhud_*` HUD alias, and a renderer handed the alias goes
 * looking for a model that does not exist. `app/api/skins/route.ts` resolves it once, here, so no
 * browser code can get it wrong.
 */
export type SkinOption = {
	/** The export's own row id, `skin-b2a5203033ee`. Unique; used as a React key. */
	id: string
	/** `AK-47 | Asiimov`. Not unique - 29 names cover 181 Doppler rows, which differ only by phase. */
	name: string
	image: string
	/** The number an inspect link carries. `0` is vanilla and is a real, renderable value. */
	paintIndex: number
	defindex: number
	weaponId: string
	weaponName: string
	category: SkinCategoryKey | null
	rarityName: string
	rarityColor: string
	/**
	 * Which mesh variant. IDENTITY, not a detail - the weapon-space textures and the composite scale
	 * constants are authored per variant, so the wrong value is the wrong picture.
	 */
	legacyModel: boolean
	/** The kit's own `wear_remap_min`/`max`. `null` on the 55 finish-less rows. */
	minFloat: number | null
	maxFloat: number | null
	/** The exteriors this finish can exist in. Empty on the 55 finish-less rows. */
	wears: WearShort[]
	statTrak: boolean
	/**
	 * *** `canBeSouvenir(skin)`, NOT `skin.souvenir`. *** The raw field is `true` on 1,456 rows
	 * including `M4A4 | Howl`, which has no Souvenir version and never will. See the note in
	 * `app/api/skins/route.ts`.
	 */
	souvenir: boolean
	/** True for the 55 finish-less rows (20 vanilla knives, 35 vanilla guns). */
	vanilla: boolean
	/** `Phase 2`, `Ruby`, … on the 181 Doppler rows. */
	phase?: string
}

export type SkinsResponse = { skins: SkinOption[] }

/** `GET /api/stickers?q=` and `GET /api/charms`. */
export type StickerOption = {
	/** The `sticker_id` the wire carries. A number here; `stickers.json` stores decimal strings. */
	id: number
	name: string
	image: string
	rarity: string | null
}

export type StickersResponse = { stickers: StickerOption[]; total: number }
export type CharmsResponse = { charms: StickerOption[] }

/* ═════════════════════════════════════════════════════════════════════════════════════════════
 * THE EDITOR'S STATE
 *
 * One object. Everything on screen is derived from it: the viewer's props, the inspect link, the
 * summary line. It is deliberately in the INTEGRATOR's vocabulary (`offsetX`, `id`, `float`) rather
 * than the game's (`offset_x`, `sticker_id`, `paintwear`) - `lib/item.ts` is the single file that
 * knows both, which is the same split `@skinhub/viewer` makes internally.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

export type StickerSlotState = {
	id: number
	name: string
	image: string
	/** Scratch, `0` mint .. `1` scraped off. */
	wear: number
	/** Degrees. Any value; `370` renders as `10`. */
	rotation: number
	/** A DELTA on the slot's authored home, in sticker UV space. `g_vStickerNOffset` is +/-0.5. */
	offsetX: number
	offsetY: number
}

export type CharmState = {
	id: number
	name: string
	image: string
	/**
	 * The charm's template - `pattern` on the wire. It is not a variant: it drives a hue/saturation
	 * adjust on the charm's own albedo, so the same id at two seeds is one model in two colours.
	 */
	seed: number
	/**
	 * Displacement from the weapon's charm anchor, in the game's own `offset x/y/z`.
	 *
	 * `readonly` because that is how `SkinViewerCharm['offset']` is declared, and a mutable tuple is
	 * not assignable to a readonly one in the direction that matters here. Build a new tuple to
	 * change an axis; do not splice this one.
	 */
	offset: readonly [x: number, y: number, z: number]
}

export type EditorItem = {
	skin: SkinOption
	float: number
	seed: number
	/**
	 * The counter's VALUE, or `false` for no counter. One field rather than a boolean and a count,
	 * because that is what the item is: `0` is a real, freshly-minted counter and is not `false`.
	 */
	statTrak: number | false
	nameTag: string | null
	/** Always length 5. `null` is an empty slot. */
	stickers: (StickerSlotState | null)[]
	charm: CharmState | null
}

/** `POST /api/resolve` - an inspect link in, editor state out. The loop closing. */
export type ResolveResponse =
	| {
			ok: true
			item: EditorItem
			/** `StatTrak™ AK-47 | Asiimov (Field-Tested)`, from the package. `null` when unknowable. */
			marketHashName: string | null
			/** The exterior the float lands in. */
			wear: { name: string; short: WearShort }
			/** The `paintwear` before it was clamped into the kit's range, so the clamp is visible. */
			rawFloat: number
	  }
	| { ok: false; error: string }
