import { useState } from 'react';
import { withCoffee } from 'litha-coffee-loader';
import { exhibitPath, wingForYear } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { INTEREST_TAGS, recommend, type Recommendation } from '../api/curatorApi';
import { useStore, store, announce } from '../state/store';
import { learntTags } from '../ai/croupier.ts';
import { signal } from '../state/croupierActions';

/**
 * The AI curator: pick interests, get one catalogue-grounded suggestion with its reason.
 * The source is always shown; the local fallback is labelled when the model is unavailable.
 * Optionally the suggestion steers the Roulette du Temps towards that wing.
 */
export function CuratorPanel ({ headingLevel = 'h2', withBoost = false }: { headingLevel?: 'h2' | 'h3'; withBoost?: boolean })
{
    const { restored, settings, boostWing, prefs } = useStore();
    const learnt = learntTags(prefs, INTEREST_TAGS);
    const [tags, setTags] = useState<string[]>([]);
    const [rec, setRec] = useState<Recommendation | null>(null);
    const [seen, setSeen] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const H = headingLevel;

    const ask = async (again = false): Promise<void> => {
        setBusy(true);
        const exclude = again && rec ? [...seen, rec.exhibitId] : [];
        if (again && rec) signal(rec.exhibitId, 'skip');
        try
        {
            const r = await withCoffee(async (report) => {
                report(0.35);
                const result = await recommend(tags, restored, exclude);
                report(1);
                return result;
            }, {
                title: 'Le conservateur réfléchit…', message: 'Il prépare ta suggestion en même temps que ton café.',
                readyMessage: 'Café servi, suggestion prête.', autoCloseMs: 900, minFillMs: 800, reducedMotion: settings.reducedEffects
            });
            setSeen(exclude);
            setRec(r);
            if (r) announce(`Suggestion : ${catalogue.byId.get(r.exhibitId)?.title}.`);
        }
        finally { setBusy(false); }
    };

    const exhibit = rec ? catalogue.byId.get(rec.exhibitId) : undefined;
    const wing = exhibit ? wingForYear(exhibit.year) : null;
    return (
        <div style={{ display: 'grid', gap: 12 }}>
            <H className="pixel" style={{ fontSize: '.75rem', margin: 0 }}>Conseil du conservateur</H>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                <legend style={{ marginBottom: 8 }}>Ce qui t’intéresse (jusqu’à 5)</legend>
                <div className="chips">
                    {INTEREST_TAGS.map((tag) => {
                        const on = tags.includes(tag);
                        return (
                            <button key={tag} type="button" className="btn btn--small" aria-pressed={on} disabled={!on && tags.length >= 5}
                                onClick={() => setTags(on ? tags.filter((x) => x !== tag) : [...tags, tag])}>{tag}</button>
                        );
                    })}
                </div>
                {learnt.length > 0 && (
                    <button type="button" className="btn btn--small" style={{ marginTop: 8 }} onClick={() => { setTags(learnt); announce(`Centres d’intérêt appris : ${learnt.join(', ')}.`); }}>
                        Utiliser ce que le Croupier a appris ({learnt.join(', ')})
                    </button>
                )}
            </fieldset>
            <div className="guide__actions">
                <button type="button" className="btn btn--primary" disabled={busy} onClick={() => ask(false)}>{busy ? 'Le conservateur réfléchit…' : 'Demander une suggestion'}</button>
                {rec && <button type="button" className="btn" disabled={busy} onClick={() => ask(true)}>Une autre idée</button>}
            </div>
            {rec && exhibit && (
                <div className="result" aria-live="polite">
                    <p style={{ margin: '0 0 8px' }}><span className="fiction-label">{rec.source === 'model' ? 'Suggestion du conservateur IA' : 'Suggestion locale · IA hors ligne'}</span></p>
                    <p style={{ margin: '0 0 8px' }}>{rec.reason}</p>
                    <div className="guide__actions">
                        <a className="btn btn--small btn--primary" href={exhibitPath(exhibit.id)}>Ouvrir « {exhibit.title} »</a>
                        {withBoost && wing && (
                            <button type="button" className="btn btn--small" aria-pressed={boostWing === wing.id}
                                onClick={() => { store.set({ boostWing: boostWing === wing.id ? null : wing.id }); announce(boostWing === wing.id ? 'Roue remise à égalité.' : `La roue favorise l’aile ${wing.from}–${wing.to}.`); }}>
                                {boostWing === wing.id ? 'Remettre la roue à égalité' : `Orienter la roue vers ${wing.from}–${wing.to}`}
                            </button>
                        )}
                    </div>
                    {rec.source === 'local' && <p style={{ margin: '8px 0 0', fontSize: '.85rem', color: 'var(--color-muted)' }}>
                        Le modèle d’IA n’a pas répondu : cette suggestion vient d’une sélection locale par mots-clés, sans données personnelles.
                    </p>}
                </div>
            )}
        </div>
    );
}
