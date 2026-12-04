import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FIRST_YEAR, LAST_YEAR, WINGS, ROOM_LABELS, FICTION_LABEL, exhibitsInWing, exhibitPath, type Exhibit } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { useStore, store, setAudienceConsent, type Rarity } from '../state/store';
import { navigate } from '../router';
import { KeysHelp } from './KeysHelp';
import { getArtUrl } from '../game/art/exhibits';
import { getMuseaPortrait } from '../game/art/characters';
import { audienceEnabled } from '../api/audienceApi';
import '../styles/museum-pages.css';

function Page ({ title, introduction, room, children }: {
    title: string;
    introduction?: string;
    room?: 'exhibits' | 'tours' | 'collections' | 'about';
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
    const portrait = getMuseaPortrait();
    const shareText = encodeURIComponent('Découvre MUSEA 2046, le musée d’un futur que nous avons vécu. https://musea-2046-cesi.pages.dev/');
    return (
        <Page title="À propos" room="about">
            <div className="about-layout">
                <AboutPanel id="musee" title="MUSEA 2046" icon="◫">
                    <div className="about-intro">
                        <div>
                            <p>Tu reviens de 2046 et tes souvenirs s’effacent. MUSEA 2046 expose les réussites que l’humanité aurait pu vivre entre 2006 et 2046. <strong>Chaque exposition est une fiction</strong>, signalée par l’étiquette « {FICTION_LABEL} », y compris celles datées d’avant 2026.</p>
                            <p>L’équipe Driven minds a créé ce musée pour la Nuit de l’Info 2026. Tu peux aussi visiter au clavier ou depuis la <a href="/expositions">vue en liste</a>.</p>
                        </div>
                        {portrait && <div className="about-portrait" aria-hidden="true"><img src={portrait} alt="" width={78} height={132} /></div>}
                    </div>
                </AboutPanel>
                <AboutPanel id="commandes" title="Commandes clavier" icon="⌨" className="about-keys">
                    <KeysHelp scene="explore" />
                </AboutPanel>
                <AboutPanel id="donnees" title="Données et confidentialité" icon="◈">
                    <p>Le navigateur garde tes préférences, ta visite guidée et le travail du PC rétro. Dans la démo autonome, tu retrouves aussi tes souvenirs, tes jetons et tes cartes après un rechargement.</p>
                    <p>Tu peux choisir si les ouvertures de plaques alimentent le compteur d’audience. La visite reste accessible quel que soit ton choix.</p>
                    <div className="about-links">
                        <a href="#defi-2">Gérer la mesure d’audience</a>
                        <a href="/confidentialite">Politique de confidentialité</a>
                        <a href="/mentions-legales">Mentions légales</a>
                    </div>
                </AboutPanel>
                <AboutPanel id="credits" title="Crédits" icon="✦">
                    <ul>
                        <li>Sprites du jeu et de MUSEA dessinés par le code. Décor des galeries HTML généré pour le musée.</li>
                        <li>Polices hébergées avec le site. Press Start 2P et Atkinson Hyperlegible sous licence SIL OFL, OpenDyslexic selon sa licence distribuée.</li>
                        <li>Phaser et modèle React + TypeScript de Phaser Studio, sous licence MIT.</li>
                        <li>« Litha Coffee Loading », réalisé pour le défi Litha Espresso.</li>
                        <li>Son d’accueil « Technology Tech Technology » par prettyjohn1.</li>
                    </ul>
                </AboutPanel>
                <AboutPanel id="defi-2" title="Défi 2 · Conforme by design" icon="⬡" className="about-challenge">
                    <div className="about-challenge__grid">
                        <div>
                            <h3>Mesure d’audience</h3>
                            <AudiencePreference />
                            <a href="/statistiques">Consulter les statistiques</a>
                        </div>
                        <div>
                            <h3>Partager le musée</h3>
                            <p>Ton réseau s’ouvre quand tu actives un lien. Le texte et l’adresse publique du musée sont préremplis.</p>
                            <div className="about-actions">
                                <a className="btn" href={`https://bsky.app/intent/compose?text=${shareText}`} target="_blank" rel="noopener noreferrer">Bluesky <span aria-hidden="true">↗</span></a>
                                <a className="btn" href={`https://share.joinmastodon.org/#text=${shareText}`} target="_blank" rel="noopener noreferrer">Mastodon <span aria-hidden="true">↗</span></a>
                            </div>
                        </div>
                    </div>
                </AboutPanel>
            </div>
        </Page>
    );
}

function AboutPanel ({ id, title, icon, className = '', children }: { id: string; title: string; icon: string; className?: string; children: ReactNode })
{
    return (
        <section className={`museum-frame about-panel ${className}`} aria-labelledby={id}>
            <h2 id={id}><span aria-hidden="true">{icon}</span> {title}</h2>
            <div className="about-panel__body">{children}</div>
        </section>
    );
}

function AudiencePreference ()
{
    const consent = useStore((s) => s.audienceConsent);
    return (
        <>
            <p>Avec ton accord, le compteur reçoit l’identifiant public de la plaque ouverte. Il conserve un total par plaque et par jour, sans cookie de mesure ni identifiant de visite.</p>
            {audienceEnabled ? <>
                <div className="about-actions" aria-label="Choix de mesure d’audience" role="group">
                    <button className="btn" type="button" aria-pressed={consent === true} onClick={() => setAudienceConsent(true)}>Accepter</button>
                    <button className="btn" type="button" aria-pressed={consent === false} onClick={() => setAudienceConsent(false)}>Refuser</button>
                </div>
                <p role="status" className="about-status">{consent === true ? 'Mesure autorisée.' : consent === false ? 'Mesure refusée.' : 'Mesure inactive tant que tu n’as pas accepté.'}</p>
            </> : <p className="about-status">La mesure d’audience est désactivée sur cette version.</p>}
        </>
    );
}

const privacyEmail = (import.meta.env.VITE_PRIVACY_EMAIL as string | undefined)?.trim();

export function PrivacyPage ()
{
    return (
        <Page title="Confidentialité" room="about">
            <div className="about-layout about-layout--single">
                <AboutPanel id="traitements" title="Données utilisées pendant la visite" icon="◈">
                    <ul>
                        <li><strong>Navigation et sécurité.</strong> L’hébergeur traite les informations techniques nécessaires à l’accès au site, dont l’adresse IP et la requête. L’intérêt légitime visé est de servir et sécuriser la visite. Les ressources du musée sont servies depuis ce site.</li>
                        <li><strong>Progression.</strong> La démo autonome conserve dans <code>musea:visit:v1</code> les souvenirs restaurés, jetons, cartes et résultats récents de la roue, dont les mises en prison. Si un service de visite est raccordé, il peut utiliser un cookie de session pour retrouver sa propre progression.</li>
                        <li><strong>Préférences et parcours.</strong> Ton navigateur garde les choix du guide (<code>musea:guide</code>), d’affichage et de son (<code>musea:display:v1</code>), le profil de confort et sa police (<code>musea:comfort:v1</code>), la visite guidée et l’aile favorisée (<code>musea:experience:v1</code>), ainsi que les réglages de mise et les scores de bluff (<code>musea:casino:v1</code>). Il garde aussi les programmes et la progression du PC rétro (<code>musea.dlang.studio.v1</code>). Ces sauvegardes restent sur cet appareil jusqu’à leur effacement.</li>
                        <li><strong>Conservateur et Roue du Confort.</strong> À ta demande, le serveur peut envoyer à OpenRouter des thèmes du catalogue, des plaques publiques ou un mode de lecture, sans texte libre, cookie de visite ni adresse IP transmise par l’application. Une version locale prend le relais si le service est indisponible. La lecture audio utilise les voix locales du navigateur.</li>
                        <li><strong>Partage.</strong> En ouvrant un lien vers Bluesky ou l’outil de partage de Mastodon, tu quittes le musée. Le réseau applique sa propre politique et reçoit le texte de partage ainsi que l’adresse publique proposée.</li>
                    </ul>
                </AboutPanel>
                <AboutPanel id="choix" title="Gérer la mesure d’audience" icon="⬡">
                    <AudiencePreference />
                    <p>La mesure repose sur ton consentement. Ton choix est mémorisé pendant 180 jours dans <code>musea:audience:v1</code>. Tu peux le modifier ici à tout moment. Les statistiques affichent les totaux des 30 derniers jours.</p>
                </AboutPanel>
                <AboutPanel id="droits" title="Exercer tes droits" icon="✦">
                    <p>L’équipe Driven minds édite le musée. Selon les données concernées, tu peux demander l’accès, la rectification, l’effacement, la limitation ou t’opposer au traitement. Les données locales peuvent être effacées dans les paramètres de ton navigateur.</p>
                    {privacyEmail ? <p>Pour exercer tes droits, écris à <a href={`mailto:${privacyEmail}`}>{privacyEmail}</a>.</p>
                        : <p>Le contact dédié de l’équipe reste à renseigner.</p>}
                    <p>Tu peux aussi <a href="https://www.cnil.fr/fr/adresser-une-plainte" rel="noreferrer">adresser une réclamation à la CNIL</a>.</p>
                    <a href="/a-propos">Retour à À propos</a>
                </AboutPanel>
            </div>
        </Page>
    );
}

export function LegalPage ()
{
    return (
        <Page title="Mentions légales" room="about">
            <div className="about-layout about-layout--single">
                <AboutPanel id="edition" title="Édition du site" icon="◫">
                    <p>MUSEA 2046 est un projet de l’équipe Driven minds pour la Nuit de l’Info 2026. Les événements exposés sont des fictions.</p>
                    {privacyEmail && <p>Pour joindre l’équipe, écris à <a href={`mailto:${privacyEmail}`}>{privacyEmail}</a>.</p>}
                </AboutPanel>
                <AboutPanel id="hebergement" title="Hébergement de la démo publique" icon="◈">
                    <p>Cloudflare, Inc. · 101 Townsend St., San Francisco, CA 94107, États-Unis · +1 650 319 8930.</p>
                    <p>Les informations relatives à la publication et les coordonnées du responsable doivent être validées par l’équipe avant la remise au jury.</p>
                    <div className="about-links"><a href="/confidentialite">Politique de confidentialité</a><a href="/a-propos">Retour à À propos</a></div>
                </AboutPanel>
            </div>
        </Page>
    );
}

interface AudienceStats {
    from: string;
    through: string;
    views: Array<{ exhibitId: string; views: number }>;
}

export function StatisticsPage ()
{
    const [stats, setStats] = useState<AudienceStats | null>();
    const [requestId, refresh] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        fetch('/api/audience/stats', { credentials: 'omit', signal: controller.signal })
            .then((response) => {
                if (!response.ok) throw new Error('Statistics unavailable');
                return response.json() as Promise<AudienceStats>;
            })
            .then((data) => { if (!controller.signal.aborted) setStats(Array.isArray(data.views) ? data : null); })
            .catch(() => { if (!controller.signal.aborted) setStats(null); });
        return () => controller.abort();
    }, [requestId]);
    const rows = stats?.views.flatMap(({ exhibitId, views }) => {
        const exhibit = catalogue.byId.get(exhibitId);
        return exhibit && Number.isSafeInteger(views) && views > 0 ? [{ exhibit, views }] : [];
    }).sort((a, b) => b.views - a.views || a.exhibit.title.localeCompare(b.exhibit.title, 'fr'));
    return (
        <Page title="Statistiques" room="about">
            <div className="about-layout about-layout--single">
                <AboutPanel id="frequentation" title="Ouvertures de plaques" icon="⬡">
                    <p>Totaux des ouvertures comptées avec accord sur les 30 derniers jours. Une même personne peut ouvrir plusieurs fois une plaque.</p>
                    <div className="about-actions">
                        <button className="btn" type="button" onClick={() => { setStats(undefined); refresh((value) => value + 1); }}>Actualiser</button>
                        <a className="btn" href="/a-propos#defi-2">Retour au défi</a>
                    </div>
                    {stats === undefined ? <p role="status">Chargement des statistiques…</p>
                        : !stats ? <p role="status">Le compteur n’est pas disponible sur cette version.</p>
                            : !rows?.length ? <p role="status">Aucune ouverture de plaque comptée sur cette période.</p>
                                : <table className="about-stats">
                                    <caption>Du {stats.from} au {stats.through} (UTC)</caption>
                                    <thead><tr><th scope="col">Souvenir</th><th scope="col">Ouvertures</th></tr></thead>
                                    <tbody>{rows.map(({ exhibit, views }) => (
                                        <tr key={exhibit.id}><th scope="row"><a href={exhibitPath(exhibit.id)}>{exhibit.title}</a></th><td>{views}</td></tr>
                                    ))}</tbody>
                                </table>}
                </AboutPanel>
            </div>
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


