import { listCategories, listWeaponTypes } from '@skinhub/cdn/query'
import { NextResponse } from 'next/server'

import { getSkins } from '@/lib/catalog'
import type { WeaponsResponse } from '@/lib/types'

/**
 * *** WHAT EXISTS - the picker's whole left-hand side, in two calls. ***
 *
 * `listCategories` and `listWeaponTypes` both DERIVE their answer from the rows you hand them. There
 * is no table baked into the package, so a weapon Valve ships next month appears the moment the
 * exporter publishes its finishes, with no package upgrade. Over the current export:
 *
 *     categories  7   rifles 500, pistols 450, smgs 311, heavy 222, knives 576, gloves 94, equipment 8
 *     weapons    63   34 guns, 20 knives, 8 gloves, 1 Zeus
 *
 * *** GLOVES AND KNIVES ARE ALREADY IN `skins.json`. *** There is no second fetch for them.
 * `gloves.json` is a 95-row side table whose only extra row is `Gloves | Default` with
 * `weapon_defindex: 0`; every real glove finish is in the 94 rows here, with a rarity, an image and
 * a float range that `gloves.json` does not carry.
 *
 * *** AND THE KEY IS THE DEFINDEX, NOT `weapon.id`. *** The 2,161 rows hold 83 distinct `weapon.id`
 * values against only 63 distinct `weapon.weapon_id`, because each knife type carries a second id:
 * the vanilla Bayonet row spells it `sfui_wpnhud_knifebayonet` while its 34 finishes spell it
 * `weapon_bayonet`. `listWeaponTypes` groups by the defindex and never lets the alias win the `id`
 * slot; grouping by `weapon.id` yourself would split every knife into two "weapons".
 */
export const GET = async () => {
	const skins = await getSkins()

	const body: WeaponsResponse = {
		categories: listCategories(skins),
		weapons: listWeaponTypes(skins),
	}

	// The export is republished, not mutated in place; an hour is safe and a redeploy is not needed
	// to pick a new one up.
	return NextResponse.json(body, { headers: { 'cache-control': 'public, max-age=3600' } })
}
