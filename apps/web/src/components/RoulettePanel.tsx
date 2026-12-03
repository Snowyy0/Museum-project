import { WINGS, ROOM_LABELS, exhibitPath, getWing } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { useStore, updateSettings, announce, type SpinResult, type Avatar } from '../state/store';
import { currentOdds, RARITY_ODDS, JACKPOT_BONUS } from '../api/visitApi';
import { topInterests, FLOOR, BEST_MATCH } from '../ai/croupier.ts';
import { CLAIM_LABELS, BLUFF_RATE, CLAIMS, predicted, expectedValue } from '../ai/bluff.ts';
import { forgetTastes } from '../state/croupierActions';
import { dealBluff, answerBluff, setStake } from '../state/bluffActions';
import { CuratorPanel } from './Curator';

const RARITY_FR = { commune: 'commune', rare: 'rare', legendaire: 'légendaire' } as const;
const pct = (p: number): string => `${Math.round(p * 1000) / 10} %`;

export const AVATAR_LABELS: Record<Avatar, string> = {
    voyageur: 'Voyageur du temps', pique: 'Tenue Pique ♠', coeur: 'Tenue Cœur ♥', carreau: 'Tenue Carreau ♦', trefle: 'Tenue Trèfle ♣'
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

/** What the Croupier has learnt, and the user's control over it. */
function CroupierInsight ()
{
    const { prefs } = useStore();
    const interests = topInterests(prefs);
    return (
        <div className="result" style={{ display: 'grid', gap: 8 }}>
            <h3 className="pixel" style={{ fontSize: '.7rem', margin: 0 }}>Ce que le Croupier a appris de toi</h3>
            {interests.length === 0
                ? <p style={{ margin: 0 }}>Rien pour l’instant : ouvre, lis et restaure des plaques. Chaque geste ajuste la roue.</p>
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
    const { balance, cards, boostWing, jackpots } = useStore();
    const odds = currentOdds();
    const exhibit = result ? catalogue.byId.get(result.exhibitId) : undefined;
    const resultWing = result ? getWing(result.wingId) : null;
    return (
        <section className="panel" id="lieu" aria-labelledby="roulette-titre" style={{ display: 'grid', gap: 14 }}>
            <h1 id="roulette-titre" style={{ margin: 0 }}>Salon des Probabilités</h1>
            <p style={{ margin: 0 }}>Chaque souvenir restauré rapporte un jeton Mémoire. Mise un jeton sur la Roulette du Temps : la roue choisit une décennie, puis le Croupier, une IA qui apprend tes goûts pendant la visite, te distribue une carte de cette aile. <strong>Aucun argent réel</strong> : les jetons ne s’achètent pas, ne se vendent pas et ne s’échangent pas.</p>
            <p style={{ margin: 0 }}><strong>Jetons Mémoire : {balance}</strong> · Cartes : {cards.length} · Brelans : {jackpots.length} / {WINGS.length}</p>
            <div className="guide__actions">
                <button type="button" className="btn btn--primary" data-place="spin" onClick={onSpin} disabled={spinning}>{spinning ? 'La roue tourne…' : 'Lancer la roue (1 jeton)'}</button>
                <a className="btn" href="/">Retour au hall</a>
            </div>
            {error && <p className="status-error" role="alert" style={{ margin: 0 }}>{error} <a href="/ailes/2026-2035">Restaurer un souvenir</a></p>}
            {result && exhibit && !spinning && (
                <div className="result">
                    <p style={{ margin: '0 0 8px' }}>La roue s’arrête sur l’aile <strong>{resultWing?.from}–{resultWing?.to}</strong> (sa chance était de {pct(result.odds.find((o) => o.wingId === result.wingId)?.p ?? 0)}).</p>
                    <p style={{ margin: '0 0 8px' }}>Carte <strong>{RARITY_FR[result.rarity]}</strong> : <a href={exhibitPath(exhibit.id)}>{exhibit.title}</a> ({exhibit.year}, {ROOM_LABELS[exhibit.room]}, <span className="fiction-label">Souvenir imaginé</span>)</p>
                    <p style={{ margin: 0 }}>
                        {result.reason === 'match' && 'Le Croupier l’a choisie parmi tes cartes inédites parce qu’elle correspond le mieux à ce que tu as aimé.'}
                        {result.reason === 'surprise' && 'Carte surprise : une fois sur quatre, le Croupier sort de tes habitudes pour te faire découvrir autre chose.'}
                        {result.reason === 'duplicate' && 'Doublon : tu as déjà toutes les cartes de cette aile.'}
                    </p>
                    {result.jackpot && <p className="status-ok" style={{ margin: '8px 0 0' }}>Brelan d’aile ! Les trois cartes {getWing(result.jackpot)?.from}–{getWing(result.jackpot)?.to} sont réunies : jackpot de {JACKPOT_BONUS} jeton.</p>}
                </div>
            )}
            <h2 className="pixel" style={{ fontSize: '.75rem', margin: 0 }}>Probabilités affichées, roue dessinée à l’échelle</h2>
            <table className="odds">
                <caption className="sr-only">Chances de chaque aile au prochain lancer</caption>
                <thead><tr><th scope="col">Aile</th><th scope="col">Chance</th><th scope="col">Cartes inédites</th></tr></thead>
                <tbody>
                    {odds.map((o) => {
                        const w = getWing(o.wingId)!;
                        const inWing = catalogue.exhibits.filter((e) => e.year >= w.from && e.year <= w.to).length;
                        return <tr key={o.wingId}><td>{w.from}–{w.to}{o.boosted ? ' (conseillée)' : ''}{boostWing === o.wingId && !o.boosted ? '' : ''}</td><td>{pct(o.p)}</td><td>{o.fresh} / {inWing}</td></tr>;
                    })}
                </tbody>
            </table>
            <p style={{ margin: 0, fontSize: '.9rem' }}>
                Chaque aile garde au moins {pct(FLOOR)} pour que la découverte reste possible ; le reste suit ton intérêt estimé pour ses cartes inédites. Une aile complète ne garde que ce plancher (doublons). Carte : la meilleure correspondance {pct(BEST_MATCH)} du temps, une surprise sinon. Rareté : commune {pct(RARITY_ODDS.commune)}, rare {pct(RARITY_ODDS.rare)}, légendaire {pct(RARITY_ODDS.legendaire)}. Réunir les trois cartes d’une aile (brelan) rapporte {JACKPOT_BONUS} jeton.
            </p>
            <CroupierInsight />
            <BluffTable />
            <CuratorPanel withBoost />
            <AvatarPicker />
        </section>
    );
}
