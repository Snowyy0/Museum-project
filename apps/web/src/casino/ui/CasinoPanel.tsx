import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ROOM_LABELS, exhibitPath, getWing, WINGS } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { useStore, announce } from '../../state/store';
import { nextUnrestored } from '../../guide';
import { CuratorPanel } from '../../components/Curator';
import { topInterests, adviseBet } from '../rules/croupier';
import { CLAIM_LABELS, BLUFF_RATE, CLAIMS, predicted, expectedValue } from '../rules/bluff';
import { insideBet, outsideBet, colourOf, announcement, PAYOUT, POCKETS, KIND_LABEL, INSIDE_KINDS, type InsideKind, type BetKind } from '../rules/roulette';
import { RARITY_ODDS, JACKPOT_BONUS, TABLE_LIMIT } from '../api';
import { useCasino, staked, forgetTastes, type SpinResult } from '../state';
import { spinRoulette, currentPocketMap, rankedMemories, suggestedMemory } from '../spin';
import { placeBet, removeBet, clearBets, rebet, setChip, setKind, dealBluff, answerBluff, setStake } from '../actions';
import { ComfortTable } from './ComfortTable';
import './casino.css';

const RARITY_FR = { commune: 'commune', rare: 'rare', legendaire: 'légendaire' } as const;
const OUTCOME_FR = { gagne: 'gagnée', perdu: 'perdue', prison: 'en prison', libere: 'libérée' } as const;
const pct = (p: number): string => `${(Math.round(p * 1000) / 10).toLocaleString('fr-FR')} %`;
const tokens = (n: number): string => `${n} jeton${n > 1 ? 's' : ''}`;

const INSIDE_LABEL: Record<InsideKind, string> = {
    plein: 'Plein (1 numéro)', 'cheval-h': 'Cheval → (avec le numéro de droite)', 'cheval-v': 'Cheval ↑ (avec le numéro du dessus)',
    transversale: 'Transversale (la rangée de 3)', carre: 'Carré (coin inférieur gauche)', sixain: 'Sixain (2 transversales)'
};

function Bar ({ p, label }: { p: number; label: string })
{
    return (
        <div className="meter__bar casino-bar" role="img" aria-label={`${label} : ${pct(p)}`}>
            <div className="meter__fill" style={{ width: `${Math.round(p * 100)}%` }} />
        </div>
    );
}

/** The French layout: zero, three rows of twelve, columns « 2 à 1 », douzaines and chances simples. */
function Tapis ()
{
    const bets = useCasino((s) => s.bets);
    const prison = useCasino((s) => s.prison);
    const kind = useCasino((s) => s.kind);
    const last = useCasino((s) => s.history[0]);
    const locked = useCasino((s) => s.phase === 'rien' || s.spinning || s.pending !== null);
    const stakeOn = (key: string): number => bets.filter((b) => b.key === key).reduce((a, b) => a + b.stake, 0);
    const covered = new Set(bets.flatMap((b) => b.numbers));
    const number = (n: number, gridColumn: string, gridRow: string, extra = '') => {
        const col = colourOf(n);
        const stake = stakeOn(`plein:${n}`);
        return (
            <button key={n} type="button" className={`tapis__n tapis__n--${col}${extra}${last === n ? ' is-last' : ''}${covered.has(n) ? ' is-covered' : ''}`}
                style={{ gridColumn, gridRow }} disabled={locked}
                aria-label={`${n}, ${col}${last === n ? ', dernier numéro sorti' : ''}. Miser : ${n === 0 ? 'plein' : KIND_LABEL[kind]}${stake ? `. Plein actuel : ${tokens(stake)}` : ''}`}
                onClick={() => placeBet(insideBet(n === 0 ? 'plein' : kind, n))}>
                <span aria-hidden="true">{n}</span>
                {stake > 0 && <span className="tapis__chip" aria-hidden="true">{stake}</span>}
                {last === n && <span className="tapis__dolly" aria-hidden="true" />}
            </button>
        );
    };
    const outside = (k: Exclude<BetKind, InsideKind>, which: number, label: string, gridColumn: string, gridRow: string, extra = '') => {
        const bet = outsideBet(k, which);
        const stake = stakeOn(bet.key);
        const jailed = prison.find((b) => b.key === bet.key);
        return (
            <button key={bet.key} type="button" className={`tapis__o ${extra}`} style={{ gridColumn, gridRow }} disabled={locked}
                aria-label={`${bet.label}, paie ${PAYOUT[k]} pour 1${stake ? `. Mise actuelle : ${tokens(stake)}` : ''}${jailed ? `, ${tokens(jailed.stake)} en prison` : ''}`}
                onClick={() => placeBet(bet)}>
                <span aria-hidden="true">{label}</span>
                {(stake > 0 || jailed) && <span className={`tapis__chip${jailed ? ' tapis__chip--prison' : ''}`} aria-hidden="true">{jailed ? `⛓${jailed.stake}` : stake}</span>}
            </button>
        );
    };
    return (
        <div className="tapis" role="group" aria-label="Tapis de roulette française">
            {number(0, '1', '1 / span 3', ' tapis__zero')}
            {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => number(n, String(Math.ceil(n / 3) + 1), String(4 - (((n - 1) % 3) + 1))))}
            {[3, 2, 1].map((c, i) => outside('colonne', c, '2 à 1', '14', String(i + 1)))}
            {[1, 2, 3].map((d) => outside('douzaine', d, ['', 'P12', 'M12', 'D12'][d], `${2 + (d - 1) * 4} / span 4`, '4'))}
            {outside('manque', 1, '1-18', '2 / span 2', '5')}
            {outside('pair', 1, 'Pair', '4 / span 2', '5')}
            {outside('rouge', 1, '◆ Rouge', '6 / span 2', '5', 'tapis__o--rouge')}
            {outside('noir', 1, '◆ Noir', '8 / span 2', '5', 'tapis__o--noir')}
            {outside('impair', 1, 'Impair', '10 / span 2', '5')}
            {outside('passe', 1, '19-36', '12 / span 2', '5')}
        </div>
    );
}

function LastResult ({ result }: { result: SpinResult })
{
    const exhibit = catalogue.byId.get(result.exhibitId);
    const s = result.settlement;
    const net = s.returned - s.staked;
    const wing = result.jackpot ? getWing(result.jackpot) : null;
    return (
        <div className="result casino-result">
            <p className="result__line"><strong>Le croupier annonce : « {announcement(result.number)} »</strong></p>
            <ul className="casino-list">
                {s.outcomes.map((o, i) => <li key={i}>{o.bet.label} ({tokens(o.bet.stake)}) : {OUTCOME_FR[o.outcome]}{o.amount ? `, ${tokens(o.amount)} rendu${o.amount > 1 ? 's' : ''}` : ''}</li>)}
            </ul>
            <p className="result__line">Misé {s.staked} · rendu {s.returned} · {net >= 0 ? 'gain' : 'perte'} {tokens(Math.abs(net))}.</p>
            {exhibit && <p className="result__line">
                {result.reason === 'zero' ? 'Le zéro révèle un souvenir au hasard : ' : `Le ${result.number} révèle : `}
                <a href={exhibitPath(exhibit.id)}>{exhibit.title}</a> ({exhibit.year}, {ROOM_LABELS[exhibit.room]}, <span className="fiction-label">Souvenir imaginé</span>) · carte <strong>{RARITY_FR[result.rarity]}</strong>{result.duplicate ? ' · doublon' : ' · nouvelle carte'}.
            </p>}
            {wing && <p className="status-ok flush">Brelan d’aile ! Les cartes {wing.from}–{wing.to} sont réunies : {tokens(JACKPOT_BONUS)} de plus.</p>}
        </div>
    );
}

/** Chip value, kind of inside bet, the layout, and the chips on it. */
function Table ()
{
    const bets = useCasino((s) => s.bets);
    const prison = useCasino((s) => s.prison);
    const chip = useCasino((s) => s.chip);
    const kind = useCasino((s) => s.kind);
    const lastBets = useCasino((s) => s.lastBets);
    const locked = useCasino((s) => s.phase === 'rien' || s.spinning || s.pending !== null);
    const onTable = bets.reduce((a, b) => a + b.stake, 0);
    return (
        <section className="casino-table" aria-labelledby="tapis-titre">
            <h2 id="tapis-titre" className="pixel casino-heading">Le tapis</h2>
            <div className="casino-controls">
                <fieldset className="chips casino-chips">
                    <legend>Valeur du jeton</legend>
                    {([1, 5, 10] as const).map((v) => (
                        <button key={v} type="button" className={`btn btn--small chip chip--${v}`} aria-pressed={chip === v} onClick={() => setChip(v)}>{v}</button>
                    ))}
                </fieldset>
                <div className="field">
                    <label htmlFor="bet-kind">Mise sur les numéros</label>
                    <select id="bet-kind" value={kind} onChange={(e) => setKind(e.target.value as InsideKind)}>
                        {INSIDE_KINDS.map((k) => <option key={k} value={k}>{INSIDE_LABEL[k]} · {PAYOUT[k]} pour 1</option>)}
                    </select>
                </div>
            </div>
            <Tapis />
            {(bets.length > 0 || prison.length > 0) && (
                <ul className="bets" aria-label="Mises sur le tapis">
                    {prison.map((b) => <li key={`p-${b.key}`}><span>{b.label} · {tokens(b.stake)} · en prison jusqu’au prochain lancer</span></li>)}
                    {bets.map((b) => (
                        <li key={b.key}>
                            <span>{b.label} · {tokens(b.stake)} · paie {PAYOUT[b.kind]} pour 1</span>
                            <button type="button" className="btn btn--small" disabled={locked} onClick={() => removeBet(b.key)} aria-label={`Retirer ${b.label}`}>Retirer</button>
                        </li>
                    ))}
                </ul>
            )}
            <div className="guide__actions">
                <button type="button" className="btn btn--small" onClick={clearBets} disabled={locked || onTable === 0}>Effacer les mises (C)</button>
                <button type="button" className="btn btn--small" onClick={rebet} disabled={locked || lastBets.length === 0}>Même mise (X)</button>
            </div>
            <p className="small-copy flush">Limite : {TABLE_LIMIT} jetons par case. Les jetons posés restent à toi jusqu’au lancer : tu peux les retirer.</p>
        </section>
    );
}

/** What each number reveals, and the Croupier's advice on how to back a memory. */
function CroupierMap ()
{
    const prefs = useCasino((s) => s.prefs);
    const cards = useStore((s) => s.cards);
    const boostWing = useStore((s) => s.boostWing);
    const restored = useStore((s) => s.restored);
    const locked = useCasino((s) => s.phase === 'rien' || s.spinning || s.pending !== null);
    const chip = useCasino((s) => s.chip);
    const map = useMemo(() => currentPocketMap(), [prefs, cards, boostWing]); // eslint-disable-line react-hooks/exhaustive-deps
    const owned = new Set(cards.map((c) => c.exhibitId));
    const ranked = rankedMemories(map);
    const [choice, setChoice] = useState<string | null>(null);
    const target = choice ?? suggestedMemory(map);
    const advice = adviseBet(catalogue, map, target);
    const boosted = boostWing ? getWing(boostWing) : null;
    return (
        <div className="casino-block">
            <h3 className="pixel casino-heading">Le Croupier et les numéros</h3>
            <p className="flush">La roue est honnête : chaque numéro sort une fois sur 37 ({pct(1 / POCKETS)}). Le Croupier, une IA qui apprend tes goûts, décide seulement quel souvenir révèle chaque numéro : ceux qui ont de bonnes chances de te plaire reçoivent plus de numéros.{boosted ? ` Le conservateur double les numéros de l’aile ${boosted.from}–${boosted.to}.` : ''}</p>
            <details className="disclosure">
                <summary>Ce que révèle chaque numéro</summary>
                <ul className="casino-list">
                    {ranked.map((e) => {
                        const ns = map.numbersOf[e.id] ?? [];
                        return <li key={e.id}>{e.title} : {ns.join(', ')} · {pct(ns.length / POCKETS)}{owned.has(e.id) ? ' · carte obtenue' : ''}{restored.includes(e.id) ? ' · restauré' : ''}</li>;
                    })}
                    <li>0 : un souvenir au hasard ; les chances simples vont en prison.</li>
                </ul>
            </details>
            <div className="field">
                <label htmlFor="advice-target">Conseil du Croupier : viser le souvenir</label>
                <select id="advice-target" value={target} onChange={(e) => setChoice(e.target.value)}>
                    {ranked.map((e) => <option key={e.id} value={e.id}>{e.title} ({map.numbersOf[e.id]?.length ?? 0} numéros)</option>)}
                </select>
            </div>
            {advice && <>
                <p className="flush">{advice.explanation}</p>
                <div><button type="button" className="btn btn--small" disabled={locked}
                    onClick={() => placeBet({ key: advice.best.key, kind: advice.best.kind, numbers: advice.best.numbers, label: advice.best.label })}>
                    Placer {advice.best.label} ({tokens(chip)})
                </button></div>
            </>}
        </div>
    );
}

/** What the Croupier has learnt, and the visitor's control over it. */
function CroupierInsight ()
{
    const prefs = useCasino((s) => s.prefs);
    const interests = topInterests(prefs);
    return (
        <div className="casino-block">
            <h3 className="pixel casino-heading">Ce que le Croupier a appris de toi</h3>
            {interests.length === 0
                ? <p className="flush">Rien pour l’instant : ouvre, lis et restaure des plaques. Chaque geste change les souvenirs attachés aux numéros.</p>
                : <ul className="casino-list casino-list--plain">
                    {interests.map((i) => (
                        <li key={i.feature}>
                            <span>{i.label} · intérêt estimé {pct(i.p)} ({Math.round(i.evidence * 10) / 10} indice{i.evidence >= 2 ? 's' : ''})</span>
                            <Bar p={i.p} label={i.label} />
                        </li>
                    ))}
                </ul>}
            <p className="small-copy flush">Une croyance bayésienne par thème et par salle : ouvrir une plaque, la lire au moins 15 secondes ou la restaurer la renforce ; la refermer aussitôt l’affaiblit. Ces calculs restent dans ton navigateur et s’effacent au rechargement.</p>
            <div><button type="button" className="btn btn--small" onClick={() => { forgetTastes(); announce('Le Croupier a tout oublié de tes goûts.'); }}>Oublier mes goûts</button></div>
        </div>
    );
}

/** « Vrai ou Bluff ? »: the Croupier plays against the visitor. */
function BluffTable ()
{
    const table = useCasino((s) => s.table);
    const skill = useCasino((s) => s.skill);
    const bluff = useCasino((s) => s.bluff);
    const round = table.round;
    const exhibit = round ? catalogue.byId.get(round.exhibitId) : undefined;
    const p = round ? round.predicted : 0.5;
    return (
        <div className="casino-block">
            <p className="flush">Le Croupier affirme un détail d’une plaque. Une fois sur deux ({pct(BLUFF_RATE)}), il bluffe. Il vise les détails où tu réussis environ deux fois sur trois, et ses bluffs deviennent plus subtils quand tu progresses.</p>
            <div className="guide__actions">
                <button type="button" className="btn btn--primary" data-place="bluff-deal" onClick={dealBluff} disabled={!!round && !table.outcome}>Nouvelle donne (N)</button>
                <button type="button" className="btn" role="switch" aria-checked={table.staked} onClick={() => setStake(!table.staked)} disabled={!!round && !table.outcome}>
                    {table.staked ? 'Mise : 1 jeton' : 'Jouer pour l’honneur'}
                </button>
            </div>
            {table.error && <p className="status-error flush" role="alert">{table.error}</p>}
            {round && (
                <div className="casino-block">
                    <p className="dialogue flush"><strong>Le Croupier :</strong> « {round.statement} »</p>
                    <p className="small-copy flush">
                        Détail joué : {CLAIM_LABELS[round.claim]} · difficulté {round.difficulty} · ta réussite estimée {pct(p)}
                        {table.staked && <> · espérance de la mise {expectedValue(p) >= 0 ? '+' : ''}{Math.round(expectedValue(p) * 100) / 100} jeton</>}
                    </p>
                    {!table.outcome
                        ? <div className="guide__actions">
                            <button type="button" className="btn btn--primary" onClick={() => void answerBluff(true)}>C’est vrai (V)</button>
                            <button type="button" className="btn btn--primary" onClick={() => void answerBluff(false)}>C’est un bluff (B)</button>
                        </div>
                        : <div>
                            <p className={`${table.outcome.correct ? 'status-ok' : 'status-error'} flush`}>
                                {table.outcome.correct ? 'Bien vu' : 'Perdu'} : c’était {round.truth ? 'vrai' : 'un bluff'}.{table.staked ? (table.outcome.correct ? ' +1 jeton.' : ' −1 jeton.') : ''}
                            </p>
                            <p className="flush">{round.evidence} {exhibit && <a href={exhibitPath(exhibit.id)}>Relire « {exhibit.title} »</a>}</p>
                        </div>}
                </div>
            )}
            <details className="disclosure">
                <summary>Ton profil de joueur (victoires {bluff.won}, défaites {bluff.lost})</summary>
                <ul className="casino-list">
                    {CLAIMS.map((c) => <li key={c}>{CLAIM_LABELS[c]} : réussite estimée {pct(predicted(skill, c))}</li>)}
                </ul>
                <p className="small-copy flush">Au hasard, tu as une chance sur deux : une mise d’un jeton rapporte alors 0 en moyenne. Lire les plaques fait monter ta réussite, donc ton espérance.</p>
            </details>
        </div>
    );
}

function spinLabel (spinning: boolean, retry: boolean, onTable: number, jailed: number): string
{
    if (spinning) return 'La bille tourne…';
    if (retry) return 'Réessayer le tirage';
    if (onTable > 0) return `Lancer la bille (${tokens(onTable)})`;
    if (jailed > 0) return 'Lancer la bille (mises en prison)';
    return 'Lancer la roue (1 jeton)';
}

/** The French roulette table: everything the scene shows and does, as links, buttons and text. */
function RouletteTable ()
{
    const balance = useStore((s) => s.balance);
    const cards = useStore((s) => s.cards);
    const restored = useStore((s) => s.restored);
    const bets = useCasino((s) => s.bets);
    const prison = useCasino((s) => s.prison);
    const spinning = useCasino((s) => s.spinning);
    const pending = useCasino((s) => s.pending);
    const result = useCasino((s) => s.result);
    const error = useCasino((s) => s.error);
    const message = useCasino((s) => s.message);
    const phase = useCasino((s) => s.phase);
    const jackpots = useCasino((s) => s.jackpots);
    const onTable = staked(bets);
    const next = nextUnrestored(restored);
    const needsToken = balance === 0 && onTable === 0 && prison.length === 0 && !spinning && !pending;
    return (
        <div className="casino">
            <h2 className="flush">Roulette du Temps</h2>
            <p>Une vraie roulette française à un seul zéro, au Salon des Probabilités. Pose tes jetons Mémoire sur le tapis et lance la bille : le numéro gagnant paie aux vrais rapports et révèle une carte souvenir.</p>
            <dl className="roulette__stats">
                <div><dt>Jetons en main</dt><dd>{Math.max(0, balance - onTable)}</dd></div>
                <div><dt>Sur le tapis</dt><dd>{onTable}</dd></div>
                <div><dt>Cartes obtenues</dt><dd>{cards.length}</dd></div>
                <div><dt>Brelans</dt><dd>{jackpots.length} / {WINGS.length}</dd></div>
            </dl>
            {needsToken && !error && <p className="place-meta">{next
                ? 'Restaure un souvenir pour gagner le jeton nécessaire.'
                : 'Tu as restauré tous les souvenirs de cette visite. Retrouve tes cartes dans les collections.'}</p>}
            <div className="guide__actions">
                {needsToken && !error
                    ? <a className="btn btn--primary" data-place="spin" href={next ? exhibitPath(next.id) : '/collections'}>{next ? 'Ouvrir un souvenir à restaurer' : 'Voir les collections'}</a>
                    : <button type="button" className="btn btn--primary" data-place="spin" onClick={() => void spinRoulette()} disabled={spinning}>
                        {spinLabel(spinning, pending !== null, onTable, prison.length)}
                    </button>}
                <a className="btn btn--quiet" href="/">Retour au hall</a>
            </div>
            <p className="small-copy flush casino-phase"><strong>{phase === 'rien' ? 'Rien ne va plus.' : 'Faites vos jeux.'}</strong>{!needsToken && onTable === 0 && prison.length === 0 && !pending
                ? ' Sans jeton sur le tapis, le Croupier joue 1 jeton en plein sur un numéro du souvenir qu’il te conseille.' : ''}</p>
            {message && <p className="status-error flush" role="alert">{message}</p>}
            {error && <p className="status-error flush" role="alert">{error}</p>}
            {result && !spinning && <LastResult result={result} />}

            <Table />

            <details className="disclosure roulette__details">
                <summary>Probabilités du tirage</summary>
                <table className="odds">
                    <caption className="sr-only">Rapports et chances de gain de chaque mise</caption>
                    <thead><tr><th scope="col">Mise</th><th scope="col">Numéros</th><th scope="col">Paie</th><th scope="col">Chance</th></tr></thead>
                    <tbody>
                        {([['Plein', 1, 35], ['Cheval', 2, 17], ['Transversale', 3, 11], ['Carré', 4, 8], ['Sixain', 6, 5], ['Douzaine ou colonne', 12, 2], ['Chance simple', 18, 1]] as const).map(([k, n, p]) => (
                            <tr key={k}><td>{k}</td><td>{n}</td><td>{p} pour 1</td><td>{pct(n / POCKETS)}</td></tr>
                        ))}
                    </tbody>
                </table>
                <p className="small-copy">Le zéro fait l’avantage de la maison : sur chaque mise, la banque garde en moyenne 1/37 ({pct(1 / POCKETS)}) de ce qui est joué. Règle « en prison » : quand le zéro sort, les chances simples restent sur le tapis ; si elles gagnent au lancer suivant, la mise est rendue, sinon elle est perdue.</p>
                <p className="small-copy">Chaque lancer révèle une carte : commune {pct(RARITY_ODDS.commune)}, rare {pct(RARITY_ODDS.rare)}, légendaire {pct(RARITY_ODDS.legendaire)}. Réunir toutes les cartes d’une aile (brelan) rapporte {tokens(JACKPOT_BONUS)}.</p>
                <p className="small-copy">Les jetons Mémoire sont fictifs. Tu ne peux ni les acheter ni les échanger contre de l’argent.</p>
            </details>
            <details className="disclosure roulette__details">
                <summary>Conseil du conservateur</summary>
                <CuratorPanel withBoost />
            </details>
            <details className="disclosure roulette__details">
                <summary>Le Croupier, l’IA de la table</summary>
                <CroupierMap />
                <CroupierInsight />
            </details>
            <details className="disclosure roulette__details">
                <summary>Vrai ou Bluff ? Le Croupier te défie</summary>
                <BluffTable />
            </details>
        </div>
    );
}

type TableId = 'roulette' | 'confort';
const TABLES: Array<{ id: TableId; label: string }> = [
    { id: 'roulette', label: 'Roulette du Temps' },
    { id: 'confort', label: 'Roue du Confort' }
];

/** The Salon des Probabilités: two tables, the French roulette and the Roue du Confort (tabs). */
export function CasinoPanel ()
{
    const [table, setTable] = useState<TableId>('roulette');
    const tabs = useRef<Array<HTMLButtonElement | null>>([]);
    const onKey = (e: KeyboardEvent<HTMLButtonElement>, index: number): void => {
        const last = TABLES.length - 1;
        const next = e.key === 'ArrowRight' ? (index === last ? 0 : index + 1)
            : e.key === 'ArrowLeft' ? (index === 0 ? last : index - 1)
            : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1;
        if (next < 0) return;
        e.preventDefault();
        setTable(TABLES[next].id);
        tabs.current[next]?.focus({ preventScroll: true });
    };
    return (
        <section className="panel casino" id="lieu" tabIndex={-1} data-platform="roulette-controls" aria-labelledby="roulette-titre">
            <h1 id="roulette-titre" className="flush">Salon des Probabilités</h1>
            <div className="casino-tabs" role="tablist" aria-label="Tables du salon">
                {TABLES.map((t, i) => (
                    <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-controls={`table-${t.id}`} aria-selected={table === t.id}
                        tabIndex={table === t.id ? 0 : -1} className="btn btn--small" ref={(el) => { tabs.current[i] = el; }}
                        onClick={() => setTable(t.id)} onKeyDown={(e) => onKey(e, i)}>{t.label}</button>
                ))}
            </div>
            <div role="tabpanel" id="table-roulette" aria-labelledby="tab-roulette" hidden={table !== 'roulette'}><RouletteTable /></div>
            <div role="tabpanel" id="table-confort" aria-labelledby="tab-confort" hidden={table !== 'confort'}><ComfortTable /></div>
        </section>
    );
}
