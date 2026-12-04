import { useMemo, useState } from 'react';
import { ROOM_LABELS, exhibitPath, wingForYear, getWing, WINGS } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { useStore, updateSettings, announce, type SpinResult, type Avatar } from '../state/store';
import { currentPocketMap, RARITY_ODDS, JACKPOT_BONUS } from '../api/visitApi';
import { topInterests, adviseBet, interest } from '../ai/croupier.ts';
import { CLAIM_LABELS, BLUFF_RATE, CLAIMS, predicted, expectedValue } from '../ai/bluff.ts';
import { insideBet, outsideBet, colourOf, PAYOUT, POCKETS, KIND_LABEL, INSIDE_KINDS, type InsideKind, type BetKind } from '../ai/roulette.ts';
import { forgetTastes } from '../state/croupierActions';
import { dealBluff, answerBluff, setStake } from '../state/bluffActions';
import { placeBet, removeBet, clearBets, rebet, setChip, setKind } from '../state/rouletteActions';
import { CuratorPanel } from './Curator';

const RARITY_FR = { commune: 'commune', rare: 'rare', legendaire: 'légendaire' } as const;
const pct = (p: number): string => `${(Math.round(p * 1000) / 10).toLocaleString('fr-FR')} %`;
const OUTCOME_FR = { gagne: 'gagnée', perdu: 'perdue', prison: 'en prison', libere: 'libérée' } as const;

export const AVATAR_LABELS: Record<Avatar, string> = {
    voyageur: 'Voyageur du temps', pique: 'Tenue Pique ♠', coeur: 'Tenue Cœur ♥', carreau: 'Tenue Carreau ♦', trefle: 'Tenue Trèfle ♣'
};

const INSIDE_LABEL: Record<InsideKind, string> = {
    plein: 'Plein (1 numéro)', 'cheval-h': 'Cheval → (avec le numéro de droite)', 'cheval-v': 'Cheval ↑ (avec le numéro du dessus)',
    transversale: 'Transversale (la colonne de 3)', carre: 'Carré (coin inférieur gauche)', sixain: 'Sixain (2 transversales)'
};

export function AvatarPicker ()
{
    const { settings } = useStore();
    return (
        <div className="field">
            <label htmlFor="avatar">Tenue de joueur</label>
            <select id="avatar" value={settings.avatar} onChange={(e) => { updateSettings({ avatar: e.target.value as Avatar }); announce(`${AVATAR_LABELS[e.target.value as Avatar]} choisie.`); }}>
                {(Object.keys(AVATAR_LABELS) as Avatar[]).map((a) => <option key={a} value={a}>{AVATAR_LABELS[a]}</option>)}
            </select>
        </div>
    );
}

function Bar ({ p, label }: { p: number; label: string })
{
    return (
        <div className="meter__bar" role="img" aria-label={`${label} : ${pct(p)}`} style={{ height: 10 }}>
            <div className="meter__fill" style={{ width: `${Math.round(p * 100)}%` }} />
        </div>
    );
}

/** The French layout: zero, three rows of twelve, columns « 2 à 1 », douzaines and chances simples. */
function Tapis ()
{
    const { roulette } = useStore();
    const last = roulette.history[0];
    const stakeOn = (key: string): number => roulette.bets.filter((b) => b.key === key).reduce((a, b) => a + b.stake, 0);
    const covered = new Set(roulette.bets.flatMap((b) => b.numbers));
    const insideLabel = KIND_LABEL[roulette.kind];
    const numberCell = (n: number, gridColumn: string, gridRow: string) => {
        const col = colourOf(n);
        const stake = stakeOn(`plein:${n}`);
        return (
            <button key={n} type="button" className={`tapis__n tapis__n--${col}${last === n ? ' is-last' : ''}${covered.has(n) ? ' is-covered' : ''}`}
                style={{ gridColumn, gridRow }} disabled={roulette.phase === 'rien'}
                aria-label={`${n}, ${col}${last === n ? ', dernier numéro sorti' : ''}. Miser : ${insideLabel}${stake ? `. Plein actuel : ${stake} jeton${stake > 1 ? 's' : ''}` : ''}`}
                onClick={() => placeBet(insideBet(roulette.kind, n))}>
                <span aria-hidden="true">{n}</span>
                {stake > 0 && <span className="tapis__chip" aria-hidden="true">{stake}</span>}
                {last === n && <span className="tapis__dolly" aria-hidden="true" />}
            </button>
        );
    };
    const outside = (kind: Exclude<BetKind, InsideKind>, which: number, label: string, gridColumn: string, gridRow: string, extra = '') => {
        const bet = outsideBet(kind, which);
        const stake = stakeOn(bet.key);
        const prison = roulette.bets.some((b) => b.key === bet.key && b.prison);
        return (
            <button key={bet.key} type="button" className={`tapis__o ${extra}`} style={{ gridColumn, gridRow }} disabled={roulette.phase === 'rien'}
                aria-label={`${bet.label}, paie ${PAYOUT[kind]} pour 1${stake ? `. Mise actuelle : ${stake} jeton${stake > 1 ? 's' : ''}` : ''}${prison ? ', en prison' : ''}`}
                onClick={() => placeBet(bet)}>
                <span aria-hidden="true">{label}</span>
                {stake > 0 && <span className="tapis__chip" aria-hidden="true">{prison ? '🔒' : ''}{stake}</span>}
            </button>
        );
    };
    return (
        <div className="tapis" role="group" aria-label="Tapis de roulette française">
            <button type="button" className={`tapis__n tapis__n--vert tapis__zero${last === 0 ? ' is-last' : ''}`} style={{ gridColumn: '1', gridRow: '1 / span 3' }}
                disabled={roulette.phase === 'rien'} aria-label={`Zéro, vert${last === 0 ? ', dernier numéro sorti' : ''}. Miser : plein`}
                onClick={() => placeBet(insideBet('plein', 0))}>
                <span aria-hidden="true">0</span>
                {stakeOn('plein:0') > 0 && <span className="tapis__chip" aria-hidden="true">{stakeOn('plein:0')}</span>}
                {last === 0 && <span className="tapis__dolly" aria-hidden="true" />}
            </button>
            {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => numberCell(n, String(Math.ceil(n / 3) + 1), String(4 - (((n - 1) % 3) + 1))))}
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
    return (
        <div className="result" style={{ display: 'grid', gap: 6 }}>
            <p style={{ margin: 0 }}><strong>Le croupier annonce : « {result.number === 0 ? 'Zéro' : `${result.number}, ${colourOf(result.number)}, ${result.number % 2 === 0 ? 'pair' : 'impair'} et ${result.number <= 18 ? 'manque' : 'passe'}`} »</strong></p>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
                {s.outcomes.map((o, i) => <li key={i}>{o.bet.label} ({o.bet.stake} jeton{o.bet.stake > 1 ? 's' : ''}) : {OUTCOME_FR[o.outcome]}{o.amount ? `, ${o.amount} jeton${o.amount > 1 ? 's' : ''} rendus` : ''}</li>)}
            </ul>
            <p style={{ margin: 0 }}>Total misé {s.staked} · rendu {s.returned} · {s.returned - s.staked >= 0 ? 'gain' : 'perte'} {Math.abs(s.returned - s.staked)} jeton{Math.abs(s.returned - s.staked) > 1 ? 's' : ''}.</p>
            {exhibit && <p style={{ margin: 0 }}>
                {result.reason === 'zero' ? 'Le zéro révèle un souvenir au hasard : ' : `Le ${result.number} révèle : `}
                <a href={exhibitPath(exhibit.id)}>{exhibit.title}</a> ({exhibit.year}, {ROOM_LABELS[exhibit.room]}, <span className="fiction-label">Souvenir imaginé</span>) · carte {RARITY_FR[result.rarity]}{result.duplicate ? ' (doublon)' : ''}.
            </p>}
            {result.jackpot && <p className="status-ok" style={{ margin: 0 }}>Brelan d’aile ! Les trois cartes {getWing(result.jackpot)?.from}–{getWing(result.jackpot)?.to} sont réunies : jackpot de {JACKPOT_BONUS} jeton.</p>}
        </div>
    );
}

/** What each number reveals, and the Croupier's advice on how to back a memory. */
function CroupierMap ()
{
    const { prefs, cards, boostWing, restored, roulette } = useStore();
    const map = useMemo(() => currentPocketMap(), [prefs, cards, boostWing]); // eslint-disable-line react-hooks/exhaustive-deps
    const owned = new Set(cards.map((c) => c.exhibitId));
    const ranked = [...catalogue.exhibits].sort((a, b) => (map.numbersOf[b.id]?.length ?? 0) - (map.numbersOf[a.id]?.length ?? 0) || interest(prefs, b) - interest(prefs, a));
    const suggested = ranked.find((e) => !owned.has(e.id)) ?? ranked[0];
    const [target, setTarget] = useState(suggested.id);
    const advice = adviseBet(catalogue, map, target);
    return (
        <div className="result" style={{ display: 'grid', gap: 8 }}>
            <h3 className="pixel" style={{ fontSize: '.7rem', margin: 0 }}>Le Croupier et les numéros</h3>
            <p style={{ margin: 0 }}>La roue est honnête : chaque numéro sort une fois sur 37 ({pct(1 / POCKETS)}). Le Croupier, une IA qui apprend tes goûts, décide seulement quel souvenir révèle chaque numéro : ceux qui ont de bonnes chances de te plaire reçoivent plus de numéros.{boostWing ? ` Le conservateur double les numéros de l’aile ${getWing(boostWing)?.from}–${getWing(boostWing)?.to}.` : ''}</p>
            <details>
                <summary>Ce que révèle chaque numéro</summary>
                <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                    {ranked.map((e) => {
                        const ns = map.numbersOf[e.id] ?? [];
                        return <li key={e.id}>{e.title} : {ns.join(', ')} · {pct(ns.length / POCKETS)}{owned.has(e.id) ? ' (carte déjà obtenue)' : ''}{restored.includes(e.id) ? ' · restauré' : ''}</li>;
                    })}
                    <li>0 : un souvenir au hasard ; les chances simples vont en prison.</li>
                </ul>
            </details>
            <div className="field">
                <label htmlFor="advice-target">Conseil du Croupier : viser le souvenir</label>
                <select id="advice-target" value={target} onChange={(e) => setTarget(e.target.value)}>
                    {ranked.map((e) => <option key={e.id} value={e.id}>{e.title} ({map.numbersOf[e.id]?.length ?? 0} numéros)</option>)}
                </select>
            </div>
            {advice && <>
                <p style={{ margin: 0 }}>{advice.explanation}</p>
                <div><button type="button" className="btn btn--small" disabled={roulette.phase === 'rien'}
                    onClick={() => placeBet({ key: advice.best.key, kind: advice.best.kind, numbers: advice.best.numbers, label: advice.best.label })}>
                    Placer {advice.best.label} ({roulette.chip} jeton{roulette.chip > 1 ? 's' : ''})
                </button></div>
            </>}
        </div>
    );
}

/** What the Croupier has learnt, and the user's control over it. */
function CroupierInsight ()
{
    const { prefs } = useStore();
    const interests = topInterests(prefs);
    return (
        <div className="result" style={{ display: 'grid', gap: 8 }}>
            <h3 className="pixel" style={{ fontSize: '.7rem', margin: 0 }}>Ce que le Croupier a appris de toi</h3>
            {interests.length === 0
                ? <p style={{ margin: 0 }}>Rien pour l’instant : ouvre, lis et restaure des plaques. Chaque geste change les souvenirs attachés aux numéros.</p>
                : <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
                    {interests.map((i) => (
                        <li key={i.feature}>
                            <span>{i.label} · intérêt estimé {pct(i.p)} ({Math.round(i.evidence * 10) / 10} indice{i.evidence >= 2 ? 's' : ''})</span>
                            <Bar p={i.p} label={i.label} />
                        </li>
                    ))}
                </ul>}
            <p style={{ margin: 0, fontSize: '.85rem', color: 'var(--color-muted)' }}>
                Le Croupier tient une croyance bayésienne par thème et par salle : ouvrir une plaque, la lire au moins 15 secondes ou la restaurer la renforce ; la refermer aussitôt ou refuser une suggestion l’affaiblit. Ces calculs restent dans ton navigateur et s’effacent au rechargement.
            </p>
            <div><button type="button" className="btn btn--small" onClick={() => { forgetTastes(); announce('Le Croupier a tout oublié de tes goûts.'); }}>Oublier mes goûts</button></div>
        </div>
    );
}

/** « Vrai ou Bluff ? »: the Croupier plays against the visitor. */
function BluffTable ()
{
    const { table, skill, balance, bluff } = useStore();
    const round = table.round;
    const exhibit = round ? catalogue.byId.get(round.exhibitId) : undefined;
    const p = round ? round.predicted : 0.5;
    return (
        <section aria-labelledby="bluff-titre" className="result" style={{ display: 'grid', gap: 10 }}>
            <h2 id="bluff-titre" className="pixel" style={{ fontSize: '.75rem', margin: 0 }}>Vrai ou Bluff ?</h2>
            <p style={{ margin: 0 }}>Le Croupier affirme un détail d’une plaque. Une fois sur deux ({pct(BLUFF_RATE)}), il bluffe. Il vise les détails où tu réussis environ deux fois sur trois, et ses bluffs deviennent plus subtils quand tu progresses.</p>
            <div className="guide__actions">
                <button type="button" className="btn btn--primary" data-place="bluff-deal" onClick={dealBluff} disabled={!!round && !table.outcome}>Nouvelle donne</button>
                <button type="button" className="btn" role="switch" aria-checked={table.staked} onClick={() => setStake(!table.staked)} disabled={!!round && !table.outcome}>
                    {table.staked ? 'Mise : 1 jeton' : 'Jouer pour l’honneur'}
                </button>
            </div>
            {table.error && <p className="status-error" role="alert" style={{ margin: 0 }}>{table.error}</p>}
            {round && (
                <div style={{ display: 'grid', gap: 8 }}>
                    <p className="dialogue" style={{ margin: 0 }}><strong>Le Croupier :</strong> « {round.statement} »</p>
                    <p style={{ margin: 0, fontSize: '.9rem' }}>
                        Détail joué : {CLAIM_LABELS[round.claim]} · difficulté {round.difficulty} · ta réussite estimée {pct(p)}
                        {table.staked && <> · espérance de la mise {expectedValue(p) >= 0 ? '+' : ''}{Math.round(expectedValue(p) * 100) / 100} jeton</>}
                    </p>
                    {!table.outcome
                        ? <div className="guide__actions">
                            <button type="button" className="btn btn--primary" onClick={() => void answerBluff(true)}>C’est vrai</button>
                            <button type="button" className="btn btn--primary" onClick={() => void answerBluff(false)}>C’est un bluff</button>
                        </div>
                        : <div>
                            <p className={table.outcome.correct ? 'status-ok' : 'status-error'} style={{ margin: '0 0 6px' }}>
                                {table.outcome.correct ? 'Bien vu' : 'Perdu'} : c’était {round.truth ? 'vrai' : 'un bluff'}.{table.staked ? (table.outcome.correct ? ' +1 jeton.' : ' −1 jeton.') : ''}
                            </p>
                            <p style={{ margin: 0 }}>{round.evidence} {exhibit && <a href={exhibitPath(exhibit.id)}>Relire « {exhibit.title} »</a>}</p>
                        </div>}
                </div>
            )}
            <details>
                <summary>Ton profil de joueur (victoires {bluff.won}, défaites {bluff.lost}, jetons {balance})</summary>
                <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                    {CLAIMS.map((c) => <li key={c}>{CLAIM_LABELS[c]} : réussite estimée {pct(predicted(skill, c))}</li>)}
                </ul>
                <p style={{ fontSize: '.85rem', margin: '6px 0 0' }}>Au hasard, tu as une chance sur deux : une mise d’un jeton rapporte alors 0 en moyenne. Lire les plaques fait monter ta réussite, donc ton espérance.</p>
            </details>
        </section>
    );
}

export function RoulettePanel ({ onSpin, spinning, result, error }: { onSpin: () => void; spinning: boolean; result: SpinResult | null; error: string | null })
{
    const { balance, cards, jackpots, roulette } = useStore();
    const onTable = roulette.bets.reduce((a, b) => a + b.stake, 0);
    const phaseText = roulette.phase === 'rien' ? 'Rien ne va plus.' : 'Faites vos jeux.';
    return (
        <section className="panel" id="lieu" aria-labelledby="roulette-titre" style={{ display: 'grid', gap: 14 }}>
            <h1 id="roulette-titre" style={{ margin: 0 }}>Salon des Probabilités</h1>
            <p style={{ margin: 0 }}>Une vraie roulette française à un seul zéro. Pose tes jetons Mémoire sur le tapis, lance la bille : le numéro gagnant paie aux vrais rapports et révèle un souvenir à collectionner. <strong>Aucun argent réel</strong> : les jetons se gagnent en restaurant des souvenirs, ne s’achètent pas, ne se vendent pas et ne s’échangent pas.</p>
            <p style={{ margin: 0 }} aria-live="polite"><strong>{phaseText}</strong> Jetons en main : {balance} · sur le tapis : {onTable} · cartes : {cards.length} · brelans : {jackpots.length} / {WINGS.length}</p>

            <div className="wing-tools" style={{ alignItems: 'start' }}>
                <fieldset className="chips" style={{ border: 0, padding: 0, margin: 0 }}>
                    <legend style={{ marginBottom: 6 }}>Valeur du jeton</legend>
                    {([1, 5, 10] as const).map((v) => (
                        <button key={v} type="button" className={`btn btn--small chip chip--${v}`} aria-pressed={roulette.chip === v} onClick={() => setChip(v)}>{v}</button>
                    ))}
                </fieldset>
                <div className="field">
                    <label htmlFor="bet-kind">Mise sur les numéros</label>
                    <select id="bet-kind" value={roulette.kind} onChange={(e) => setKind(e.target.value as InsideKind)}>
                        {INSIDE_KINDS.map((k) => <option key={k} value={k}>{INSIDE_LABEL[k]} · {PAYOUT[k]} pour 1</option>)}
                    </select>
                </div>
            </div>

            <Tapis />

            {roulette.message && <p className="status-error" role="alert" style={{ margin: 0 }}>{roulette.message}</p>}
            <div className="guide__actions">
                <button type="button" className="btn btn--primary" data-place="spin" onClick={onSpin} disabled={spinning || roulette.bets.length === 0}>
                    {spinning ? 'La bille tourne…' : 'Lancer la bille'}
                </button>
                <button type="button" className="btn" onClick={clearBets} disabled={spinning || onTable === 0}>Effacer les mises</button>
                <button type="button" className="btn" onClick={rebet} disabled={spinning || roulette.lastBets.length === 0}>Même mise</button>
                <a className="btn" href="/">Retour au hall</a>
            </div>
            {error && <p className="status-error" role="alert" style={{ margin: 0 }}>{error} <a href="/ailes/2026-2035">Restaurer un souvenir</a></p>}

            {roulette.bets.length > 0 && (
                <div>
                    <h2 className="pixel" style={{ fontSize: '.75rem' }}>Mises sur le tapis</h2>
                    <ul className="bets">
                        {roulette.bets.map((b) => (
                            <li key={b.key}>
                                <span>{b.label}{b.prison ? ' · en prison' : ''} · {b.stake} jeton{b.stake > 1 ? 's' : ''} · paie {PAYOUT[b.kind]} pour 1</span>
                                {!b.prison && <button type="button" className="btn btn--small" disabled={spinning} onClick={() => removeBet(b.key)} aria-label={`Retirer ${b.label}`}>Retirer</button>}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {result && !spinning && <LastResult result={result} />}

            <details>
                <summary>Paiements et probabilités (roulette française)</summary>
                <table className="odds" style={{ marginTop: 8 }}>
                    <caption className="sr-only">Rapports et chances de gain de chaque mise</caption>
                    <thead><tr><th scope="col">Mise</th><th scope="col">Numéros</th><th scope="col">Paie</th><th scope="col">Chance</th></tr></thead>
                    <tbody>
                        {([['Plein', 1, 35], ['Cheval', 2, 17], ['Transversale', 3, 11], ['Carré', 4, 8], ['Sixain', 6, 5], ['Douzaine ou colonne', 12, 2], ['Chance simple', 18, 1]] as const).map(([k, n, p]) => (
                            <tr key={k}><td>{k}</td><td>{n}</td><td>{p} pour 1</td><td>{pct(n / POCKETS)}</td></tr>
                        ))}
                    </tbody>
                </table>
                <p style={{ fontSize: '.9rem' }}>Le zéro fait l’avantage de la maison : sur chaque mise, la banque garde en moyenne 1/37 ({pct(1 / POCKETS)}) de ce qui est joué. Règle « en prison » : quand le zéro sort, les chances simples (rouge, noir, pair, impair, manque, passe) restent sur le tapis ; si elles gagnent au lancer suivant, la mise est rendue, sinon elle est perdue. Les cartes tirées sont communes {pct(RARITY_ODDS.commune)}, rares {pct(RARITY_ODDS.rare)} ou légendaires {pct(RARITY_ODDS.legendaire)} ; réunir les trois cartes d’une aile (brelan) rapporte {JACKPOT_BONUS} jeton.</p>
            </details>

            <CroupierMap />
            <CroupierInsight />
            <BluffTable />
            <CuratorPanel withBoost />
            <AvatarPicker />
        </section>
    );
}

export function wingRange (exhibitId: string): string
{
    const w = wingForYear(catalogue.byId.get(exhibitId)?.year ?? 0);
    return w ? `${w.from}–${w.to}` : '';
}
