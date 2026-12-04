import { useStore, updateSettings, type Settings } from '../state/store';
import type { Route } from '../router';

const NAV: Array<{ href: string; label: string; match: Route['name'][] }> = [
    { href: '/', label: 'Accueil', match: ['lobby'] },
    { href: '/expositions', label: 'Expositions', match: ['list', 'wing', 'exhibit'] },
    { href: '/visites', label: 'Visites guidées', match: ['tours'] },
    { href: '/collections', label: 'Collections', match: ['collections'] },
    { href: '/a-propos', label: 'À propos', match: ['about'] }
];

const SIZES: Array<{ value: Settings['textScale']; label: string; size: string }> = [
    { value: 1, label: 'Texte normal', size: '.8rem' },
    { value: 1.25, label: 'Texte grand', size: '1rem' },
    { value: 1.5, label: 'Texte très grand', size: '1.2rem' }
];

export function Logo ()
{
    return (
        <svg viewBox="0 0 20 20" aria-hidden="true" shapeRendering="crispEdges">
            <rect width="20" height="20" fill="#2b1a14" />
            <path fill="#ffd38a" d="M2 6h16v2H2zM4 3h12v2H4zM6 1h8v2H6zM3 9h2v6H3zM7 9h2v6H7zM11 9h2v6h-2zM15 9h2v6h-2zM2 16h16v2H2z" />
        </svg>
    );
}

export function Header ({ route, onSettings, onDice }: { route: Route; onSettings: () => void; onDice: () => void })
{
    const { settings } = useStore();
    return (
        <header className="site-header">
            <a className="brand" href="/">
                <Logo />
                <span><strong>MUSEA 2046</strong><small>Le musée d’un futur que nous avons vécu</small></span>
            </a>
            <nav className="site-nav" aria-label="Navigation principale">
                <ul>
                    {NAV.map((n) => (
                        <li key={n.href}>
                            <a href={n.href} aria-current={n.match.includes(route.name) ? 'page' : undefined}>{n.label}</a>
                        </li>
                    ))}
                </ul>
            </nav>
            <div className="header-tools">
                <div role="group" aria-label="Taille du texte" style={{ display: 'flex', gap: 4 }}>
                    {SIZES.map((s) => (
                        <button key={s.value} type="button" className="btn btn--small" aria-pressed={settings.textScale === s.value}
                            aria-label={s.label} onClick={() => updateSettings({ textScale: s.value })} style={{ fontSize: s.size, minWidth: 44 }}>
                            A
                        </button>
                    ))}
                </div>
                <button type="button" className="btn btn--small" onClick={onDice} title="Mode hasard : une plaque au hasard (touche R)">Coup de dés</button>
                <button type="button" className="btn btn--small" onClick={onSettings}>Réglages</button>
            </div>
        </header>
    );
}
