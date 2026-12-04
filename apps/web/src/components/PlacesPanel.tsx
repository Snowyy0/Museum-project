import { getWing, exhibitsInWing, type WingId } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { useStore, store, announce } from '../state/store';
import { guideEmptyYear } from '../guide';
import type { Place } from '../places';

interface Props {
    title: string;
    intro?: string;
    places: Place[];
    onCommand: (place: Place) => void;
    wingId?: WingId;
    gallery: number;
    galleryCount: number;
    onGallery: (direction: -1 | 1) => void;
}

/** HTML twin of the scene: every door, case, terminal and guide as an ordinary link or button. */
export function PlacesPanel ({ title, intro, places, onCommand, wingId, gallery, galleryCount, onGallery }: Props)
{
    const nearPlace = useStore((s) => s.nearPlace);
    const restored = useStore((s) => s.restored);
    const yearFilter = useStore((s) => s.yearFilter);
    const wing = wingId ? getWing(wingId) : null;
    const inWing = wingId ? exhibitsInWing(catalogue, wingId) : [];
    const visible = places.filter((p) => {
        if (p.kind !== 'case' || yearFilter === null) return true;
        return catalogue.byId.get(p.id.replace(/^case-/, ''))?.year === yearFilter;
    });
    const caseCount = visible.filter((p) => p.kind === 'case').length;

    const caseLabel = (count: number): string => `${count} ${count === 1 ? 'souvenir' : 'souvenirs'}`;

    const setYear = (value: string): void => {
        const year = value === '' ? null : Number(value);
        store.set({ yearFilter: year });
        if (year === null) { announce(`Toute l’aile est affichée. ${caseLabel(inWing.length)}.`); return; }
        const count = inWing.filter((e) => e.year === year).length;
        announce(count === 0 ? `Aucun souvenir pour ${year}.` : `${caseLabel(count)} pour ${year}.`);
        if (count === 0) guideEmptyYear(year);
    };

    return (
        <section className="panel" id="lieu" tabIndex={-1} aria-labelledby="lieu-titre">
            <h1 id="lieu-titre" data-platform="place-sign">{title}</h1>
            {intro && <p>{intro}</p>}
            {wing && (
                <div className="wing-tools">
                    <div className="field">
                        <label htmlFor="year-select">Filtrer par année</label>
                        <select id="year-select" value={yearFilter ?? ''} onChange={(e) => setYear(e.target.value)} aria-describedby="year-help">
                            <option value="">Toutes les années</option>
                            {Array.from({ length: wing.to - wing.from + 1 }, (_, i) => wing.from + i).map((y) => <option key={y} value={y}>{y}</option>)}
                        </select>
                        <small id="year-help">{yearFilter === null ? `${caseLabel(inWing.length)} dans l’aile` : `${caseLabel(caseCount)} pour ${yearFilter}`}</small>
                    </div>
                    {yearFilter !== null && caseCount === 0 && (
                        <p role="note" className="flush">
                            Aucun souvenir pour cette année.{' '}
                            <button type="button" className="btn btn--small" onClick={() => setYear('')}>Voir toute l’aile</button>
                        </p>
                    )}
                    <a className="btn btn--small" href="/expositions">Vue en liste</a>
                </div>
            )}
            {galleryCount > 1 && (
                <nav className="gallery-controls" aria-label="Salles de l’aile">
                    <button type="button" className="btn btn--small" disabled={gallery === 0} onClick={() => onGallery(-1)}>Salle précédente</button>
                    <span role="status">Salle {gallery + 1} sur {galleryCount}</span>
                    <button type="button" className="btn btn--small" disabled={gallery + 1 === galleryCount} onClick={() => onGallery(1)}>Salle suivante</button>
                </nav>
            )}
            <h2 className="sr-only">Dans ce lieu</h2>
            <ul className="places">
                {visible.map((p) => {
                    const exhibitId = p.kind === 'case' ? p.id.replace(/^case-/, '') : null;
                    const state = exhibitId ? (restored.includes(exhibitId) ? ' · restauré' : ' · à restaurer') : '';
                    const content = (
                        <span>
                            {p.label}
                            {(p.detail || state) && <span className="place-meta">{p.detail}{state}</span>}
                            {nearPlace === p.id && <span className="place-meta">Tu es juste devant.</span>}
                        </span>
                    );
                    const cls = `btn${nearPlace === p.id ? ' is-near' : ''}`;
                    return (
                        <li key={p.id}>
                            {p.href
                                ? <a className={cls} href={p.href} data-place={p.id} data-platform={p.id}>{content}</a>
                                : <button type="button" className={cls} data-place={p.id} data-platform={p.id} onClick={() => onCommand(p)}>{content}</button>}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
