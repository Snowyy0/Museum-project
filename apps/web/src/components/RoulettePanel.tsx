import { WINGS, exhibitPath, wingForYear } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { useStore, type SpinResult } from '../state/store';
import { segmentWeights, RARITY_ODDS } from '../api/visitApi';
import { CuratorPanel } from './Curator';

const RARITY_FR = { commune: 'commune', rare: 'rare', legendaire: 'légendaire' } as const;

export function RoulettePanel ({ onSpin, spinning, result, error }: { onSpin: () => void; spinning: boolean; result: SpinResult | null; error: string | null })
{
    const balance = useStore((s) => s.balance);
    const cards = useStore((s) => s.cards);
    const boostWing = useStore((s) => s.boostWing);
    const weights = segmentWeights(boostWing);
    const total = weights.reduce((a, b) => a + b, 0);
    const owned = new Set(cards.map((c) => c.exhibitId));
    const exhibit = result ? catalogue.byId.get(result.exhibitId) : undefined;
    return (
        <section className="panel" id="lieu" tabIndex={-1} data-platform="roulette-controls" aria-labelledby="roulette-titre">
            <h1 id="roulette-titre">Roulette du Temps</h1>
            <p>Chaque souvenir restauré rapporte un jeton Mémoire. Mise un jeton : la roue choisit une décennie, puis une carte de souvenir de cette aile. Les jetons n’ont aucune valeur réelle : ils ne s’achètent pas et ne s’échangent pas.</p>
            <p><strong>Jetons Mémoire : {balance}</strong> · Cartes : {cards.length}</p>
            <div className="guide__actions">
                <button type="button" className="btn btn--primary" data-place="spin" onClick={onSpin} disabled={spinning}>
                    {spinning ? 'La roue tourne…' : 'Lancer la roue (1 jeton)'}
                </button>
                <a className="btn" href="/">Retour au hall</a>
            </div>
            {error && <p className="status-error" role="alert">{error} <a href="/ailes/2026-2035">Restaurer un souvenir</a></p>}
            {result && exhibit && !spinning && (
                <div className="result">
                    <p className="result__line">La roue s’arrête sur l’aile <strong>{wingForYear(exhibit.year)?.from}–{wingForYear(exhibit.year)?.to}</strong>.</p>
                    <p className="result__line">Carte <strong>{RARITY_FR[result.rarity]}</strong> : <a href={exhibitPath(exhibit.id)}>{exhibit.title}</a> ({exhibit.year}, <span className="fiction-label">Souvenir imaginé</span>){result.duplicate ? ' · doublon' : ' · nouvelle carte'}</p>
                </div>
            )}
            <h2 className="pixel section-label">Probabilités affichées</h2>
            <table className="odds">
                <caption className="sr-only">Chances de chaque aile et rareté des cartes</caption>
                <thead><tr><th scope="col">Aile</th><th scope="col">Chance</th><th scope="col">Cartes encore inédites</th></tr></thead>
                <tbody>
                    {WINGS.map((w) => {
                        const share = weights.filter((_, i) => i % 4 === WINGS.indexOf(w)).reduce((a, b) => a + b, 0) / total;
                        const inWing = catalogue.exhibits.filter((e) => wingForYear(e.year)?.id === w.id);
                        const fresh = inWing.filter((e) => !owned.has(e.id)).length;
                        return <tr key={w.id}><td>{w.from}–{w.to}{boostWing === w.id ? ' (conseillée)' : ''}</td><td>{Math.round(share * 1000) / 10} %</td><td>{fresh} / {inWing.length}</td></tr>;
                    })}
                </tbody>
            </table>
            <p className="small-copy">Rareté : commune {RARITY_ODDS.commune * 100} %, rare {RARITY_ODDS.rare * 100} %, légendaire {RARITY_ODDS.legendaire * 100} %. Tant qu’une aile a des cartes inédites, la roue en tire une nouvelle.</p>
            <CuratorPanel withBoost />
        </section>
    );
}
