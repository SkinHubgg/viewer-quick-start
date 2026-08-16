import { isLegacyInspectUrl, readInspectUrl } from '@skinhub/cdn/inspect'
import { hasKeychain, hasStickers, resolveItem } from '@skinhub/cdn/query'
import { NextResponse } from 'next/server'

import { getKeychains, getSkins, getStickers } from '@/lib/catalog'
import { toSkinOption } from '@/lib/skin-option'
import type { EditorItem, ResolveResponse, StickerSlotState } from '@/lib/types'

/**
 * *** THE LOOP CLOSING: AN INSPECT LINK IN, EDITOR STATE OUT. ***
 *
 * `POST /api/resolve { link }`. This is the direction a marketplace actually works in - a trade
 * offer, a bot inventory or a user paste hands you a link, and you need a picture and a name.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** MASKED LINKS ONLY, AND THAT IS NOT A LIMITATION OF THIS PACKAGE. ***
 *
 * There are two forms in the wild:
 *
 *   MASKED     `…+csgo_econ_action_preview 00180020003…`  - a long hex payload that IS the item.
 *              Float, seed, StatTrak and its count, the name plate, all five stickers with their
 *              offsets/rotation/wear, and the charm with its pattern. Decodes offline, instantly.
 *
 *   UNMASKED   `…+csgo_econ_action_preview S76561…A123…D456…` - three ids and no item data. It
 *              needed a Game Coordinator round trip that VALVE HAS SHUT DOWN. Nobody can resolve
 *              one, ourselves included.
 *
 * `isLegacyInspectUrl` tells them apart, and it is worth calling BEFORE `readInspectUrl` so the
 * user gets "that kind of link carries no data" rather than a decode error.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** WHY `stickers.json` IS FETCHED CONDITIONALLY. ***
 *
 * `resolveItem(placement, {})` is legal - it returns the placement's numbers with every lookup left
 * `undefined`. Every list is optional, which is what makes `hasStickers`/`hasKeychain` useful:
 * `stickers.json` is 5.7 MB and an item with no stickers must never pay for it. On a warm process
 * the memo in `lib/catalog.ts` makes this free anyway; on a cold one it is the difference between
 * 4 MB and 10 MB.
 */

/** The five slots, as the editor holds them: `null` where the link carried nothing. */
const emptySlots = (): (StickerSlotState | null)[] => [null, null, null, null, null]

export const POST = async (request: Request) => {
	const { link } = (await request.json()) as { link?: string }

	if (!link?.trim()) return NextResponse.json<ResolveResponse>({ ok: false, error: 'No link.' }, { status: 400 })

	if (isLegacyInspectUrl(link))
		return NextResponse.json<ResolveResponse>(
			{
				ok: false,
				error:
					'That is an unmasked (S…A…D…) link. It carries three ids and no item data - resolving one needed a Game Coordinator round trip Valve has shut down, so nobody can read it. Paste a masked link (the long hex payload).',
			},
			{ status: 422 },
		)

	let placement: ReturnType<typeof readInspectUrl>
	try {
		placement = readInspectUrl(link)
	} catch (cause) {
		return NextResponse.json<ResolveResponse>(
			{ ok: false, error: `That link did not decode: ${cause instanceof Error ? cause.message : String(cause)}` },
			{ status: 422 },
		)
	}

	const [skins, stickers, keychains] = await Promise.all([
		getSkins(),
		hasStickers(placement) ? getStickers() : undefined,
		hasKeychain(placement) ? getKeychains() : undefined,
	])

	/*
	 * ONE CALL DOES ALL FOUR JOINS - the finish, the five stickers, the charm, and the exterior the
	 * float lands in. Writing it by hand is where the string-versus-number mismatch bites: the rows
	 * store `id` and `paint_index` as DECIMAL STRINGS and the wire carries `uint32`, so a bare `===`
	 * matches nothing and the symptom looks like an item with no stickers rather than like a bug.
	 */
	const resolved = resolveItem(placement, { skins, stickers, keychains })

	if (!resolved.skin)
		return NextResponse.json<ResolveResponse>(
			{
				ok: false,
				error: `The link decoded, but no catalogue row matches defindex ${resolved.defindex} + paint index ${resolved.paintindex}. That pair is a key across all 2,161 rows, so this is either an item newer than the published export or a hand-built link.`,
			},
			{ status: 404 },
		)

	const slots = emptySlots()
	for (const entry of resolved.stickers)
		slots[entry.slot] = {
			id: entry.stickerId,
			// `sticker` is `undefined` for an id the export has never heard of. Show the number rather
			// than dropping the sticker: the item really does have one there.
			name: entry.sticker?.name ?? `Sticker #${entry.stickerId}`,
			image: entry.sticker?.image ?? '',
			wear: entry.placement.wear,
			rotation: entry.placement.rotation,
			offsetX: entry.placement.offset_x,
			offsetY: entry.placement.offset_y,
		}

	const item: EditorItem = {
		skin: toSkinOption(skins, resolved.skin),
		// `resolved.float` is CLAMPED into the finish's own range; `rawFloat` is what the wire said.
		float: resolved.float,
		seed: resolved.paintseed,
		statTrak: resolved.stattrak ? (resolved.stattrakCount ?? 0) : false,
		nameTag: resolved.nametag,
		stickers: slots,
		charm: resolved.keychain
			? {
					id: resolved.keychain.keychainId,
					name: resolved.keychain.keychain?.name ?? `Charm #${resolved.keychain.keychainId}`,
					image: resolved.keychain.keychain?.image ?? '',
					// `pattern` IS the charm's seed - the keychain message is the sticker message reused.
					seed: resolved.keychain.placement.pattern,
					offset: [
						resolved.keychain.placement.offset_x,
						resolved.keychain.placement.offset_y,
						resolved.keychain.placement.offset_z,
					],
				}
			: null,
	}

	return NextResponse.json<ResolveResponse>({
		ok: true,
		item,
		/*
		 * `marketHashName` is `null` rather than a guess when the key would not exist: a vanilla gun,
		 * a StatTrak float on a finish that cannot be StatTrak, an exterior this kit cannot reach.
		 * Souvenir is never asserted from a link - the encoding carries no quality field, so claiming
		 * one would be invention.
		 */
		marketHashName: resolved.marketHashName,
		wear: { name: resolved.wear.name, short: resolved.wear.short },
		rawFloat: resolved.rawFloat,
	})
}
