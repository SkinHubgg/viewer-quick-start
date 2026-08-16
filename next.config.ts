import type { NextConfig } from 'next'

/**
 * WHERE THE VIEWER'S `/frame` PAGE IS SERVED FROM.
 *
 * `@skinhub/viewer` defaults to `https://skinhub.gg`. That host does not serve `/frame` yet - it
 * answers 404 today - so this example defaults to a SkinHub dev server on port 3000 and passes the
 * value down as `origin` on the component. Point it wherever your viewer lives:
 *
 *     NEXT_PUBLIC_SKINHUB_ORIGIN=https://skinhub.gg bun dev
 *
 * It is `NEXT_PUBLIC_` because the value is read in the browser (the component builds an
 * `<iframe src>` from it) and Next only inlines that prefix into a client bundle.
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
