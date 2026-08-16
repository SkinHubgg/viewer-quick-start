'use client'

import { WEAR_TIERS } from '@skinhub/cdn/query'

import { NumberSlider } from '@/components/StickerPanel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { floatRangeFor, wearOf } from '@/lib/item'
import type { EditorItem } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * *** FLOAT, SEED, STATTRAK AND THE NAME PLATE - the four "cheap" item fields. ***
 *
 * All four update IN PLACE in the viewer: no loading card, no reload, no dropped frames. Only the
 * weapon, the paint kit, the legacy-mesh flag and the view go behind the loading gate. That is
 * measured across the frame boundary at 140 float messages over 93 drawn frames with zero covered
 * frames, so the float slider below is genuinely safe to drive at 60 Hz.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** THE FLOAT SLIDER RUNS OVER THE KIT'S RANGE, NOT 0..1, AND THAT IS THE POINT. ***
 *
 * Each paint kit declares `wear_remap_min`/`wear_remap_max`, which the exporter publishes as
 * `min_float`/`max_float`. The renderer CLAMPS into that range rather than remapping, so a 0..1
 * slider on a kit that stops at 0.4 has a dead second half and shows the user a number the item can
 * never have. Taking the range off the row is one line and removes the whole class of bug.
 *
 * The wear TIER is then `wearTierForFloat`. Those five cut points are not in `items_game.json` -
 * measured, the strings `0.07`, `0.15`, `0.38` and `0.45` appear zero times in that 6.5 MB file, so
 * every marketplace has to carry them. The package does, and reproduces the exporter's own `wears`
 * array on 2,106 of 2,106 rows that have one.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** STATTRAK IS ONE FIELD, NOT A BOOLEAN AND A COUNT. *** The game has no StatTrak-with-no-count,
 * and `0` is a real, legal, freshly-minted counter that is NOT the same as "no counter". So the state
 * is `number | false`, and the switch below writes `0` or `false` rather than toggling a flag beside
 * a number that then has to mean something when the flag is off.
 */
export const ItemPanel = ({ item, onChange }: { item: EditorItem; onChange: (next: EditorItem) => void }) => {
	const range = floatRangeFor(item.skin)
	const tier = wearOf(item.float)
	const hasWear = item.skin.wears.length > 0

	return (
		<section className="space-y-4">
			<h3 className="text-sm font-semibold">Item</h3>

			{/* ── float ─────────────────────────────────────────────────────────────────────── */}
			<div className="space-y-2">
				<div className="flex items-baseline justify-between gap-2">
					<Label className="text-xs">
						Float
						<span className="text-muted-foreground font-normal">
							· kit range {range.min} – {range.max}
						</span>
					</Label>
					<span className="font-mono text-xs tabular-nums">{item.float.toFixed(6)}</span>
				</div>
				<NumberSlider
					label=""
					value={item.float}
					min={range.min}
					max={range.max}
					step={0.0001}
					digits={4}
					disabled={!hasWear}
					onChange={float => onChange({ ...item, float })}
				/>
				<div className="flex flex-wrap gap-1">
					{hasWear ? (
						WEAR_TIERS.map(candidate => {
							/* A tier the kit cannot reach: its window does not overlap the kit's range. */
							const reachable = item.skin.wears.includes(candidate.short)
							return (
								<Button
									key={candidate.id}
									size="xs"
									variant={candidate.id === tier.id ? 'default' : 'outline'}
									disabled={!reachable}
									className={cn(!reachable && 'opacity-40')}
									onClick={() =>
										onChange({
											...item,
											// Land just inside the tier, and inside the kit's own range.
											float: Math.min(range.max, Math.max(range.min, candidate.min + 0.001)),
										})
									}
								>
									{candidate.short}
								</Button>
							)
						})
					) : (
						<p className="text-muted-foreground text-xs">
							This is one of the 55 finish-less rows - no paint kit, so no wear and no float range.
						</p>
					)}
				</div>
				{hasWear ? (
					<p className="text-muted-foreground text-xs">
						Currently <span className="text-foreground font-medium">{tier.name}</span> ({tier.short}) · tier window{' '}
						{tier.min} – {tier.max}
					</p>
				) : null}
			</div>

			{/* ── seed ──────────────────────────────────────────────────────────────────────── */}
			<NumberSlider
				label="Paint seed"
				hint="which roll of the finish this is"
				value={item.seed}
				min={0}
				max={1000}
				step={1}
				digits={0}
				onChange={seed => onChange({ ...item, seed })}
			/>

			{/* ── stattrak ──────────────────────────────────────────────────────────────────── */}
			<div className="space-y-2">
				<div className="flex items-center justify-between gap-2">
					<Label htmlFor="stattrak" className="text-xs">
						StatTrak™
						{!item.skin.statTrak ? (
							<Badge variant="outline" className="text-[10px]">
								not available on this finish
							</Badge>
						) : null}
					</Label>
					<Switch
						id="stattrak"
						checked={item.statTrak !== false}
						onCheckedChange={on => onChange({ ...item, statTrak: on ? 0 : false })}
					/>
				</div>
				{item.statTrak !== false ? (
					<Input
						type="number"
						min={0}
						value={item.statTrak}
						onChange={event => onChange({ ...item, statTrak: Math.max(0, Number(event.target.value) || 0) })}
						className="h-8"
					/>
				) : null}
			</div>

			{/* ── name plate ────────────────────────────────────────────────────────────────── */}
			<div className="space-y-1.5">
				<Label htmlFor="nametag" className="text-xs">
					Name plate<span className="text-muted-foreground font-normal">· the game shows 20 characters</span>
				</Label>
				<Input
					id="nametag"
					value={item.nameTag ?? ''}
					maxLength={20}
					placeholder="empty removes the plate"
					onChange={event => onChange({ ...item, nameTag: event.target.value || null })}
					className="h-8"
				/>
			</div>
		</section>
	)
}
