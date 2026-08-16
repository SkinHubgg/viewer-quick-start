import 'server-only'

import { fetchKeychains, fetchSkins, fetchStickers } from '@skinhub/cdn'

/**
 * *** THE CATALOGUE, FETCHED ON THE SERVER AND ONLY ON THE SERVER. ***
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * WHY THIS IS NOT A CLIENT-SIDE `fetchSkins()`, WHICH IS THE FIRST THING EVERYONE TRIES.
 *
 * Two independent reasons, and the first one is not a preference:
 *
 *   1. *** THE CDN SENDS NO CORS HEADERS. *** Measured 2026-08-15 against `cdn.skinhub.gg`: a
 *      request carrying `Origin: http://localhost:3100` comes back `200` with `cache-control`,
 *      `etag`, `last-modified` - and NO `access-control-allow-origin`. So a browser `fetch()` for
 *      `data/skins.json` is blocked by the browser, and the failure surfaces as a CORS error rather
 *      than a status code, which means you cannot catch it and fall back either. The package cannot
 *      fix this; it is a property of the host.
 *
 *      If you DO want the catalogue in the browser, proxy it same-origin and point the package at
 *      the proxy - `@skinhub/cdn` takes a RELATIVE origin, which is a supported value:
 *
 *          // next.config.ts
 *          async rewrites() {
 *            return [{ source: '/skins-cdn/:path*', destination: 'https://cdn.skinhub.gg/:path*' }]
 *          }
 *          // anywhere in the browser
 *          const skins = await fetchSkins({ origin: '/skins-cdn' })
 *
 *   2. *** THE FILES ARE BIG. *** `skins.json` is 4.4 MB and `stickers.json` is 5.7 MB. Shipping
 *      either to a browser to render a picker is 10 MB for a list of names and images. The route
 *      handlers in `app/api/**` do the filtering here and send kilobytes.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * WHY `origin` IS PASSED PER CALL AND NOT THROUGH `configureCdn`.
 *
 * `configureCdn` writes ONE module-level variable for the whole process. That is right for a plain
 * Node server and wrong for Next: a client component's module body also runs in the server process
 * during SSR, so a `configureCdn('/skins-cdn')` written for the browser would silently repoint the
 * server's fetches at a relative URL, which throws rather than degrading. Per-call `origin` has no
 * such coupling.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * WHY THE MEMO IS OURS AND NOT `next: { revalidate }`.
 *
 * Next's data cache stores an entry base64-encoded with a 2 MB ceiling, i.e. ~1.5 MB of body. Both
 * of these files are far past it, so a cached `fetch` fails to write SILENTLY and re-downloads on
 * every render. A module-level promise is the thing that actually works. The package's own memory
 * cache (2 h TTL, on by default) is doing the same job a layer down; this memo is here so that two
 * concurrent requests share one parse as well as one download.
 */

const CDN = { origin: process.env.SKINHUB_CDN_ORIGIN ?? 'https://cdn.skinhub.gg' }

/** `Promise` and not the value: concurrent callers on a cold process share one download. */
let skinsPromise: ReturnType<typeof fetchSkins> | undefined
let stickersPromise: ReturnType<typeof fetchStickers> | undefined
let keychainsPromise: ReturnType<typeof fetchKeychains> | undefined

export const getSkins = () => (skinsPromise ??= fetchSkins(CDN))

/** 5.7 MB. Only touched by the sticker search and by `resolveItem` on an item that has stickers. */
export const getStickers = () => (stickersPromise ??= fetchStickers(CDN))

/** 37 KB, 143 rows. Cheap enough to send whole. */
export const getKeychains = () => (keychainsPromise ??= fetchKeychains(CDN))
