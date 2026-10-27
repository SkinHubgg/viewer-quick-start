'use client'

import {
	DEFAULT_ORIGIN,
	SkinViewer,
	type SkinViewerError,
	type ViewerInteractions,
	type ViewerSettings,
	type ViewerView,
	isGloveId,
	useSkinViewer,
} from '@skinhub/viewer'
import { useState } from 'react'

import { CharmPanel } from '@/components/CharmPanel'
import { InspectLinkPanel } from '@/components/InspectLinkPanel'
import { ItemPanel } from '@/components/ItemPanel'
import { SkinPickerDialog } from '@/components/SkinPickerDialog'
import { StickerPanel } from '@/components/StickerPanel'
import { ViewerSettingsPanel } from '@/components/ViewerSettingsPanel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { applyViewerChange, newItem, toViewerItem } from '@/lib/item'
import type { EditorItem, SkinOption } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * *** THE WHOLE INTEGRATION, IN ONE COMPONENT. ***
 *
 * Read it top to bottom and you have the product: one piece of state (`EditorItem`), a `<SkinViewer>`
 * whose props are derived from it, and an inspect link derived from the same thing.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** A PRODUCTION INTEGRATION PASSES NO `origin`. *** `@skinhub/viewer` already points at
 * `https://skinhub.gg`. The `origin={…}` below exists only so this repository can be pointed at a
 * local viewer during development: `NEXT_PUBLIC_SKINHUB_ORIGIN` is unset by default and `undefined`
 * falls through to the package's own default. Delete the prop and nothing changes.
 *
 * It is read ONCE, at mount. Changing it later does nothing, deliberately: it is the one prop that
 * could only be applied by reloading the frame, and a prop that quietly throws away the GL context is
 * the thing this component is built not to have. `viewer.reload()` is the escape hatch.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** THE THREE THINGS THAT WOULD SILENTLY RUIN THIS, WRITTEN DOWN SO NOBODY ADDS THEM BACK. ***
 *
 *   1. *** NO `key` ON `<SkinViewer>`. *** A `key={item.skin.id}` here looks like idiomatic React and
 *      would remount the iframe on every skin change - turning a two-second cross-fade into a full
 *      document load, a dropped GL context and every shader recompiled. The frame already covers
 *      itself on an identity change; it does not need help and cannot be helped this way.
 *
 *   2. *** `onReady` IS NOT "THE PICTURE IS ON SCREEN". *** It means "stopped loading", it fires
 *      again after every identity change (it is a LEVEL, not an edge), and it fires after a FAILED
 *      load too. It also fires before the frame's own loading cover has finished animating away - so
 *      a host that swaps its skeleton out on `ready` flashes the frame's card underneath. This
 *      example therefore passes no `loading` node at all and lets the frame's own cover do the work,
 *      which is the honest default. Use `onError` to tell a failure from a success.
 *
 *   3. *** `onChange` HANDS BACK A COMPLETE ITEM WITH NO NAMES IN IT. *** The frame has never seen
 *      `stickers.json`. `setItem(changed)` would blank every sticker's name and image in this UI.
 *      `applyViewerChange` merges the placement fields over the state we already hold.
 */

/**
 * Unset in production - the package's own default (`https://skinhub.gg`) is what you want. Set it in
 * `.env.local` only to develop against a viewer running somewhere else.
 */
const ORIGIN = process.env.NEXT_PUBLIC_SKINHUB_ORIGIN

/** AK-47 | AUTOEXEC, so the page has something on it before anyone clicks. */
const INITIAL_SKIN: SkinOption = {
	id: 'seed-ak47-autoexec',
	name: 'AK-47 | AUTOEXEC',
	image: '',
	paintIndex: 1449,
	defindex: 7,
	weaponId: 'weapon_ak47',
	weaponName: 'AK-47',
	category: 'rifles',
	rarityName: 'Classified',
	rarityColor: '#d32ce6',
	legacyModel: false,
	minFloat: 0,
	maxFloat: 0.8,
	wears: ['FN', 'MW', 'FT', 'WW', 'BS'],
	statTrak: true,
	souvenir: false,
	vanilla: false,
}

export const Studio = () => {
	const [item, setItem] = useState<EditorItem>(() => newItem(INITIAL_SKIN))
	const [view, setView] = useState<ViewerView>('gun')
	const [editingSlot, setEditingSlot] = useState(-1)
	const [settings, setSettings] = useState<ViewerSettings>({
		quality: { bloom: 1, bloomSpill: 0 },
		environment: { map: 'Ancient (Day)', background: 'transparent' },
		overlays: { stickerGizmo: true, charmGizmo: true },
	})
	const [interactions, setInteractions] = useState<ViewerInteractions>({
		orbit: true,
		zoom: true,
		dragStickers: true,
		dragCharm: true,
	})
	const [error, setError] = useState<SkinViewerError | null>(null)

	/* PROPS FOR STATE, A HOOK FOR VERBS. The hook is optional; the component is complete without it. */
	const viewer = useSkinViewer()

	/* Gloves carry no stickers, no charm, no counter and no name plate. Knives have no charm anchor. */
	const isGlove = isGloveId(item.skin.weaponId)
	const isKnife = item.skin.category === 'knives'

	return (
		<div className="grid min-h-dvh grid-cols-1 lg:grid-cols-[1fr_24rem]">
			{/* ══ THE VIEWER ══════════════════════════════════════════════════════════════════ */}
			<main className="flex flex-col gap-4 p-6">
				<header className="flex flex-wrap items-center gap-3">
					<div className="min-w-0 flex-1">
						<h1 className="truncate text-lg font-semibold">{item.skin.name}</h1>
						<p className="text-muted-foreground flex items-center gap-2 text-xs">
							<span
								className="inline-block size-2 rounded-full"
								style={{ backgroundColor: item.skin.rarityColor }}
							/>
							{item.skin.rarityName} · defindex {item.skin.defindex} · paint {item.skin.paintIndex}
							{item.skin.phase ? ` · ${item.skin.phase}` : ''}
						</p>
					</div>

					<Tabs value={view} onValueChange={value => setView(value as ViewerView)}>
						<TabsList>
							<TabsTrigger value="gun">Gun</TabsTrigger>
							<TabsTrigger value="hands">Hands</TabsTrigger>
							<TabsTrigger value="agent">Agent</TabsTrigger>
						</TabsList>
					</Tabs>

					<SkinPickerDialog
						trigger={<Button data-testid="open-picker">Change item</Button>}
						onPick={skin => {
							setItem(current => ({ ...newItem(skin), stickers: current.stickers, charm: current.charm }))
							setEditingSlot(-1)
						}}
					/>
				</header>

				<div className="bg-muted/30 relative flex-1 overflow-hidden rounded-xl border">
					{/*
					 * *** THE COMPONENT FILLS ITS CONTAINER AND HAS NO INTRINSIC SIZE. *** A 0-px box shows
					 * nothing; the component warns about it in development rather than leaving you to wonder.
					 */}
					<SkinViewer
						item={toViewerItem(item)}
						/* Development only - `undefined` uses the package's own `https://skinhub.gg`. */
						origin={ORIGIN}
						view={view}
						settings={settings}
						interactions={interactions}
						/* CONTROLLED, so the slot list on the right and the handles in the frame stay in step. */
						editingSlot={editingSlot}
						onEditingSlotChange={setEditingSlot}
						onChange={changed => setItem(current => applyViewerChange(current, changed))}
						onError={setError}
						/*
						 * *** DRAWN OVER THE FRAME WHEN IT CANNOT RENDER. *** Worth wiring for `unreachable`
						 * alone: a cross-origin iframe fires `load` for a 404, a 500 and a corporate block page
						 * exactly as it does for the real thing and fires no `error` for any of them, so without
						 * this the failure is an empty rectangle with nothing to search for. The iframe stays
						 * mounted underneath, so a slow connection arriving late clears it by itself.
						 */
						fallback={failure => <ViewerFallback error={failure} />}
						handle={viewer}
						title={item.skin.name}
						style={{ width: '100%', height: '100%' }}
					/>
				</div>

				<footer className="flex flex-wrap items-center gap-2 text-xs">
					<Badge variant={viewer.status === 'ready' ? 'secondary' : 'outline'} data-testid="viewer-status">
						{viewer.status}
					</Badge>
					<span className="text-muted-foreground font-mono">{ORIGIN ?? DEFAULT_ORIGIN}/frame</span>
					<Button size="xs" variant="outline" onClick={viewer.reload}>
						{error?.code === 'unreachable' ? 'Retry' : 'Reload frame'}
					</Button>
					{/*
					 * A `problems` entry is the PACKAGE's bug, not yours: you passed props, it built a query
					 * string, and the frame is naming the part of that string it could not read. It is exposed
					 * rather than swallowed because the alternative is a picture quietly missing a field.
					 */}
					{viewer.problems.length > 0 ? (
						<span className="text-destructive">frame rejected: {viewer.problems.join(' · ')}</span>
					) : null}
					{error ? (
						<span className="text-destructive" data-testid="viewer-error">
							{error.code}: {error.message}
						</span>
					) : null}
				</footer>
			</main>

			{/* ══ THE CONTROLS ════════════════════════════════════════════════════════════════ */}
			<aside className={cn('space-y-6 overflow-y-auto border-l p-6', 'lg:max-h-dvh')}>
				<ItemPanel item={item} onChange={setItem} />

				<StickerPanel
					item={item}
					onChange={setItem}
					editingSlot={editingSlot}
					onEditSlot={setEditingSlot}
					disabled={isGlove}
					disabledReason="Gloves carry no stickers."
				/>

				<CharmPanel
					item={item}
					onChange={setItem}
					disabled={isGlove || isKnife}
					disabledReason={
						isGlove ? 'Gloves carry no charm.' : 'Knives have no charm anchor - the renderer ignores one silently.'
					}
				/>

				<ViewerSettingsPanel
					settings={settings}
					onSettings={setSettings}
					interactions={interactions}
					onInteractions={setInteractions}
				/>

				<InspectLinkPanel
					item={item}
					onResolved={resolved => {
						setItem(resolved.item)
						setEditingSlot(-1)
					}}
				/>
			</aside>
		</div>
	)
}

/**
 * *** WHAT SOMEBODY WHOSE NETWORK BLOCKS US ACTUALLY SEES. ***
 *
 * `unreachable` is the one worth designing for, because it is the only failure the browser gives the
 * package no signal for: a cross-origin `<iframe>` fires `load` for a 404, a 500 and a corporate
 * proxy's block page exactly as it does for the real embed, fires no `error` for any of them, and its
 * document cannot be read. The package runs a 15-second deadline and reports this instead of sitting
 * at `connecting` for ever.
 *
 * The three causes, in the order they actually happen, are worth printing rather than paraphrasing -
 * a developer seeing this is usually one of them and does not yet know which.
 */
const ViewerFallback = ({ error }: { error: SkinViewerError }) => (
	<div className="bg-background/85 absolute inset-0 grid place-items-center p-6 backdrop-blur-sm">
		<div className="max-w-md space-y-2 text-center" data-testid="viewer-fallback">
			<p className="text-sm font-semibold">
				{error.code === 'unreachable' ? 'The viewer did not answer' : 'The viewer could not render'}
			</p>
			<p className="text-muted-foreground text-xs leading-relaxed">{error.message}</p>
			{error.code === 'unreachable' ? (
				<ul className="text-muted-foreground mx-auto w-fit list-disc space-y-0.5 text-left text-xs">
					<li>a network or corporate proxy blocking the origin</li>
					<li>
						an <code className="font-mono">origin</code> that does not serve{' '}
						<code className="font-mono">/frame</code>
					</li>
					<li>
						a <code className="font-mono">Content-Security-Policy</code> on this page whose{' '}
						<code className="font-mono">frame-src</code> does not allow it
					</li>
				</ul>
			) : null}
		</div>
	</div>
)
