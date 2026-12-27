export const safePath = (path: string | null | undefined): string | null => (path && /^\/(?![/\\])/.test(path) ? path : null)
