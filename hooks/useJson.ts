'use client'

import { useEffect, useState } from 'react'

/**
 * A 20-line `fetch` hook, so this example has no data-fetching library in it.
 *
 * Use SWR, React Query or a server action in your own app - none of what this example teaches
 * depends on which. The one behaviour worth keeping is the `cancelled` flag: the sticker search
 * refires on every keystroke and out-of-order responses would otherwise overwrite each other.
 */
export const useJson = <T,>(url: string | null): { data: T | undefined; loading: boolean; error: string | null } => {
	const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: string | null }>({
		data: undefined,
		loading: url !== null,
		error: null,
	})

	useEffect(() => {
		if (url === null) {
			setState({ data: undefined, loading: false, error: null })
			return
		}

		let cancelled = false
		setState(current => ({ ...current, loading: true, error: null }))

		fetch(url)
			.then(response => {
				if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
				return response.json() as Promise<T>
			})
			.then(data => {
				if (!cancelled) setState({ data, loading: false, error: null })
			})
			.catch((cause: unknown) => {
				if (!cancelled)
					setState({ data: undefined, loading: false, error: cause instanceof Error ? cause.message : String(cause) })
			})

		return () => {
			cancelled = true
		}
	}, [url])

	return state
}

/** Debounce, for the sticker search box. */
export const useDebounced = <T,>(value: T, ms = 250): T => {
	const [debounced, setDebounced] = useState(value)
	useEffect(() => {
		const timer = setTimeout(() => setDebounced(value), ms)
		return () => clearTimeout(timer)
	}, [value, ms])
	return debounced
}
