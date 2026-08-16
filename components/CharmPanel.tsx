'use client'

import { SearchIcon, Trash2Icon } from 'lucide-react'
import { useMemo, useState } from 'react'

import { NumberSlider } from '@/components/StickerPanel'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useJson } from '@/hooks/useJson'
import type { CharmsResponse, EditorItem, StickerOption } from '@/lib/types'

/**
 * *** THE CHARM. ONE PER WEAPON, WITH ITS OWN SEED AND ITS OWN THREE-AXIS PLACEMENT. ***
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** `seed` IS NOT A VARIANT - IT IS A COLOURWAY. *** It rides the protobuf field a sticker calls
 * `pattern`, because a charm reuses the sticker message (`CEconItemPreviewDataBlock.keychains`, field
 * 20). In the renderer it drives a hue/saturation/brightness adjust on the charm's own albedo, so two
 * charms with the same `id` and different seeds are the SAME model in different colours.
 *
 * *** THE OFFSET IS THREE AXES, NOT TWO. *** A sticker lives on a surface and has `offset_x/y`; a
 * charm hangs in space off the weapon's charm anchor and uses the message's `offset_z` for real.
 * Values outside the authored charm region are pulled back into it by the renderer rather than
 * rejected, so a slider cannot produce an invalid item - but it can produce one that does not move
 * as far as the number suggests.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** KNIVES HAVE NO CHARM ANCHOR AND GLOVES CARRY NOTHING AT ALL. *** A charm sent with a knife is
 * ignored by the renderer rather than reported, which is the worst kind of silence - the link you
 * built is valid, the picture just never changes. The control is disabled instead.
 */
export const CharmPanel = ({
	item,
	onChange,
	disabled,
	disabledReason,
}: {
	item: EditorItem
	onChange: (next: EditorItem) => void
	disabled: boolean
	disabledReason: string
}) => {
	const [picking, setPicking] = useState(false)

	if (disabled)
		return (
			<section className="space-y-2">
				<h3 className="text-sm font-semibold">Charm</h3>
				<p className="text-muted-foreground text-sm">{disabledReason}</p>
			</section>
		)

	const charm = item.charm
	/* A new tuple per change - `offset` is readonly, matching `SkinViewerCharm['offset']`. */
	const setOffset = (axis: 0 | 1 | 2, value: number) => {
		if (!charm) return
		const offset = [0, 1, 2].map(index => (index === axis ? value : charm.offset[index])) as [number, number, number]
		onChange({ ...item, charm: { ...charm, offset } })
	}

	return (
		<section className="space-y-3">
			<div className="flex items-center justify-between">
				<h3 className="text-sm font-semibold">Charm</h3>
				{charm ? (
					<Button size="xs" variant="ghost" onClick={() => onChange({ ...item, charm: null })}>
						<Trash2Icon />
					</Button>
				) : null}
			</div>

			{charm ? (
				<div className="space-y-3 rounded-lg border p-3">
					<div className="flex items-center gap-2">
						{charm.image ? <img src={charm.image} alt="" className="size-10 object-contain" /> : null}
						<p className="flex-1 truncate text-sm font-medium">{charm.name}</p>
						<Button size="xs" variant="outline" onClick={() => setPicking(true)}>
							Replace
						</Button>
					</div>

					<NumberSlider
						label="Seed"
						hint="the charm's colourway - `pattern` on the wire"
						value={charm.seed}
						min={0}
						max={100}
						step={1}
						digits={0}
						onChange={seed => onChange({ ...item, charm: { ...charm, seed } })}
					/>
					<NumberSlider
						label="Offset X"
						value={charm.offset[0]}
						min={-3}
						max={3}
						step={0.05}
						onChange={value => setOffset(0, value)}
					/>
					<NumberSlider
						label="Offset Y"
						value={charm.offset[1]}
						min={-3}
						max={3}
						step={0.05}
						onChange={value => setOffset(1, value)}
					/>
					<NumberSlider
						label="Offset Z"
						hint="a charm hangs in space, so this one is real"
						value={charm.offset[2]}
						min={-3}
						max={3}
						step={0.05}
						onChange={value => setOffset(2, value)}
					/>
				</div>
			) : (
				<Button variant="outline" size="sm" onClick={() => setPicking(true)}>
					Add a charm
				</Button>
			)}

			<CharmPickerDialog
				open={picking}
				onOpenChange={setPicking}
				onPick={picked => {
					onChange({
						...item,
						charm: { id: picked.id, name: picked.name, image: picked.image, seed: 0, offset: [0, 0, 0] },
					})
					setPicking(false)
				}}
			/>
		</section>
	)
}

/** 143 rows / 37 KB, so this one is fetched whole and filtered in the browser. */
const CharmPickerDialog = ({
	open,
	onOpenChange,
	onPick,
}: {
	open: boolean
	onOpenChange: (open: boolean) => void
	onPick: (charm: StickerOption) => void
}) => {
	const [search, setSearch] = useState('')
	const { data, loading } = useJson<CharmsResponse>(open ? '/api/charms' : null)

	const charms = useMemo(() => {
		const needle = search.trim().toLowerCase()
		const all = data?.charms ?? []
		return needle ? all.filter(charm => charm.name.toLowerCase().includes(needle)) : all
	}, [data, search])

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="h-[min(70vh,34rem)] max-w-2xl grid-rows-[auto_1fr] p-0">
				<DialogHeader className="border-b px-6 pt-6 pb-4">
					<DialogTitle>Pick a charm</DialogTitle>
					<DialogDescription>{data ? `${data.charms.length} charms.` : 'Loading…'}</DialogDescription>
					<div className="relative mt-3">
						<SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
						<Input
							autoFocus
							value={search}
							onChange={event => setSearch(event.target.value)}
							placeholder="Search charms…"
							className="pl-9"
						/>
					</div>
				</DialogHeader>
				<div className="overflow-y-auto p-3">
					{loading ? <p className="text-muted-foreground p-3 text-sm">Loading…</p> : null}
					<div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2">
						{charms.map(charm => (
							<button
								key={charm.id}
								type="button"
								onClick={() => onPick(charm)}
								className="hover:bg-accent flex flex-col items-center gap-1 rounded-lg border p-2"
							>
								<img src={charm.image} alt="" className="h-14 w-full object-contain" loading="lazy" />
								<span className="line-clamp-2 text-center text-[11px] leading-tight">{charm.name}</span>
							</button>
						))}
					</div>
				</div>
			</DialogContent>
		</Dialog>
	)
}
