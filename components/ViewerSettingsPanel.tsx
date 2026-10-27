'use client'

import { MAP_NAMES, type ViewerBackground, type ViewerInteractions, type ViewerSettings } from '@skinhub/viewer'

import { NumberSlider } from '@/components/StickerPanel'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'

/**
 * *** THE SETTINGS AN INTEGRATOR ACTUALLY REACHES FOR. ***
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** THE FOUR SETTING GROUPS ARE SHALLOW-MERGED PER GROUP, IN THE FRAME. ***
 *
 * `settings={{ quality: { bloom: 0 } }}` keeps the camera, the environment and the other four quality
 * fields. The merge happens on the far side, through the same code the URL goes through - so a value
 * this package has never heard of and a value it sets are written by the same applier, and there is
 * no second set of defaults on the host free to drift from the real ones.
 *
 * A COROLLARY WORTH KNOWING: dropping a group from the object does NOT reset it. There is no way to
 * say "unset" over the wire, so a conditional `settings` object is additive, not destructive.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** `map` IS THE LIGHT. `background` IS THE PICTURE. THEY ARE SEPARATE ON PURPOSE. ***
 *
 * Naming a map under `environment.map` lights your item with the probe and sun CS2 bakes into that
 * map's own menu scene. Naming one under `environment.background` shows that map's VIDEO PLATE, which
 * is a 30-60 MB download.
 *
 * *** THE COMMON EMBED IS A MAP'S LIGHT WITH A TRANSPARENT BACKGROUND *** - `background:
 * 'transparent'` is the default, mounts no video element at all, and lets the canvas composite
 * straight over your page.
 *
 * Two things that surprise people, both worth stating before they are discovered:
 *   - bloom outside the item's outline is ADDITIVE light with no alpha, so over a transparent page
 *     there is nothing for it to add to and the halo reads weaker than over a map. That is why
 *     `bloomSpill` ships at `0` in the embed where the SkinHub site itself runs `1`.
 *   - a transparent iframe is NOT click-through. It takes pointer events over its whole rectangle,
 *     so your own UI has to live outside the frame.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * *** `bloom: 0` IS A DIFFERENT CODE PATH, NOT THE SAME ONE AT ZERO STRENGTH. *** No post-processing
 * chain is mounted and no offscreen target is allocated - so it is genuinely the cheaper option, and
 * a page with a grid of viewers wants it. `antialias` is only reachable while bloom is above 0:
 * with bloom off the scene renders straight to the canvas, whose antialiasing was fixed when the GL
 * context was created. `bloom: 0, antialias: false` is not an error and is not honoured either.
 */

const TRANSPARENT = 'transparent' as const

export const ViewerSettingsPanel = ({
	settings,
	onSettings,
	interactions,
	onInteractions,
}: {
	settings: ViewerSettings
	onSettings: (next: ViewerSettings) => void
	interactions: ViewerInteractions
	onInteractions: (next: ViewerInteractions) => void
}) => {
	const quality = settings.quality ?? {}
	const environment = settings.environment ?? {}
	const overlays = settings.overlays ?? {}

	return (
		<section className="space-y-4">
			<h3 className="text-sm font-semibold">Viewer settings</h3>

			<NumberSlider
				label="Bloom"
				hint="0 disables the whole chain · 1 is CS2's look"
				value={quality.bloom ?? 1}
				min={0}
				max={4}
				step={0.1}
				digits={1}
				onChange={bloom => onSettings({ ...settings, quality: { ...quality, bloom } })}
			/>

			<NumberSlider
				label="Bloom spill"
				hint="light past the item's outline · ignored while bloom is 0"
				value={quality.bloomSpill ?? 0}
				min={0}
				max={3}
				step={0.1}
				digits={1}
				disabled={(quality.bloom ?? 1) === 0}
				onChange={bloomSpill => onSettings({ ...settings, quality: { ...quality, bloomSpill } })}
			/>

			<div className="space-y-1.5">
				<Label className="text-xs">
					Lighting<span className="text-muted-foreground font-normal">· which map's probe and sun</span>
				</Label>
				<Select
					value={environment.map === null ? 'none' : (environment.map ?? 'Ancient (Day)')}
					onValueChange={value =>
						onSettings({
							...settings,
							environment: { ...environment, map: value === 'none' ? null : (value as (typeof MAP_NAMES)[number]) },
						})
					}
				>
					<SelectTrigger className="h-8">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="none">Reference rig (calibrated)</SelectItem>
						{MAP_NAMES.map(map => (
							<SelectItem key={map} value={map}>
								{map}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>

			<div className="space-y-1.5">
				<Label className="text-xs">
					Background<span className="text-muted-foreground font-normal">· a map here is a 30-60 MB video</span>
				</Label>
				<Select
					value={environment.background ?? TRANSPARENT}
					onValueChange={value => onSettings({ ...settings, environment: { ...environment, background: value as ViewerBackground } })}
				>
					<SelectTrigger className="h-8">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={TRANSPARENT}>Transparent (default)</SelectItem>
						{MAP_NAMES.map(map => (
							<SelectItem key={map} value={map}>
								{map}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>

			<div className="space-y-2 border-t pt-3">
				<p className="text-muted-foreground text-xs">
					Interactions. Orbit and zoom are on by default; <span className="text-foreground">editing is off</span>, because
					a viewer that silently let a visitor move a sticker would desynchronise your database.
				</p>
				<Toggle
					label="Orbit"
					checked={interactions.orbit ?? true}
					onChange={orbit => onInteractions({ ...interactions, orbit })}
				/>
				<Toggle
					label="Wheel zoom"
					checked={interactions.zoom ?? true}
					onChange={zoom => onInteractions({ ...interactions, zoom })}
				/>
				<Toggle
					label="Drag stickers"
					hint="fires onChange - handle it or you lose the edit"
					checked={interactions.dragStickers ?? false}
					onChange={dragStickers => onInteractions({ ...interactions, dragStickers })}
				/>
				<Toggle
					label="Drag charm"
					checked={interactions.dragCharm ?? false}
					onChange={dragCharm => onInteractions({ ...interactions, dragCharm })}
				/>
			</div>

			<div className="space-y-2 border-t pt-3">
				<p className="text-muted-foreground text-xs">
					Overlays are independent of dragging: handles with no dragging shows where a sticker sits, dragging with no
					handles gives invisible hit targets for a host drawing its own guides.
				</p>
				<Toggle
					label="Sticker handles"
					checked={overlays.stickerGizmo ?? false}
					onChange={stickerGizmo => onSettings({ ...settings, overlays: { ...overlays, stickerGizmo } })}
				/>
				<Toggle
					label="Charm handle"
					checked={overlays.charmGizmo ?? false}
					onChange={charmGizmo => onSettings({ ...settings, overlays: { ...overlays, charmGizmo } })}
				/>
			</div>
		</section>
	)
}

const Toggle = ({
	label,
	hint,
	checked,
	onChange,
}: {
	label: string
	hint?: string
	checked: boolean
	onChange: (value: boolean) => void
}) => (
	<div className="flex items-center justify-between gap-3">
		<Label className="text-xs">
			{label}
			{hint ? <span className="text-muted-foreground font-normal">· {hint}</span> : null}
		</Label>
		<Switch checked={checked} onCheckedChange={onChange} />
	</div>
)
