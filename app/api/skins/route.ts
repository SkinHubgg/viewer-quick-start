import { compareByRarity, skinsForWeapon } from '@skinhub/cdn/query'
import { NextResponse } from 'next/server'

import { getSkins } from '@/lib/catalog'
import { toSkinOption } from '@/lib/skin-option'
import type { SkinsResponse } from '@/lib/types'

/**
 * *** EVERY FINISH FOR ONE WEAPON, PROJECTED DOWN TO WHAT A TILE NEEDS. ***
 *
 * `GET /api/skins?defindex=7` → the 46 AK-47 rows. `?q=` narrows by name for the search box.
 *
 * The projection - and the three raw-row traps it defuses - is in `lib/skin-option.ts`, shared with
 * `/api/resolve` so the browser sees one shape for "a finish" however it arrived.
 */
export const GET = async (request: Request) => {
	const url = new URL(request.url)
	const defindex = Number(url.searchParams.get('defindex'))
	const query = (url.searchParams.get('q') ?? '').trim().toLowerCase()

	const skins = await getSkins()

	/*
	 * `skinsForWeapon` accepts a defindex, a `weapon.id`, a display name, or anything with a
	 * `.defindex` - including a decoded inspect link, which is why `skinsForWeapon(skins,
	 * readInspectUrl(link))` compiles and does the right thing.
	 *
	 * *** PREFER THE DEFINDEX. *** Matching a knife by `weapon.id` finds only one of its two
	 * spellings: `'weapon_bayonet'` gets the 34 finishes and misses the vanilla row, while `500` and
	 * `'Bayonet'` get all 35 - which is what a picker wants.
	 */
	const forWeapon = Number.isFinite(defindex) && defindex > 0 ? skinsForWeapon(skins, defindex) : skins

	const matched = query ? forWeapon.filter(skin => skin.name.toLowerCase().includes(query)) : forWeapon

	/*
	 * *** `compareByRarity` IS ASCENDING - Consumer Grade first. *** A picker wants the opposite, so
	 * the arguments are swapped rather than the result negated (negating would flip the `0` case too,
	 * and `0` is what hands over to the name tiebreak). It takes the ROWS, not `row.rarity`, and
	 * reads the field itself.
	 */
	const body: SkinsResponse = {
		skins: [...matched]
			.sort((a, b) => compareByRarity(b, a) || a.name.localeCompare(b.name))
			.slice(0, 400)
			.map(skin => toSkinOption(skins, skin)),
	}

	return NextResponse.json(body, { headers: { 'cache-control': 'public, max-age=3600' } })
}
