import { useSyncExternalStore } from 'react';
import { isWingId, type WingId } from '@musea/shared';

export type Route =
    | { name: 'lobby' }
    | { name: 'wing'; wingId: WingId }
    | { name: 'exhibit'; id: string }
    | { name: 'roulette' }
    | { name: 'list' }
    | { name: 'tours' }
    | { name: 'collections' }
    | { name: 'about' }
    | { name: 'privacy' }
    | { name: 'legal' }
    | { name: 'statistics' }
    | { name: 'notfound' };

export function parseRoute (pathname: string): Route
{
    const path = pathname.replace(/\/+$/, '') || '/';
    if (path === '/') return { name: 'lobby' };
    let parts: string[];
    try { parts = path.split('/').filter(Boolean).map(decodeURIComponent); }
    catch { return { name: 'notfound' }; }
    if (parts[0] === 'ailes' && parts.length === 2 && isWingId(parts[1])) return { name: 'wing', wingId: parts[1] };
    if (parts[0] === 'objets' && parts.length === 2) return { name: 'exhibit', id: parts[1] };
    if (parts.length === 1)
    {
        switch (parts[0])
        {
            case 'roulette': return { name: 'roulette' };
            case 'expositions': return { name: 'list' };
            case 'visites': return { name: 'tours' };
            case 'collections': return { name: 'collections' };
            case 'a-propos': return { name: 'about' };
            case 'confidentialite': return { name: 'privacy' };
            case 'mentions-legales': return { name: 'legal' };
            case 'statistiques': return { name: 'statistics' };
        }
    }
    return { name: 'notfound' };
}

const listeners = new Set<() => void>();
let current = typeof location === 'undefined' ? '/' : location.pathname;

function emit (): void
{
    current = location.pathname;
    listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') window.addEventListener('popstate', emit);

export function navigate (path: string, opts: { replace?: boolean } = {}): void
{
    if (path === location.pathname) return;
    if (opts.replace) history.replaceState(null, '', path);
    else history.pushState(null, '', path);
    emit();
}

export function usePathname (): string
{
    return useSyncExternalStore(
        (l) => { listeners.add(l); return () => listeners.delete(l); },
        () => current
    );
}

/** Intercept same-origin link clicks so ordinary <a href> links work without a full reload. */
export function interceptLinks (root: HTMLElement): () => void
{
    const onClick = (e: MouseEvent): void => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const a = (e.target as Element).closest('a');
        if (!a || a.target || a.hash || a.hasAttribute('download') || a.origin !== location.origin || a.dataset.external !== undefined) return;
        e.preventDefault();
        navigate(a.pathname + a.search);
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
}
