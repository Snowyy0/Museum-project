import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FIRST_YEAR, LAST_YEAR, WINGS, ROOM_LABELS, FICTION_LABEL, exhibitsInWing, exhibitPath, type Exhibit } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { useStore, store, type Rarity } from '../state/store';
import { navigate } from '../router';
import { KeysHelp } from './KeysHelp';
import { getArtUrl } from '../game/art/exhibits';
import { getMuseaPortrait } from '../game/art/characters';
import { usesMockVisit } from '../api/visitApi';
import '../styles/museum-pages.css';

function Page ({ title, introduction, room, children }: {
    title: string;
    introduction?: string;
    room?: 'exhibits' | 'tours' | 'collections';
    children: ReactNode;
})
{
    const h = useRef<HTMLHeadingElement>(null);
    useEffect(() => { document.title = `${title} · MUSEA 2046`; h.current?.focus(); }, [title]);
    if (!room) return <div className="page"><h1 ref={h} tabIndex={-1}>{title}</h1>{children}</div>;
    return (
        <div className={`museum-page museum-page--${room}`}>
            <div className="museum-page__inner">
                <header className="museum-heading">
                    <h1 className="museum-frame museum-heading__sign" ref={h} tabIndex={-1}>{title}</h1>
                    {introduction && <p>{introduction}</p>}
                </header>
                {children}
            </div>
        </div>
    );
}

function ExhibitArt ({ exhibit, size = 72 }: { exhibit: Exhibit; size?: number })
{
    const art = exhibit.image ?? getArtUrl(exhibit.art);
    return art ? <img className={`museum-sprite${exhibit.image ? ' museum-sprite--authored' : ''}`} src={art}
        alt="" width={size} height={size} loading="lazy" decoding="async" /> : null;
}

export function ListPage ()
{
    const restored = useStore((s) => s.restored);
    const [wing, setWing] = useState('');
    const [year, setYear] = useState('');
    const selectedWing = WINGS.find((w) => w.id === wing);
    const first = selectedWing?.from ?? FIRST_YEAR;
    const last = selectedWing?.to ?? LAST_YEAR;
    const shelves = (selectedWing ? [selectedWing] : WINGS).map((period) => {
        const entries = exhibitsInWing(catalogue, period.id);
        return { period, doorArt: entries[0], exhibits: year ? entries.filter((exhibit) => exhibit.year === Number(year)) : entries };
    }).filter(({ exhibits }) => exhibits.length > 0);
    const count = shelves.reduce((total, shelf) => total + shelf.exhibits.length, 0);

    return (
        <Page title="Toutes les expositions" room="exhibits" introduction="Choisis une période ou une année, puis ouvre le souvenir qui t’intéresse.">
            <div className="museum-filters">
                <div className="field museum-frame">
                    <label htmlFor="list-wing">Période</label>
                    <select id="list-wing" value={wing} onChange={(e) => { setWing(e.target.value); setYear(''); }} aria-describedby="list-count">
                        <option value="">Toutes les périodes</option>
                        {WINGS.map((w) => <option key={w.id} value={w.id}>{w.from}–{w.to} · {w.title}</option>)}
                    </select>
                </div>
                <div className="field museum-frame">
                    <label htmlFor="list-year">Année</label>
                    <select id="list-year" value={year} onChange={(e) => setYear(e.target.value)} aria-describedby="list-count">
                        <option value="">Toutes les années</option>
                        {Array.from({ length: last - first + 1 }, (_, i) => first + i).map((y) => <option key={y} value={y}>{y}</option>)}
                    </select>
                </div>
            </div>
            <p id="list-count" className="museum-count" role="status">{count} {count === 1 ? 'souvenir' : 'souvenirs'}</p>
            {count === 0 && <div className="museum-frame museum-empty">
                <p>Aucun souvenir pour cette année.</p>
                <button type="button" className="btn btn--small" onClick={() => setYear('')}>{selectedWing ? 'Voir toute l’aile' : 'Voir toutes les années'}</button>
            </div>}
            <div className="museum-shelves">
                {shelves.map(({ period, exhibits, doorArt }) => (
                    <section key={period.id} className="museum-shelf" data-era={period.id} aria-labelledby={`aile-${period.id}`}>
                        <div className="museum-shelf__heading">
                            <h2 id={`aile-${period.id}`} className="museum-frame"><span>{period.from}–{period.to}</span> {period.title}</h2>
                            <a className="btn museum-wing-link" href={`/ailes/${period.id}`} aria-label={`Entrer dans l’aile ${period.from}–${period.to}`}>Entrer dans l’aile <span aria-hidden="true">▸</span></a>
                        </div>
                        <div className="museum-shelf__body">
                            <div className="museum-door" aria-hidden="true">{doorArt && <ExhibitArt exhibit={doorArt} size={48} />}</div>
                            <ul className="museum-display-cases">
                                {exhibits.map((exhibit) => {
                                    const isRestored = restored.includes(exhibit.id);
                                    return (
                                        <li key={exhibit.id} data-platform={`exhibit-${exhibit.id}`} className="museum-display-case">
                                            <a href={exhibitPath(exhibit.id)} className="museum-display-case__link" aria-labelledby={`museum-exhibit-${exhibit.id}`}>
                                                <span className="museum-display-case__case"><ExhibitArt exhibit={exhibit} /></span>
                                                <span className="museum-display-case__label">
                                                    <strong id={`museum-exhibit-${exhibit.id}`}>{exhibit.title}</strong>
                                                    <span className="museum-display-case__meta">{exhibit.year} · {ROOM_LABELS[exhibit.room]}</span>
                                                    <span className="museum-display-case__summary">{exhibit.summary}</span>
                                                    <span className="museum-display-case__status"><span>{FICTION_LABEL}</span><span>{isRestored ? 'Restauré' : 'À restaurer'}</span></span>
                                                </span>
                                            </a>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    </section>
                ))}
            </div>
        </Page>
    );
}

export function ToursPage ({ onStart }: { onStart: (tourId: string) => void })
{
    const portrait = getMuseaPortrait();
    return (
        <Page title="Visites guidées" room="tours">
            <div className="museum-tour-layout">
                <div className="museum-tour-list">
                    {catalogue.tours.map((tour) => (
                        <section key={tour.id} className="museum-frame museum-tour" data-platform={`tour-${tour.id}`} aria-labelledby={`parcours-${tour.id}`}>
                            <h2 id={`parcours-${tour.id}`}>{tour.title}</h2>
                            <p>{tour.description}</p>
                            <ol className="museum-itinerary">
                                {tour.stops.map((id, index) => {
                                    const exhibit = catalogue.byId.get(id);
                                    return exhibit && (
                                        <li key={id}>
                                            <span className="museum-itinerary__number" aria-hidden="true">{index + 1}</span>
                                            <ExhibitArt exhibit={exhibit} size={48} />
                                            <a href={exhibitPath(id)}>{exhibit.title} <span>({exhibit.year})</span></a>
                                        </li>
                                    );
                                })}
                            </ol>
                            <div className="museum-tour__actions">
                                <button type="button" className="btn btn--primary" onClick={() => onStart(tour.id)}><span aria-hidden="true">▶</span> Commencer la visite</button>
                                <span>{tour.stops.length} étapes</span>
                            </div>
                        </section>
                    ))}
                </div>
                <aside className="museum-tour-aside" aria-label="Conseil de visite">
                    <section className="museum-frame museum-tour-guide">
                        {portrait && <img className="museum-tour-guide__portrait" src={portrait} alt="" width={78} height={132} />}
                        <div>
                            <h2>MUSEA</h2>
                            <p>Je t’accompagne d’une plaque à l’autre. Tu peux aussi ouvrir directement l’étape qui t’intéresse.</p>
                        </div>
                    </section>
                    <section className="museum-frame museum-tour-note">
                        <h2>Au fil du parcours</h2>
                        <ul>
                            <li>Explore plusieurs décennies à ton rythme.</li>
                            <li>Restaure les souvenirs que tu découvres.</li>
                            <li>Retrouve-les ensuite dans tes collections.</li>
                        </ul>
                    </section>
                </aside>
            </div>
        </Page>
    );
}

const RARITY_LABEL: Record<Rarity, string> = { commune: 'Commune', rare: 'Rare', legendaire: 'Légendaire' };

function CardItem ({ exhibitId, rarity, index }: { exhibitId: string; rarity: Rarity; index: number })
{
    const exhibit = catalogue.byId.get(exhibitId);
    if (!exhibit) return null;
    return (
        <li className={`card card--${rarity} museum-frame museum-roulette-card`} data-platform={`card-${exhibitId}-${index}`}>
            <a href={exhibitPath(exhibit.id)}>
                <span className="museum-roulette-card__art"><ExhibitArt exhibit={exhibit} size={96} /></span>
                <strong>{exhibit.title}</strong>
            </a>
            <span>{exhibit.year} · {RARITY_LABEL[rarity]}</span>
        </li>
    );
}

function CollectionProgress ({ label, count, total }: { label: string; count: number; total: number })
{
    return (
        <div className="museum-frame museum-progress">
            <span>{label}</span>
            <strong>{count} / {total}</strong>
            <progress aria-label={label} value={count} max={total || 1} />
        </div>
    );
}

export function CollectionsPage ()
{
    const restored = useStore((s) => s.restored).flatMap((id) => {
        const exhibit = catalogue.byId.get(id);
        return exhibit ? [exhibit] : [];
    });
    const cards = useStore((s) => s.cards).filter((card) => catalogue.byId.has(card.exhibitId));
    const uniqueCards = new Set(cards.map((card) => card.exhibitId)).size;
    const total = catalogue.exhibits.length;
    return (
        <Page title="Collections" room="collections" introduction="Retrouve tes souvenirs restaurés et les cartes remportées à la Roulette du Temps.">
            <div className="museum-collection-overview">
                <CollectionProgress label="Souvenirs restaurés" count={restored.length} total={total} />
                <div className="museum-reliquary" aria-hidden="true"><span /></div>
                <CollectionProgress label="Cartes différentes" count={uniqueCards} total={total} />
            </div>
            <section className="museum-frame museum-collection" aria-labelledby="collection-souvenirs">
                <h2 id="collection-souvenirs">Liste des souvenirs</h2>
                {restored.length === 0
                    ? <div className="museum-empty"><p>Aucun souvenir restauré pour l’instant.</p><a className="btn btn--primary" href="/expositions">Voir les expositions</a></div>
                    : <ul className="museum-restored">
                        {restored.map((exhibit) => (
                            <li key={exhibit.id} data-platform={`exhibit-${exhibit.id}`}>
                                <ExhibitArt exhibit={exhibit} size={48} />
                                <div>
                                    <a href={exhibitPath(exhibit.id)}>{exhibit.title}</a>
                                    <span>{exhibit.year} · {ROOM_LABELS[exhibit.room]}</span>
                                </div>
                                <span className="museum-restored__badge">Restauré</span>
                            </li>
                        ))}
                    </ul>}
            </section>
            <section className="museum-frame museum-collection" aria-labelledby="collection-cartes">
                <h2 id="collection-cartes">Cartes de la Roulette du Temps ({cards.length})</h2>
                {cards.length === 0
                    ? <div className="museum-empty"><p>Pas encore de carte.</p><a className="btn" href="/roulette">Ouvrir la Roulette du Temps</a></div>
                    : <ul className="cards museum-card-grid">{cards.map((card, index) => <CardItem key={card.operationId} exhibitId={card.exhibitId} rarity={card.rarity} index={index} />)}</ul>}
            </section>
        </Page>
    );
}

export function AboutPage ()
{
    return (
        <Page title="À propos">
            <p>Tu reviens de 2046 et tes souvenirs s’effacent. MUSEA 2046 expose les réussites que l’Humanité aurait pu vivre entre 2006 et 2046. <strong>Chaque exposition est une fiction</strong>, signalée par l’étiquette « {FICTION_LABEL} », y compris celles datées d’avant 2026.</p>
            <p>Projet de l’équipe Driven minds pour la Nuit de l’Info 2026. La visite animée est facultative : tout se fait aussi au clavier, avec les liens et boutons sous la scène, ou depuis la <a href="/expositions">vue en liste</a>.</p>
            <h2>Commandes clavier</h2>
            <KeysHelp scene="explore" />
            <h2>Données et confidentialité</h2>
            <p>{usesMockVisit
                ? 'Cette version garde ta progression en mémoire jusqu’au rechargement de la page. Elle ne dépose aucun cookie.'
                : 'Si le service des visites est disponible, un cookie de session permet de retrouver ta progression. Dans la version autonome, la progression est oubliée au rechargement.'} Toutes les ressources sont servies depuis ce site.</p>
            <p>Ce navigateur mémorise uniquement tes réglages de MUSEA (visibilité, format et fréquence des conseils).</p>
            <h2>Crédits</h2>
            <ul>
                <li>Illustrations pixel, personnages et MUSEA : dessinés par le code du jeu. Décor des galeries HTML : illustration générée pour MUSEA 2046.</li>
                <li>Police Press Start 2P, The Press Start 2P Project Authors, licence SIL Open Font License 1.1, hébergée sur ce site.</li>
                <li>Moteur Phaser et modèle de projet React + TypeScript de Phaser Studio, licence MIT.</li>
                <li>Indicateur de chargement « Litha Coffee Loading » réalisé pour le défi du partenaire Litha Espresso.</li>
            </ul>
        </Page>
    );
}

export function NotFoundPage ()
{
    return (
        <Page title="Mauvaise pioche !">
            <p>La roue s’est arrêtée sur une case vide : cette salle n’existe pas, ou elle s’est effacée de nos mémoires.</p>
            <p><a className="btn btn--primary" href="/">Retour au hall</a> <a className="btn" href="/expositions">Voir toutes les expositions</a></p>
        </Page>
    );
}

export function startTour (tourId: string): void
{
    const tour = catalogue.tours.find((t) => t.id === tourId) ?? catalogue.tours[0];
    if (!tour || !catalogue.byId.has(tour.stops[0])) return;
    store.set({ tour: { id: tour.id, index: 0 } });
    navigate(exhibitPath(tour.stops[0]));
}


