import { useEffect, useRef, useState } from 'react';
import { WINGS, ROOM_LABELS, FICTION_LABEL, exhibitsInWing, exhibitPath, wingForYear } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { useStore, store } from '../state/store';
import { navigate } from '../router';
import { KeysHelp } from './KeysHelp';
import { useArtUrl } from './PlaquePanel';
import { rollDice } from './Dice';

function Page ({ title, children }: { title: string; children: React.ReactNode })
{
    const h = useRef<HTMLHeadingElement>(null);
    useEffect(() => { document.title = `${title} · MUSEA 2046`; h.current?.focus(); }, [title]);
    return <div className="page"><h1 ref={h} tabIndex={-1}>{title}</h1>{children}</div>;
}

export function ListPage ()
{
    const { restored } = useStore();
    const [wing, setWing] = useState('');
    const [year, setYear] = useState('');
    const wings = WINGS.filter((w) => wing === '' || w.id === wing);
    const selectedWing = WINGS.find((w) => w.id === wing);
    const years = selectedWing ? Array.from({ length: selectedWing.to - selectedWing.from + 1 }, (_, i) => selectedWing.from + i) : Array.from({ length: 41 }, (_, i) => 2006 + i);
    const shown = catalogue.exhibits.filter((e) => (wing === '' || wingForYear(e.year)?.id === wing) && (year === '' || e.year === Number(year)));
    return (
        <Page title="Toutes les expositions">
            <p>La visite complète, sans décor : chaque plaque est la même que dans les ailes animées. Toutes les expositions sont des {FICTION_LABEL.toLowerCase()}s.</p>
            <div className="wing-tools">
                <div className="field">
                    <label htmlFor="list-wing">Aile</label>
                    <select id="list-wing" value={wing} onChange={(e) => { setWing(e.target.value); setYear(''); }}>
                        <option value="">Toutes les ailes</option>
                        {WINGS.map((w) => <option key={w.id} value={w.id}>{w.from}–{w.to} · {w.title}</option>)}
                    </select>
                </div>
                <div className="field">
                    <label htmlFor="list-year">Année</label>
                    <select id="list-year" value={year} onChange={(e) => setYear(e.target.value)} aria-describedby="list-count">
                        <option value="">Toutes les années</option>
                        {years.map((y) => <option key={y} value={y}>{y}</option>)}
                    </select>
                    <small id="list-count" aria-live="polite">{shown.length} souvenir(s)</small>
                </div>
            </div>
            {shown.length === 0 && (
                <p>Aucun souvenir pour cette année.{' '}
                    <button type="button" className="btn btn--small" onClick={() => setYear('')}>{selectedWing ? 'Voir toute l’aile' : 'Voir toutes les années'}</button></p>
            )}
            {wings.map((w) => {
                const items = exhibitsInWing(catalogue, w.id).filter((e) => year === '' || e.year === Number(year));
                if (items.length === 0) return null;
                return (
                    <section key={w.id} aria-labelledby={`aile-${w.id}`}>
                        <h2 id={`aile-${w.id}`}>{w.from}–{w.to} · {w.title} <a className="btn btn--small" href={`/ailes/${w.id}`}>Entrer dans l’aile</a></h2>
                        <ul className="exhibit-list">
                            {items.map((e) => (
                                <li key={e.id}>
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
                <section key={t.id} className="panel">
                    <h2>{t.title}</h2>
                    <p>{t.description}</p>
                    <ol>
                        {t.stops.map((id) => { const e = catalogue.byId.get(id)!; return <li key={id}><a href={exhibitPath(id)}>{e.title}</a> ({e.year})</li>; })}
                    </ol>
                    <button type="button" className="btn btn--primary" onClick={() => onStart(t.id)}>Commencer la visite</button>
                </section>
            ))}
        </Page>
    );
}

function CardItem ({ exhibitId, rarity }: { exhibitId: string; rarity: string })
{
    const e = catalogue.byId.get(exhibitId)!;
    const art = useArtUrl(e.art);
    return (
        <li className={`card card--${rarity}`}>
            {art && <img src={art} alt="" width={96} height={96} />}
            <a href={exhibitPath(e.id)}>{e.title}</a>
            <span className="place-meta">{e.year} · carte {rarity === 'legendaire' ? 'légendaire' : rarity}</span>
        </li>
    );
}

export function CollectionsPage ()
{
    const { restored, cards, jackpots } = useStore();
    const owned = new Set(cards.map((c) => c.exhibitId));
    return (
        <Page title="Collections">
            <h2>Souvenirs restaurés ({restored.length} sur {catalogue.exhibits.length})</h2>
            {restored.length === 0
                ? <p>Aucun souvenir restauré pour l’instant. <a href="/ailes/2026-2035">Commencer par l’aile 2026–2035</a></p>
                : <ul className="exhibit-list">{restored.map((id) => { const e = catalogue.byId.get(id)!; return <li key={id}><a href={exhibitPath(id)}>{e.title}</a><span className="meta">{e.year} · {ROOM_LABELS[e.room]}</span></li>; })}</ul>}
            <h2>Cartes de la Roulette du Temps ({cards.length})</h2>
            <p>Réunis les trois cartes d’une aile pour un brelan (jackpot d’un jeton).</p>
            <ul>
                {WINGS.map((w) => {
                    const inWing = exhibitsInWing(catalogue, w.id);
                    const have = inWing.filter((e) => owned.has(e.id)).length;
                    return <li key={w.id}>Aile {w.from}–{w.to} : {have} / {inWing.length} carte(s){jackpots.includes(w.id) ? ' · brelan réuni' : ''}</li>;
                })}
            </ul>
            {cards.length === 0
                ? <p>Pas encore de carte. <a href="/roulette">Aller au Salon des Probabilités</a></p>
                : <ul className="cards">{cards.map((c) => <CardItem key={c.operationId} exhibitId={c.exhibitId} rarity={c.rarity} />)}</ul>}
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
            <p>Cette version de la visite ne dépose aucun cookie et n’écrit rien dans le stockage de ton navigateur : ta progression est oubliée quand tu fermes ou recharges la page. Toutes les ressources (code, police, illustrations) sont servies depuis ce site.</p>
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
            <p>La roue s’est arrêtée sur le zéro : la banque garde la mise, et cette salle n’existe pas, ou elle s’est effacée de nos mémoires.</p>
            <p aria-hidden="true" style={{ fontSize: '2.5rem', fontWeight: 700, color: 'var(--color-amber)', margin: 0 }}>4 ♣ 0 ♦ 4</p>
            <p><a className="btn btn--primary" href="/">Retour au hall</a> <a className="btn" href="/expositions">Voir toutes les expositions</a> <button type="button" className="btn" onClick={rollDice}>Tenter un coup de dés</button></p>
        </Page>
    );
}

export function startTour (tourId: string): void
{
    const tour = catalogue.tours.find((t) => t.id === tourId) ?? catalogue.tours[0];
    if (!tour) return;
    store.set({ tour: { id: tour.id, index: 0 } });
    navigate(exhibitPath(tour.stops[0]));
}


