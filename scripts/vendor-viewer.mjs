/**
 * *** REGENERATES `vendor/skinhub-viewer/`. DELETE THIS FILE THE DAY `@skinhub/viewer` IS ON NPM. ***
 *
 * `@skinhub/cdn` is installed from the registry like any other dependency. `@skinhub/viewer` is not
 * published yet, and this repository has to install from a CLEAN CLONE with nothing else checked out
 * beside it - so a build of the package is vendored in, and `package.json` points at it with
 * `file:./vendor/skinhub-viewer`, a path INSIDE this repository.
 *
 * The alternatives were all worse, and each was measured rather than assumed:
 *
 *   `"@skinhub/viewer": "^0.1.0"`          `bun install` dies: `GET .../@skinhub%2fviewer - 404`.
 *   `"file:../viewer-package"`             works only on a machine that happens to have the sibling
 *                                          checkout, which is exactly what a quick-start must not need.
 *   `"github:SkinHubgg/skinhub-viewer"`    the viewer repo gitignores `dist/` and has no `prepare`
 *                                          script, so a git install arrives with no build in it.
 *
 * *** WHEN THE PACKAGE IS PUBLISHED, THIS IS A THREE-LINE CHANGE: *** delete `vendor/`, delete this
 * script and its `vendor:viewer` entry, and set the dependency to `"@skinhub/viewer": "^0.1.0"`.
 * Nothing else in the repository refers to any of it.
 *
 *     SKINHUB_VIEWER_PATH=../viewer-package node scripts/vendor-viewer.mjs
 */

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const source = process.env.SKINHUB_VIEWER_PATH ?? join(root, '..', 'viewer-package')
const target = join(root, 'vendor', 'skinhub-viewer')

if (!existsSync(join(source, 'dist')))
	throw new Error(
		`No build at ${join(source, 'dist')}. Run \`bun run build\` in the viewer package first - its build starts with \`rm -rf dist\`, so an interrupted one leaves nothing to copy.`,
	)

rmSync(target, { recursive: true, force: true })
mkdirSync(join(target, 'dist'), { recursive: true })

/*
 * `.js` and `.d.ts` only. The `.map` files are half the tree and point at `src/`, which is not
 * vendored - a source map resolving to nothing is worse than no source map.
 */
let copied = 0
for (const file of readdirSync(join(source, 'dist'))) {
	if (!file.endsWith('.js') && !file.endsWith('.d.ts')) continue
	cpSync(join(source, 'dist', file), join(target, 'dist', file))
	copied++
}

/*
 * *** THE `bun` EXPORT CONDITION IS STRIPPED, AND THAT IS THE ONE EDIT MADE TO THE MANIFEST. ***
 *
 * The published package resolves `bun` to `./src/*.ts` so that a Bun consumer runs the TypeScript
 * directly. Only `dist` is vendored here, so leaving that condition in would point Bun at files that
 * do not exist - and Next runs under the `import` condition anyway, so nothing is lost.
 */
const manifest = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'))
for (const entry of Object.values(manifest.exports ?? {})) if (entry && typeof entry === 'object') delete entry.bun

delete manifest.scripts
delete manifest.devDependencies
delete manifest.publishConfig
manifest.files = ['dist']

writeFileSync(join(target, 'package.json'), `${JSON.stringify(manifest, null, '\t')}\n`)

writeFileSync(
	join(target, 'README.md'),
	`# Vendored \`@skinhub/viewer\`

**Not written by hand, and not the place to edit the viewer.** This is a build of
[\`@skinhub/viewer\`](https://github.com/SkinHubgg/skinhub-viewer) v${manifest.version}, checked in so that this
quick-start installs from a clean clone while the package is still unpublished.

Regenerate with \`bun run vendor:viewer\`. Delete the whole \`vendor/\` directory once the package is on
npm and change the dependency to \`"@skinhub/viewer": "^${manifest.version}"\`.

One edit is applied on the way in: the \`bun\` export condition is stripped, because it resolves to
\`src/\` and only \`dist/\` is vendored.
`,
)

console.log(`[vendor-viewer] @skinhub/viewer@${manifest.version} → vendor/skinhub-viewer (${copied} files)`)
