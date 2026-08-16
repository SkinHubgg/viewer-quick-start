import { compareByRarity } from '@skinhub/cdn/query'
import { NextResponse } from 'next/server'

import { getKeychains } from '@/lib/catalog'
import type { CharmsResponse, StickerOption } from '@/lib/types'

/**
 * *** THE CHARMS. `GET /api/charms`. ***
 *
 * `keychains.json` is 37 KB and 143 rows, so unlike the stickers this one goes out whole and the
 * filtering happens in the browser.
 *
 * "Keychain" is the wire's word for it and "charm" is the game's; the package uses the wire's,
 * because a charm rides `CEconItemPreviewDataBlock.keychains` (field 20) and that is the same
 * message a sticker rides. Which is why a charm has a `pattern` (its seed) and a real `offset_z`,
 * and why `@skinhub/viewer` calls the same field `seed` on its own `SkinViewerCharm`.
 *
 * *** KNIVES HAVE NO CHARM ANCHOR. *** A charm sent with a knife is ignored by the renderer rather
 * than rejected, so the picker disables the control instead of letting a user place something that
 * will not appear - see `components/CharmPanel.tsx`.
 */
export const GET = async () => {
	const all = await getKeychains()

	const charms: StickerOption[] = [...all]
		.filter(charm => charm.image !== '')
		.sort((a, b) => compareByRarity(b, a) || a.name.localeCompare(b.name))
		// Decimal string on the row, `uint32` on the wire. Same trap as the stickers.
		.map(charm => ({ id: Number(charm.id), name: charm.name, image: charm.image, rarity: charm.rarity }))

	const body: CharmsResponse = { charms }
	return NextResponse.json(body, { headers: { 'cache-control': 'public, max-age=3600' } })
}
