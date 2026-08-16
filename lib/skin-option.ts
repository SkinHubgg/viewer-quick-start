import type { Skin, Skins } from '@skinhub/cdn'
import {
	canBeSouvenir,
	canBeStatTrak,
	floatRangeOf,
	isVanilla,
	paintIndexOf,
	skinCategory,
	weaponOf,
	wearsOf,
} from '@skinhub/cdn/query'

import type { SkinOption } from './types'

/**
 * *** ONE `skins.json` ROW → ONE PICKER TILE, AND THE THREE TRAPS DEFUSED IN ONE PLACE. ***
 *
 * Shared by `/api/skins` (browse) and `/api/resolve` (an inspect link came in), so the browser sees
 * exactly one shape for "a finish" however it arrived.
 *
 * 1. *** `skin.weapon.id` IS AN `sfui_wpnhud_*` HUD ALIAS ON ALL 20 VANILLA KNIVES. *** `findSkin`
 *    and `skinsForWeapon` return the exporter's row untouched - they have to - so the alias survives
 *    the lookup. A renderer keying a model path off it goes looking for something that does not
 *    exist. `weaponOf(skins, skin)` resolves it from the other rows carrying the same defindex.
 *
 *    *** PASS THE FULL LIST, NOT AN ALREADY-FILTERED ONE. *** Resolution works by finding a sibling
 *    row with a non-`sfui_` id; hand it only the vanilla row and there is nothing to resolve with.
 *    It reports that honestly as `aliased: true` rather than guessing.
 *
 * 2. *** `skin.souvenir` DOES NOT MEAN A SOUVENIR VERSION EXISTS. *** `true` on 1,456 of 2,161 rows,
 *    including `M4A4 | Howl`, and 698 rows claim both `stattrak` and `souvenir`, which no real CS2
 *    item is. `canBeSouvenir` derives it from the drop source: 319 rows drop from a `… Souvenir
 *    Package` crate, and exactly 0 of those are StatTrak.
 *
 * 3. *** THE 55 FINISH-LESS ROWS HAVE NO `wears` KEY AT ALL. *** 20 vanilla knives (`paint_index:
 *    null`) and 35 vanilla guns (`paint_index: '0'`). `skin.wears.length` throws on them - the
 *    single most likely crash in code written against the raw type. `wearsOf` → `[]`, `floatRangeOf`
 *    → `null`, and `paintIndexOf` normalises the null paint index to the `0` an inspect link
 *    actually carries.
 */
export const toSkinOption = (skins: Skins, skin: Skin): SkinOption => {
	const weapon = weaponOf(skins, skin)
	const range = floatRangeOf(skin)

	return {
		id: skin.id,
		name: skin.name,
		image: skin.image,
		paintIndex: paintIndexOf(skin),
		defindex: weapon.defindex,
		weaponId: weapon.id,
		weaponName: weapon.name,
		category: skinCategory(skin),
		rarityName: skin.rarity.name,
		rarityColor: skin.rarity.color,
		legacyModel: skin.legacy_model,
		minFloat: range?.min ?? null,
		maxFloat: range?.max ?? null,
		wears: wearsOf(skin).map(tier => tier.short),
		statTrak: canBeStatTrak(skin),
		souvenir: canBeSouvenir(skin),
		vanilla: isVanilla(skin),
		// `phase` is a bare string (`'Phase 2'`, `'Ruby'`), not an object, and it is ABSENT rather than
		// null on the 1,980 rows that have none.
		...(skin.phase && { phase: skin.phase }),
	}
}
