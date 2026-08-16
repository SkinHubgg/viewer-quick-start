import { compareByRarity } from '@skinhub/cdn/query'
import { NextResponse } from 'next/server'

import { getStickers } from '@/lib/catalog'
import type { StickerOption, StickersResponse } from '@/lib/types'

/**
 * *** THE STICKER SEARCH. `GET /api/stickers?q=crown&limit=60`. ***
 *
 * `stickers.json` is 5.7 MB and 11,788 rows, which is exactly why this is a route handler and not a
 * client fetch. The search stays on the server and the browser gets 60 rows.
 *
 * *** TWO THINGS ABOUT THE ROWS, BOTH MEASURED, BOTH EASY TO GET WRONG. ***
 *
 *   `id` IS A DECIMAL STRING and the wire carries `uint32`. `sticker.id === placement.sticker_id`
 *   without a `Number()` silently matches nothing - and the symptom is "an item with no stickers",
 *   which reads like missing data rather than like a bug. Every id in the file round-trips
 *   `String(Number(id)) === id`, so the conversion is lossless.
 *
 *   `image` CAN BE THE EMPTY STRING, on 643 of the 11,788 rows. The exporter writes `''` where Valve
 *   ships no icon, deliberately, rather than a URL that would 404. Filter before you put it in an
 *   `<img src>`, which is what the `.image !== ''` below is for.
 *
 * `is_patch` is dropped here: 112 of the kits are patches, which go on an agent rather than on a
 * weapon, so a weapon's sticker picker should not offer them.
 */
export const GET = async (request: Request) => {
	const url = new URL(request.url)
	const query = (url.searchParams.get('q') ?? '').trim().toLowerCase()
	const limit = Math.min(Number(url.searchParams.get('limit')) || 60, 200)

	const all = await getStickers()

	const matched = all.filter(
		sticker =>
			!sticker.is_patch && sticker.image !== '' && (query === '' || sticker.name.toLowerCase().includes(query)),
	)

	const stickers: StickerOption[] = [...matched]
		.sort((a, b) => compareByRarity(b, a) || a.name.localeCompare(b.name))
		.slice(0, limit)
		.map(sticker => ({
			// The one conversion that matters. See the note above.
			id: Number(sticker.id),
			name: sticker.name,
			image: sticker.image,
			rarity: sticker.rarity,
		}))

	const body: StickersResponse = { stickers, total: matched.length }
	return NextResponse.json(body, { headers: { 'cache-control': 'public, max-age=3600' } })
}
