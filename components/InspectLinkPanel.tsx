'use client'

import { CheckIcon, CopyIcon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { gameCommandFor, inspectLinkFor } from '@/lib/item'
import type { EditorItem, ResolveResponse } from '@/lib/types'

/**
 * *** THE PAYOFF: THE ITEM ON SCREEN, AS AN INSPECT LINK - AND A LINK, BACK INTO THE EDITOR. ***
 *
 * This is why the two packages are worth having together. The picker answers "what exists", the
 * viewer answers "what does it look like", and the link is the artefact every other system in this
 * industry already speaks: a trade offer, a Steam listing, a bot inventory, a CS2 console command.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** THE ENCODER IS THE PACKAGE'S, NOT THIS APP'S. *** `toInspectLink` is exported from
 * `@skinhub/viewer`; the whole of this panel's contribution is `inspectLinkFor(item)`, which is one
 * call plus a `try`. See `lib/item.ts` for the forty lines that used to be here.
 *
 * *** AND IT IS REBUILT ON EVERY RENDER, WHICH IS FINE. *** The codec underneath is ~16 KB of pure
 * maths with no imports - no network, no Steam, no Node built-ins. It used to wrap `cs2-inspect-lib`,
 * which did the same maths but arrived attached to `steam-user` + `node-cs2` for a Game Coordinator
 * round trip it never made: 89 MB and 60 packages in a consumer's install, and no browser build at all.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** THE ROUND TRIP IS EXACT, BUT ONLY BECAUSE OF THE QUANTISATION. *** `paintwear` is a protobuf
 * `float`; hand the encoder the double `0.154` and a decode returns `0.15399999916553497`. The
 * placement is normalised to the precision the wire actually holds on the way in, so what you build
 * and what you decode compare equal. Paste the link below back into the box and you get the same item.
 *
 * *** WHAT DOES NOT SURVIVE, said plainly: *** nothing here. Quality (Souvenir) is not in the
 * encoding at all, so it cannot be asserted from a link - see `app/api/resolve/route.ts`.
 */
export const InspectLinkPanel = ({
	item,
	onResolved,
}: {
	item: EditorItem
	onResolved: (resolved: Extract<ResolveResponse, { ok: true }>) => void
}) => {
	const [pasted, setPasted] = useState('')
	const [error, setError] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)
	const [copied, setCopied] = useState<'link' | 'command' | null>(null)

	/*
	 * `string | Error`, not a throw: the catalogue can name a weapon shipped after the installed
	 * package was built, and the item still RENDERS in that case - only the link cannot be built. See
	 * `inspectLinkFor` in `lib/item.ts`.
	 */
	const built = inspectLinkFor(item)
	const command = gameCommandFor(item)
	const link = built instanceof Error ? '' : built

	const copy = async (value: string, which: 'link' | 'command') => {
		await navigator.clipboard.writeText(value)
		setCopied(which)
		setTimeout(() => setCopied(null), 1200)
	}

	const load = async () => {
		setBusy(true)
		setError(null)
		try {
			const response = await fetch('/api/resolve', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ link: pasted }),
			})
			const body = (await response.json()) as ResolveResponse
			if (!body.ok) {
				setError(body.error)
				return
			}
			onResolved(body)
			setPasted('')
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : String(cause))
		} finally {
			setBusy(false)
		}
	}

	return (
		<section className="space-y-4">
			<h3 className="text-sm font-semibold">Inspect link</h3>

			<div className="space-y-1.5">
				<div className="flex items-center justify-between gap-2">
					<Label className="text-xs">
						Produced<span className="text-muted-foreground font-normal">· toInspectLink(item)</span>
					</Label>
					<Button
						size="xs"
						variant="ghost"
						disabled={built instanceof Error}
						onClick={() => copy(link, 'link')}
						data-testid="copy-link"
					>
						{copied === 'link' ? <CheckIcon /> : <CopyIcon />}
					</Button>
				</div>
				{built instanceof Error ? (
					<p className="text-destructive text-xs" data-testid="encode-error">
						{built.message}
					</p>
				) : (
					<textarea
						readOnly
						value={link}
						data-testid="inspect-link"
						className="border-input h-24 w-full resize-none rounded-md border bg-transparent p-2 font-mono text-[11px] break-all"
					/>
				)}
			</div>

			{command instanceof Error ? null : (
				<div className="space-y-1.5">
					<div className="flex items-center justify-between gap-2">
						<Label className="text-xs">
							As a console command<span className="text-muted-foreground font-normal">· toGameCommand()</span>
						</Label>
						<Button size="xs" variant="ghost" onClick={() => copy(command, 'command')}>
							{copied === 'command' ? <CheckIcon /> : <CopyIcon />}
						</Button>
					</div>
					<p className="text-muted-foreground truncate font-mono text-[11px]">{command}</p>
				</div>
			)}

			<div className="space-y-1.5 border-t pt-3">
				<Label htmlFor="paste" className="text-xs">
					Load one<span className="text-muted-foreground font-normal">· masked links only</span>
				</Label>
				<div className="flex gap-2">
					<Input
						id="paste"
						data-testid="paste-link"
						value={pasted}
						onChange={event => setPasted(event.target.value)}
						placeholder="steam://rungame/730/…+csgo_econ_action_preview 0018002…"
						className="h-8 font-mono text-xs"
					/>
					<Button size="sm" onClick={load} disabled={busy || !pasted.trim()} data-testid="load-link">
						{busy ? 'Loading…' : 'Load'}
					</Button>
				</div>
				{error ? (
					<p className="text-destructive text-xs" data-testid="resolve-error">
						{error}
					</p>
				) : (
					<p className="text-muted-foreground text-xs">
						An unmasked <span className="font-mono">S…A…D…</span> link carries three ids and no item data — resolving
						one needed a Game Coordinator round trip Valve has shut down, so nobody can read it.
					</p>
				)}
			</div>
		</section>
	)
}
