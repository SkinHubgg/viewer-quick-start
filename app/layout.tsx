import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import './globals.css'

export const metadata: Metadata = {
	title: 'SkinHub picker - reference integration',
	description: 'A CS2 skin picker built on @skinhub/cdn and @skinhub/viewer, ending in an inspect link.',
}

const RootLayout = ({ children }: { children: ReactNode }) => (
	<html lang="en" className="dark">
		<body className="antialiased">{children}</body>
	</html>
)

export default RootLayout
