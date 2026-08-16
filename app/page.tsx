import { Studio } from '@/components/Studio'

/**
 * The whole demo is one client component - see `components/Studio.tsx`.
 *
 * It is a client component because `<SkinViewer>` speaks `postMessage` to an iframe, which needs a
 * browser. The CATALOGUE is not: `@skinhub/cdn` runs on the server in `app/api/**`, and the browser
 * only ever sees the kilobytes it needs. See `lib/catalog.ts` for why that split is not optional.
 */
const Page = () => <Studio />

export default Page
