// Data URLs of the procedural exhibit illustrations, filled at boot, for the HTML plaques and cards.
const urls = new Map<string, string>();
const listeners = new Set<() => void>();
let version = 0;

export function setArtUrls (entries: Array<[string, string]>): void
{
    entries.forEach(([k, v]) => urls.set(k, v));
    version++;
    listeners.forEach((l) => l());
}
export const getArtUrl = (art: string): string | undefined => urls.get(art);
export const artVersion = (): number => version;
export function subscribeArt (l: () => void): () => void
{
    listeners.add(l);
    return () => listeners.delete(l);
}
