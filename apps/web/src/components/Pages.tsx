import { useEffect, useRef, useState } from 'react';
import { WINGS, ROOM_LABELS, FICTION_LABEL, exhibitsInWing, exhibitPath, wingForYear } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { useStore, store } from '../state/store';
import { navigate } from '../router';
import { KeysHelp } from './KeysHelp';
import { getArtUrl } from '../game/art/exhibits';
import { usesMockVisit } from '../api/visitApi';

function Page ({ title, children }: { title: string; children: React.ReactNode })
{
    const h = useRef<HTMLHeadingElement>(null);
    useEffect(() => { document.title = `${title} · MUSEA 2046`; h.current?.focus(); }, [title]);
    return <div className="page"><h1 ref={h} tabIndex={-1}>{title}</h1>{children}</div>;
}

export function ListPage ()
{
    const restored = useStore((s) => s.restored);
    const [wing, setWing] = useState('');
    const [year, setYear] = useState('');
    const wings = WINGS.filter((w) => wing === '' || w.id === wing);
    const selectedWing = WINGS.find((w) => w.id === wing);
    const years = selectedWing ? Array.from({ length: selectedWing.to - selectedWing.from + 1 }, (_, i) => selectedWing.from + i) : Array.from({ length: 41 }, (_, i) => 2006 + i);
    const shown = catalogue.exhibits.filter((e) => (wing === '' || wingForYear(e.year)?.id === wing) && (year === '' || e.year === Number(year)));
    return (
        <Page title="Toutes les expositions">
            <p>Choisis une période ou une année, puis ouvre le souvenir qui t’intéresse.</p>
            <div className="wing-tools page__filters">
                <div className="field">
                    <label htmlFor="list-wing">Période</label>
                    <select id="list-wing" value={wing} onChange={(e) => { setWing(e.target.value); setYear(''); }} aria-describedby="list-count">
                        <option value="">Toutes les périodes</option>
                        {WINGS.map((w) => <option key={w.id} value={w.id}>{w.from}–{w.to} · {w.title}</option>)}
                    </select>
                </div>
                <div className="field">
                    <label htmlFor="list-year">Année</label>
                    <select id="list-year" value={year} onChange={(e) => setYear(e.target.value)} aria-describedby="list-count">
                        <option value="">Toutes les années</option>
                        {years.map((y) => <option key={y} value={y}>{y}</option>)}
                    </select>
                </div>
            </div>
            <p id="list-count" className="page__count" role="status">{shown.length} {shown.length === 1 ? 'souvenir' : 'souvenirs'}</p>
            {shown.length === 0 && (
                <p>Aucun souvenir pour cette année.{' '}
                    <button type="button" className="btn btn--small" onClick={() => setYear('')}>{selectedWing ? 'Voir toute l’aile' : 'Voir toutes les années'}</button></p>
            )}
            {wings.map((w) => {
                const items = exhibitsInWing(catalogue, w.id).filter((e) => year === '' || e.year === Number(year));
                if (items.length === 0) return null;
                return (
                    <section key={w.id} aria-labelledby={`aile-${w.id}`}>
                        <div className="page__wing-title">
                            <h2 id={`aile-${w.id}`}>{w.from}–{w.to} · {w.title}</h2>
                            <a className="btn btn--small" href={`/ailes/${w.id}`} aria-label={`Entrer dans l’aile ${w.from}–${w.to}`}>Entrer dans l’aile</a>
                        </div>
                        <ul className="exhibit-list">
                            {items.map((e) => (
                                <li key={e.id} data-platform={`exhibit-${e.id}`}>
                                    <a href={exhibitPath(e.id)}>{e.title}</a>{' '}<span className="fiction-label">{FICTION_LABEL}</span>
                                    <span className="meta">{e.year} · {ROOM_LABELS[e.room]} · {restored.includes(e.id) ? 'restauré' : 'à restaurer'}</span>
                                    <span>{e.summary}</span>
                                </li>
                            ))}
                        </ul>
                    </section>
                );
            })}
        </Page>
    );
}

export function ToursPage ({ onStart }: { onStart: (tourId: string) => void })
{
    return (
        <Page title="Visites guidées">
            {catalogue.tours.map((t) => (
                <section key={t.id} className="panel" data-platform={`tour-${t.id}`}>
                    <h2>{t.title}</h2>
                    <p>{t.description}</p>
                    <ol>
                        {t.stops.map((id) => { const e = catalogue.byId.get(id); return e && <li key={id}><a href={exhibitPath(id)}>{e.title}</a> ({e.year})</li>; })}
                    </ol>
                    <button type="button" className="btn btn--primary" onClick={() => onStart(t.id)}>Commencer la visite</button>
                </section>
            ))}
        </Page>
    );
}

function CardItem ({ exhibitId, rarity, index }: { exhibitId: string; rarity: string; index: number })
{
    const e = catalogue.byId.get(exhibitId);
    if (!e) return null;
    const art = e.image ?? getArtUrl(e.art);
    return (
        <li className={`card card--${rarity}`} data-platform={`card-${exhibitId}-${index}`}>
            {art && <img src={art} alt="" width={96} height={96} />}
            <a href={exhibitPath(e.id)}>{e.title}</a>
            <span className="place-meta">{e.year} · carte {rarity === 'legendaire' ? 'légendaire' : rarity}</span>
        </li>
    );
}

export function CollectionsPage ()
{
    const restored = useStore((s) => s.restored).filter((id) => catalogue.byId.has(id));
    const cards = useStore((s) => s.cards).filter((card) => catalogue.byId.has(card.exhibitId));
    return (
        <Page title="Collections">
            <h2>Souvenirs restaurés ({restored.length} sur {catalogue.exhibits.length})</h2>
            {restored.length === 0
                ? <p>Aucun souvenir restauré pour l’instant. <a href="/ailes/2026-2035">Commencer par l’aile 2026–2035</a></p>
                : <ul className="exhibit-list">{restored.map((id) => { const e = catalogue.byId.get(id); return e && <li key={id} data-platform={`exhibit-${id}`}><a href={exhibitPath(id)}>{e.title}</a><span className="meta">{e.year} · {ROOM_LABELS[e.room]}</span></li>; })}</ul>}
            <h2>Cartes de la Roulette du Temps ({cards.length})</h2>
            {cards.length === 0
                ? <p>Pas encore de carte. <a href="/roulette">Ouvrir la Roulette du Temps</a></p>
                : <ul className="cards">{cards.map((c, index) => <CardItem key={c.operationId} exhibitId={c.exhibitId} rarity={c.rarity} index={index} />)}</ul>}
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
                <li>Illustrations pixel, personnages et MUSEA : créations originales de l’équipe, générées par le code du jeu.</li>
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


