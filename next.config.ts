import type { NextConfig } from 'next'

/**
 * *** NOTHING HERE CONFIGURES THE VIEWER, AND THAT IS CORRECT. ***
 *
 * `@skinhub/viewer` points at `https://skinhub.gg` on its own, so a production integration sets no
 * origin at all - see `components/Studio.tsx`.
 *
 * `NEXT_PUBLIC_SKINHUB_ORIGIN` is read straight from the environment by that component and is
 * OPTIONAL: set it only to develop against a viewer running somewhere else. It carries the
 * `NEXT_PUBLIC_` prefix because it is read in the browser, and Next inlines no other prefix into a
 * client bundle.
 */
const nextConfig: NextConfig = {
	// Next writes an AGENTS.md + CLAUDE.md into the app on every dev run. Off here to keep the
	// example a clean thing to copy; flip to `true` if you want Next's own agent guidance.
	agentRules: false,

	env: {
		/**
		 * THE ASSET CDN, READ ONLY ON THE SERVER. See `lib/catalog.ts` for why the browser never
		 * touches it directly (short version: it sends no CORS headers, and the files are 4-6 MB each).
		 */
		SKINHUB_CDN_ORIGIN: process.env.SKINHUB_CDN_ORIGIN ?? 'https://cdn.skinhub.gg',
	},
}

export default nextConfig
