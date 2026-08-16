'use client'

import { STICKER_OFFSET_MAX, STICKER_OFFSET_MIN } from '@skinhub/cdn/placement'
import { SearchIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { useDebounced, useJson } from '@/hooks/useJson'
import { cn } from '@/lib/utils'
import type { EditorItem, StickerOption, StickerSlotState, StickersResponse } from '@/lib/types'

/**
 * *** THE FIVE STICKER SLOTS, WITH POSITION, ROTATION AND WEAR PER SLOT. ***
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** THE OFFSETS ARE A DELTA, NOT A COORDINATE. ***
 *
 * `offsetX`/`offsetY` displace the sticker from the slot's OWN authored home on that weapon, in the
 * weapon's sticker UV space. `0,0` is where the game puts an unmodified applied sticker - which is
 * why a fresh sticker here looks right without the user touching anything.
 *
 * The range is the game's own `g_vStickerNOffset`, `Range2(-0.5,-0.5, 0.5,0.5)`, and it maps 1:1
 * onto the protobuf field with NO conversion. `@skinhub/cdn/placement` exports the two bounds as
 * constants rather than making you copy `0.5` into your slider, and `clampStickerOffset` is the same
 * clamp the encoder applies.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** EVERY FIELD BELOW IS A CHEAP UPDATE. *** Stickers are on the viewer's cheap list, so dragging
 * any of these sliders repaints in place - no loading card, no reload, no dropped frames. Only the
 * weapon, the paint kit and the view go behind the loading gate.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** WHAT THE FRAME DOES NOT CARRY. *** A sticker's `scale` exists in the protobuf and nothing in
 * CS2 ever sets it, so `@skinhub/viewer` does not expose it and `lib/item.ts` pins it to `1`. Its
 * `offset_z` and `tint_id` exist too but have no WeaponPaints column, so they cannot survive a save
 * to that plugin's tables. Neither is a hole you can work around; they are simply not per-sticker
 * state in the game.
 */

const SLOTS = [0, 1, 2, 3, 4] as const

export const StickerPanel = ({
	item,
	onChange,
	editingSlot,
	onEditSlot,
	disabled,
	disabledReason,
}: {
	item: EditorItem
	onChange: (next: EditorItem) => void
	editingSlot: number
	onEditSlot: (slot: number) => void
	disabled: boolean
	disabledReason: string
}) => {
	const [picking, setPicking] = useState<number | null>(null)

	const setSlot = (slot: number, sticker: StickerSlotState | null) =>
		onChange({ ...item, stickers: item.stickers.map((current, index) => (index === slot ? sticker : current)) })

	const patchSlot = (slot: number, patch: Partial<StickerSlotState>) => {
		const current = item.stickers[slot]
		if (current) setSlot(slot, { ...current, ...patch })
	}

	if (disabled)
		return (
			<section className="space-y-2">
				<h3 className="text-sm font-semibold">Stickers</h3>
				<p className="text-muted-foreground text-sm">{disabledReason}</p>
			</section>
		)

	const open = editingSlot >= 0 && editingSlot <= 4 ? item.stickers[editingSlot] : null

	return (
		<section className="space-y-3">
			<h3 className="text-sm font-semibold">Stickers</h3>

			<div className="grid grid-cols-5 gap-2">
				{SLOTS.map(slot => {
					const sticker = item.stickers[slot]
					return (
						<button
							key={slot}
							type="button"
							onClick={() => (sticker ? onEditSlot(editingSlot === slot ? -1 : slot) : setPicking(slot))}
							className={cn(
								'hover:bg-accent relative flex aspect-square items-center justify-center rounded-lg border border-dashed p-1',
								sticker && 'border-solid',
								editingSlot === slot && 'ring-ring ring-2',
							)}
							title={sticker ? sticker.name : `Slot ${slot} - empty`}
						>
							{sticker?.image ? (
								<img src={sticker.image} alt={sticker.name} className="size-full object-contain" />
							) : (
								<span className="text-muted-foreground text-xs">{slot}</span>
							)}
						</button>
					)
				})}
			</div>

			{open && editingSlot >= 0 ? (
				<div className="space-y-3 rounded-lg border p-3">
					<div className="flex items-center justify-between gap-2">
						<p className="truncate text-sm font-medium">{open.name}</p>
						<div className="flex gap-1">
							<Button size="xs" variant="outline" onClick={() => setPicking(editingSlot)}>
								Replace
							</Button>
							<Button
								size="xs"
								variant="ghost"
								onClick={() => {
									setSlot(editingSlot, null)
									onEditSlot(-1)
								}}
							>
								<Trash2Icon />
							</Button>
						</div>
					</div>

					<NumberSlider
						label="Wear"
						hint="0 mint · 1 scraped off"
						value={open.wear}
						min={0}
						max={1}
						step={0.01}
						onChange={wear => patchSlot(editingSlot, { wear })}
					/>
					<NumberSlider
						label="Rotation"
						hint="degrees"
						value={open.rotation}
						min={-180}
						max={180}
						step={1}
						digits={0}
						onChange={rotation => patchSlot(editingSlot, { rotation })}
					/>
					<NumberSlider
						label="Offset X"
						hint="delta on the slot's home"
						value={open.offsetX}
						min={STICKER_OFFSET_MIN}
						max={STICKER_OFFSET_MAX}
						step={0.005}
						digits={3}
						onChange={offsetX => patchSlot(editingSlot, { offsetX })}
					/>
					<NumberSlider
						label="Offset Y"
						hint="delta on the slot's home"
						value={open.offsetY}
						min={STICKER_OFFSET_MIN}
						max={STICKER_OFFSET_MAX}
						step={0.005}
						digits={3}
						onChange={offsetY => patchSlot(editingSlot, { offsetY })}
					/>
				</div>
			) : (
				<p className="text-muted-foreground text-xs">
					Click an empty slot to add a sticker, a filled one to edit it. Turn on “drag stickers” to move them in the
					viewer instead.
				</p>
			)}

			<StickerSearchDialog
				open={picking !== null}
				onOpenChange={value => setPicking(value ? picking : null)}
				onPick={sticker => {
					const slot = picking
					if (slot === null) return
					setSlot(slot, {
						id: sticker.id,
						name: sticker.name,
						image: sticker.image,
						wear: 0,
						rotation: 0,
						offsetX: 0,
						offsetY: 0,
					})
					setPicking(null)
					onEditSlot(slot)
				}}
			/>
		</section>
	)
}

/** 11,788 rows, searched on the server. See `app/api/stickers/route.ts`. */
const StickerSearchDialog = ({
	open,
	onOpenChange,
	onPick,
}: {
	open: boolean
	onOpenChange: (open: boolean) => void
	onPick: (sticker: StickerOption) => void
}) => {
	const [search, setSearch] = useState('')
	const debounced = useDebounced(search)
	const { data, loading } = useJson<StickersResponse>(
		open ? `/api/stickers?q=${encodeURIComponent(debounced.trim())}` : null,
	)

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="h-[min(70vh,36rem)] max-w-3xl grid-rows-[auto_1fr] p-0">
				<DialogHeader className="border-b px-6 pt-6 pb-4">
					<DialogTitle>Pick a sticker</DialogTitle>
					<DialogDescription>
						{data ? `${data.total.toLocaleString()} match - showing ${data.stickers.length}.` : '11,788 stickers.'}
					</DialogDescription>
					<div className="relative mt-3">
						<SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
						<Input
							autoFocus
							value={search}
							onChange={event => setSearch(event.target.value)}
							placeholder="Search stickers - crown, katowice, ibuypower…"
							className="pl-9"
						/>
					</div>
				</DialogHeader>
				<div className="overflow-y-auto p-3">
					{loading ? <p className="text-muted-foreground p-3 text-sm">Searching…</p> : null}
					<div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">
						{(data?.stickers ?? []).map(sticker => (
							<button
								key={sticker.id}
								type="button"
								onClick={() => onPick(sticker)}
								className="hover:bg-accent flex flex-col items-center gap-1 rounded-lg border p-2"
							>
								<img src={sticker.image} alt="" className="h-14 w-full object-contain" loading="lazy" />
								<span className="line-clamp-2 text-center text-[11px] leading-tight">{sticker.name}</span>
							</button>
						))}
					</div>
				</div>
			</DialogContent>
		</Dialog>
	)
}

export const NumberSlider = ({
	label,
	hint,
	value,
	min,
	max,
	step,
	digits = 2,
	disabled,
	onChange,
}: {
	label: string
	hint?: string
	value: number
	min: number
	max: number
	step: number
	digits?: number
	disabled?: boolean
	onChange: (value: number) => void
}) => (
	<div className="space-y-1.5">
		<div className="flex items-baseline justify-between gap-2">
			<Label className="text-xs">
				{label}
				{hint ? <span className="text-muted-foreground font-normal">· {hint}</span> : null}
			</Label>
			<span className="text-muted-foreground text-xs tabular-nums">{value.toFixed(digits)}</span>
		</div>
		<Slider
			value={[value]}
			min={min}
			max={max}
			step={step}
			disabled={disabled}
			onValueChange={([next]) => onChange(next ?? value)}
		/>
	</div>
)
