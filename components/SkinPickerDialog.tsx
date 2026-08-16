'use client'

import { SKIN_CATEGORIES, type SkinCategoryKey } from '@skinhub/cdn/query'
import { SearchIcon } from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useDebounced, useJson } from '@/hooks/useJson'
import { cn } from '@/lib/utils'
import type { SkinOption, SkinsResponse, WeaponType, WeaponsResponse } from '@/lib/types'

/**
 * *** THE PICKER. A MODAL OVER THE REAL CATALOGUE - 2,161 FINISHES, 63 WEAPONS, 7 CATEGORIES. ***
 *
 * Three panes, left to right: category → weapon → finish. That is the shape the data already has,
 * which is the point: `listCategories`, `listWeaponTypes` and `skinsForWeapon` in `@skinhub/cdn/query`
 * were written for exactly this screen, and none of them fetches - they take the rows as an argument,
 * so the same three calls work over the CDN's copy, a database mirror, or an already-narrowed list.
 *
 * *** THE CATEGORY ORDER IS `SKIN_CATEGORIES`, WHICH IS THE ORDER A LOADOUT SCREEN LISTS THEM ***
 * (rifles, smgs, heavy, pistols, knives, gloves, equipment) - not alphabetical and not row-count. The
 * API hands them back in that order already; the constant is imported so the labels below can be
 * keyed off a closed union and stay exhaustive.
 *
 * *** KNIVES AND GLOVES ARE NOT SPECIAL-CASED, *** because in the data they are not special: all 576
 * melee rows and all 94 glove rows live in `skins.json` alongside the guns. There is no second fetch
 * and no second code path.
 */

const CATEGORY_LABELS: Record<SkinCategoryKey, string> = {
	rifles: 'Rifles',
	smgs: 'SMGs',
	heavy: 'Heavy',
	pistols: 'Pistols',
	knives: 'Knives',
	gloves: 'Gloves',
	equipment: 'Equipment',
}

export const SkinPickerDialog = ({ trigger, onPick }: { trigger: ReactNode; onPick: (skin: SkinOption) => void }) => {
	const [open, setOpen] = useState(false)
	const [category, setCategory] = useState<SkinCategoryKey>('rifles')
	const [defindex, setDefindex] = useState<number | null>(7) // AK-47
	const [search, setSearch] = useState('')
	const debouncedSearch = useDebounced(search)

	const { data: catalogue, loading: loadingCatalogue } = useJson<WeaponsResponse>(open ? '/api/weapons' : null)

	/*
	 * *** SEARCHING SEARCHES EVERYTHING, NOT THE SELECTED WEAPON. *** A user typing "asiimov" wants the
	 * AWP one too. So the weapon filter is dropped while there is a query - which is also why the
	 * finish tiles carry their weapon's name.
	 */
	const skinsUrl = open
		? debouncedSearch.trim()
			? `/api/skins?q=${encodeURIComponent(debouncedSearch.trim())}`
			: defindex
				? `/api/skins?defindex=${defindex}`
				: null
		: null

	const { data: skinsData, loading: loadingSkins } = useJson<SkinsResponse>(skinsUrl)

	const weapons = useMemo<WeaponType[]>(
		() => (catalogue?.weapons ?? []).filter(weapon => weapon.category === category),
		[catalogue, category],
	)

	const pick = (skin: SkinOption) => {
		onPick(skin)
		setOpen(false)
	}

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>{trigger}</DialogTrigger>
			<DialogContent className="h-[min(80vh,44rem)] max-w-5xl grid-rows-[auto_1fr] p-0">
				<DialogHeader className="border-b px-6 pt-6 pb-4">
					<DialogTitle>Pick an item</DialogTitle>
					<DialogDescription>
						{catalogue
							? `${catalogue.weapons.length} weapon types across ${catalogue.categories.length} categories, from skins.json.`
							: 'Loading the catalogue…'}
					</DialogDescription>
					<div className="relative mt-3">
						<SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
						<Input
							autoFocus
							value={search}
							onChange={event => setSearch(event.target.value)}
							placeholder="Search every finish by name — asiimov, fade, doppler…"
							className="pl-9"
						/>
					</div>
				</DialogHeader>

				<div className="grid min-h-0 grid-cols-[10rem_13rem_1fr]">
					{/* ── categories ─────────────────────────────────────────────────────────── */}
					<nav className="overflow-y-auto border-r p-2">
						{SKIN_CATEGORIES.map(key => {
							const summary = catalogue?.categories.find(entry => entry.key === key)
							if (!summary) return null
							return (
								<button
									key={key}
									type="button"
									onClick={() => {
										setCategory(key)
										setSearch('')
										const first = catalogue?.weapons.find(weapon => weapon.category === key)
										setDefindex(first?.defindex ?? null)
									}}
									className={cn(
										'hover:bg-accent flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm',
										category === key && !search && 'bg-accent font-medium',
									)}
								>
									{CATEGORY_LABELS[key]}
									<span className="text-muted-foreground text-xs tabular-nums">{summary.skinCount}</span>
								</button>
							)
						})}
						{loadingCatalogue ? <p className="text-muted-foreground px-2.5 py-1.5 text-sm">Loading…</p> : null}
					</nav>

					{/* ── weapon types ───────────────────────────────────────────────────────── */}
					<nav className="overflow-y-auto border-r p-2">
						{weapons.map(weapon => (
							<button
								key={weapon.defindex}
								type="button"
								onClick={() => {
									setDefindex(weapon.defindex)
									setSearch('')
								}}
								className={cn(
									'hover:bg-accent flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-sm',
									defindex === weapon.defindex && !search && 'bg-accent font-medium',
								)}
							>
								<span className="truncate">{weapon.name}</span>
								<span className="text-muted-foreground shrink-0 text-xs tabular-nums">{weapon.skinCount}</span>
							</button>
						))}
					</nav>

					{/* ── finishes ───────────────────────────────────────────────────────────── */}
					<div className="overflow-y-auto p-3">
						{loadingSkins ? <p className="text-muted-foreground p-3 text-sm">Loading finishes…</p> : null}
						<div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2">
							{(skinsData?.skins ?? []).map(skin => (
								<button
									key={skin.id}
									type="button"
									onClick={() => pick(skin)}
									className="hover:bg-accent group relative flex flex-col gap-1 rounded-lg border p-2 text-left"
									style={{ borderColor: `${skin.rarityColor}55` }}
								>
									{/* A plain <img>: these are absolute CDN URLs, and `ImageUrl` can be `''`. */}
									{skin.image ? (
										<img src={skin.image} alt="" className="h-16 w-full object-contain" loading="lazy" />
									) : (
										<div className="text-muted-foreground flex h-16 items-center justify-center text-xs">no icon</div>
									)}
									<span className="truncate text-xs font-medium">{skin.name}</span>
									<span className="text-muted-foreground flex items-center gap-1 truncate text-[11px]">
										<span
											className="inline-block size-2 shrink-0 rounded-full"
											style={{ backgroundColor: skin.rarityColor }}
										/>
										{search ? skin.weaponName : skin.rarityName}
									</span>
									<div className="flex flex-wrap gap-1">
										{skin.vanilla ? (
											<Badge variant="outline" className="text-[10px]">
												vanilla
											</Badge>
										) : null}
										{skin.phase ? (
											<Badge variant="secondary" className="text-[10px]">
												{skin.phase}
											</Badge>
										) : null}
										{skin.statTrak ? (
											<Badge variant="outline" className="text-[10px]">
												ST
											</Badge>
										) : null}
										{/* `canBeSouvenir`, not `skin.souvenir` — see lib/skin-option.ts. */}
										{skin.souvenir ? (
											<Badge variant="outline" className="text-[10px]">
												Souvenir
											</Badge>
										) : null}
										{skin.legacyModel ? (
											<Badge variant="outline" className="text-[10px]">
												legacy
											</Badge>
										) : null}
									</div>
								</button>
							))}
						</div>
						{!loadingSkins && (skinsData?.skins.length ?? 0) === 0 ? (
							<p className="text-muted-foreground p-3 text-sm">Nothing matched.</p>
						) : null}
					</div>
				</div>
			</DialogContent>
		</Dialog>
	)
}

/** The default trigger, so a host page is one line. */
export const SkinPickerButton = ({ label, onPick }: { label: string; onPick: (skin: SkinOption) => void }) => (
	<SkinPickerDialog trigger={<Button variant="outline">{label}</Button>} onPick={onPick} />
)
