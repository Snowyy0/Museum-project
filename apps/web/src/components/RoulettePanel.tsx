import { WINGS, exhibitPath, wingForYear } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { useStore, type SpinResult } from '../state/store';
import { segmentWeights, RARITY_ODDS } from '../api/visitApi';
import { nextUnrestored } from '../guide';
import { CuratorPanel } from './Curator';

const RARITY_FR = { commune: 'commune', rare: 'rare', legendaire: 'légendaire' } as const;

export function RoulettePanel ({ onSpin, spinning, result, error }: { onSpin: () => void; spinning: boolean; result: SpinResult | null; error: string | null })
{
    const balance = useStore((s) => s.balance);
    const restored = useStore((s) => s.restored);
    const cards = useStore((s) => s.cards);
    const boostWing = useStore((s) => s.boostWing);
    const next = nextUnrestored(restored);
    const needsToken = balance === 0 && !spinning;
    const weights = segmentWeights(boostWing);
    const total = weights.reduce((a, b) => a + b, 0);
    const owned = new Set(cards.map((c) => c.exhibitId));
    const exhibit = result ? catalogue.byId.get(result.exhibitId) : undefined;
    return (
        <section className="panel" id="lieu" tabIndex={-1} data-platform="roulette-controls" aria-labelledby="roulette-titre">
            <h1 id="roulette-titre">Roulette du Temps</h1>
            <p>Utilise un jeton Mémoire pour obtenir une carte. La roue choisit d’abord une période, puis un souvenir de cette période.</p>
            <dl className="roulette__stats">
                <div><dt>Jetons Mémoire</dt><dd>{balance}</dd></div>
                <div><dt>Cartes obtenues</dt><dd>{cards.length}</dd></div>
            </dl>
            {needsToken && !error && <p className="place-meta">{next
                ? 'Restaure un souvenir pour gagner le jeton nécessaire.'
                : 'Tu as restauré tous les souvenirs de cette visite. Retrouve tes cartes dans les collections.'}</p>}
            <div className="guide__actions">
                {needsToken && !error
                    ? <a className="btn btn--primary" data-place="spin" href={next ? exhibitPath(next.id) : '/collections'}>{next ? 'Ouvrir un souvenir à restaurer' : 'Voir les collections'}</a>
                    : <button type="button" className="btn btn--primary" data-place="spin" onClick={onSpin} disabled={spinning}>
                        {spinning ? 'La roue tourne…' : error ? 'Réessayer le tirage' : 'Lancer la roue (1 jeton)'}
                    </button>}
                <a className="btn btn--quiet" href="/">Retour au hall</a>
            </div>
            {error && <p className="status-error" role="alert">{error} <a href="/ailes/2026-2035">Restaurer un souvenir</a></p>}
            {result && exhibit && !spinning && (
                <div className="result">
                    <p className="result__line">La roue s’arrête sur l’aile <strong>{wingForYear(exhibit.year)?.from}–{wingForYear(exhibit.year)?.to}</strong>.</p>
                    <p className="result__line">Carte <strong>{RARITY_FR[result.rarity]}</strong> : <a href={exhibitPath(exhibit.id)}>{exhibit.title}</a> ({exhibit.year}, <span className="fiction-label">Souvenir imaginé</span>){result.duplicate ? ' · doublon' : ' · nouvelle carte'}</p>
                </div>
            )}
            <details className="disclosure roulette__details">
                <summary>Probabilités du tirage</summary>
                <table className="odds">
                    <caption className="sr-only">Chances de chaque aile et rareté des cartes</caption>
                    <thead><tr><th scope="col">Aile</th><th scope="col">Chance</th><th scope="col">Cartes inédites</th></tr></thead>
                    <tbody>
                        {WINGS.map((w) => {
                            const share = weights.filter((_, i) => i % 4 === WINGS.indexOf(w)).reduce((a, b) => a + b, 0) / total;
                            const inWing = catalogue.exhibits.filter((e) => wingForYear(e.year)?.id === w.id);
                            const fresh = inWing.filter((e) => !owned.has(e.id)).length;
                            return <tr key={w.id}><td>{w.from}–{w.to}{boostWing === w.id ? ' (conseillée)' : ''}</td><td>{Math.round(share * 1000) / 10} %</td><td>{fresh} / {inWing.length}</td></tr>;
                        })}
                    </tbody>
                </table>
                <p className="small-copy">Cartes communes {RARITY_ODDS.commune * 100} %, rares {RARITY_ODDS.rare * 100} %, légendaires {RARITY_ODDS.legendaire * 100} %. La roue privilégie les cartes que tu n’as pas encore.</p>
                <p className="small-copy">Les jetons Mémoire sont fictifs. Tu ne peux ni les acheter ni les échanger contre de l’argent.</p>
            </details>
            <details className="disclosure roulette__details">
                <summary>Conseil du conservateur</summary>
                <CuratorPanel withBoost />
            </details>
        </section>
    );
}
