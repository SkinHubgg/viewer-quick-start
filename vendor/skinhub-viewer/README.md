# Vendored `@skinhub/viewer`

**Not written by hand, and not the place to edit the viewer.** This is a build of
[`@skinhub/viewer`](https://github.com/SkinHubgg/skinhub-viewer) v0.1.0, checked in so that this
quick-start installs from a clean clone while the package is still unpublished.

Regenerate with `bun run vendor:viewer`. Delete the whole `vendor/` directory once the package is on
npm and change the dependency to `"@skinhub/viewer": "^0.1.0"`.

One edit is applied on the way in: the `bun` export condition is stripped, because it resolves to
`src/` and only `dist/` is vendored.
