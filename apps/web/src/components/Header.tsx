import type { Route } from '../router';
import { HubSound } from './HubSound';

const NAV: Array<{ href: string; label: string; match: Route['name'][] }> = [
    { href: '/expositions', label: 'Expositions', match: ['list', 'wing', 'exhibit'] },
    { href: '/visites', label: 'Visites guidées', match: ['tours'] },
    { href: '/collections', label: 'Collections', match: ['collections'] },
    { href: '/a-propos', label: 'À propos', match: ['about', 'privacy', 'legal', 'statistics'] }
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

export function Header ({ route, onSettings }: { route: Route; onSettings: () => void })
{
    return (
        <header className="site-header" data-platform="site-header">
            <a className="brand" href="/" aria-label="MUSEA 2046, retour à l’accueil" aria-current={route.name === 'lobby' ? 'page' : undefined}>
                <Logo />
                <span><strong>MUSEA 2046</strong><small>Le musée d’un futur que nous avons vécu</small></span>
            </a>
            <nav className="site-nav" aria-label="Navigation principale">
                <ul>
                    {NAV.map((n) => (
                        <li key={n.href} className={n.href === '/a-propos' ? 'site-nav__secondary' : undefined}>
                            <a href={n.href} aria-current={n.match.includes(route.name) ? (route.name === 'wing' || route.name === 'exhibit' ? 'location' : 'page') : undefined}>{n.label}</a>
                        </li>
                    ))}
                </ul>
            </nav>
            <div className="site-header__controls">
                <HubSound active={route.name === 'lobby'} />
                <button type="button" className="btn btn--small" aria-label="Réglages et pause" onClick={onSettings}>Réglages</button>
            </div>
        </header>
    );
}
