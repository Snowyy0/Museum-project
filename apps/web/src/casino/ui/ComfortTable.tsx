import { useState } from 'react';
import { catalogue } from '@musea/shared/content';
import { useStore } from '../../state/store';
import {
    PRESETS, PRESET_IDS, FONT_LABELS, useComfort, applyPreset, clearPreset, setComfortFont, nudges, slices, ComfortText,
    type PresetId, type ComfortFont
} from '../../comfort';
import { comfortProbabilities, spinComfort, COMFORT_SPIN_MS } from '../comfortSpin';

const pct = (p: number): string => `${(Math.round(p * 1000) / 10).toLocaleString('fr-FR')} %`;
const R = 96;

function point (deg: number, r: number): [number, number]
{
    const a = ((deg - 90) * Math.PI) / 180;
    return [Math.cos(a) * r, Math.sin(a) * r];
}

/** The wheel, each slice as wide as its probability, under a fixed pointer at the top. */
function Wheel ({ p, rotation, spinning }: { p: Record<PresetId, number>; rotation: number; spinning: boolean })
{
    const reduced = useStore((s) => s.settings.reducedEffects);
    const list = slices(p);
    return (
        <svg className="comfort-wheel" viewBox="-110 -112 220 222" role="img"
            aria-label={`Roue du Confort : ${list.map((s) => `${PRESETS[s.id].label} ${pct(s.p)}`).join(', ')}.`}>
            <circle r={R + 6} fill="#3b2218" />
            <g style={{ transform: `rotate(${rotation}deg)`, transition: spinning && !reduced ? `transform ${COMFORT_SPIN_MS}ms cubic-bezier(.12,.62,.1,1)` : 'none' }}>
                {list.map((s) => {
                    const [x0, y0] = point(s.start, R);
                    const [x1, y1] = point(s.end, R);
                    const large = s.end - s.start > 180 ? 1 : 0;
                    const mid = (s.start + s.end) / 2;
                    const [lx, ly] = point(mid, R * 0.62);
                    return (
                        <g key={s.id}>
                            <path d={`M0 0 L${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`}
                                fill={PRESETS[s.id].colour} stroke="#121016" strokeWidth="1.5" />
                            {s.end - s.start >= 20 && <text x={lx} y={ly} fill="#121016" fontSize="10" fontWeight="700" textAnchor="middle" dominantBaseline="middle"
                                transform={`rotate(${mid > 180 ? mid + 90 : mid - 90} ${lx} ${ly})`}>{PRESETS[s.id].short}</text>}
                        </g>
                    );
                })}
                <circle r="14" fill="#a87850" stroke="#121016" strokeWidth="1.5" />
            </g>
            <path d="M-8 -110 L8 -110 L0 -92 Z" fill="#ffd38a" stroke="#121016" strokeWidth="1.5" />
        </svg>
    );
}

/** Roue du Confort: a free wheel of accessibility profiles that leans towards what the visitor seems to need. */
export function ComfortTable ()
{
    const active = useComfort((s) => s.active);
    const source = useComfort((s) => s.source);
    const font = useComfort((s) => s.font);
    const signals = useComfort((s) => s.signals);
    const wheel = useComfort((s) => s.wheel);
    useStore((s) => s.settings); // live probabilities follow the text size
    const live = comfortProbabilities();
    const shown = wheel.frozen ?? live;
    const why = nudges(signals, active);
    const opened = useStore((s) => s.restored);
    const [sample, setSample] = useState(opened[0] ?? catalogue.exhibits[0].id);
    const sampleExhibit = catalogue.byId.get(sample) ?? catalogue.exhibits[0];
    return (
        <section className="comfort-table" aria-labelledby="confort-titre">
            <h2 id="confort-titre" className="pixel casino-heading">Roue du Confort</h2>
            <p className="flush">Une roue gratuite, sans jeton, qui te fait essayer un profil d’accessibilité : contraste, lecture dys, « Facile à lire », écoute, zen ou grand texte. Quand un profil réécrit les plaques, une IA les adapte à partir du texte de la plaque, sans rien inventer. Tu peux aussi choisir un profil directement.</p>
            <div className="comfort-spin">
                <Wheel p={shown} rotation={wheel.rotation} spinning={wheel.spinning} />
                <div className="comfort-spin__side">
                    <button type="button" className="btn btn--primary" data-place="comfort-spin" onClick={() => void spinComfort()} disabled={wheel.spinning}>
                        {wheel.spinning ? 'La roue tourne…' : 'Faire tourner la Roue du Confort (A)'}
                    </button>
                    {wheel.landed && !wheel.spinning && <p className="flush">La roue s’est arrêtée sur <strong>{PRESETS[wheel.landed].label}</strong>.</p>}
                    {active
                        ? <p className="status-ok flush">Profil actif : <strong>{PRESETS[active].label}</strong>{source === 'roue' ? ' (tiré par la roue)' : ' (choisi)'}. {PRESETS[active].description}</p>
                        : <p className="small-copy flush">Aucun profil actif : affichage normal.</p>}
                    {active && <div><button type="button" className="btn btn--small" onClick={clearPreset}>Revenir à l’affichage normal</button></div>}
                    {active === 'dys' && (
                        <fieldset className="comfort-fonts">
                            <legend>Police de lecture</legend>
                            {(Object.keys(FONT_LABELS) as ComfortFont[]).map((f) => (
                                <label key={f}><input type="radio" name="comfort-font" checked={font === f} onChange={() => setComfortFont(f)} /> {FONT_LABELS[f]}</label>
                            ))}
                        </fieldset>
                    )}
                </div>
            </div>

            <div className="casino-block">
                <h3 className="pixel casino-heading">Chances du prochain lancer</h3>
                <ul className="casino-list casino-list--plain">
                    {slices(live).map((s) => (
                        <li key={s.id} className="comfort-odds">
                            <span className="comfort-odds__swatch" style={{ background: PRESETS[s.id].colour }} aria-hidden="true" />
                            <span>{PRESETS[s.id].label} · {pct(s.p)}</span>
                        </li>
                    ))}
                </ul>
                <h3 className="pixel casino-heading">Pourquoi la roue penche</h3>
                {why.length === 0
                    ? <p className="flush">Aucun signal pour l’instant : chaque profil a la même chance.</p>
                    : <ul className="casino-list">{why.map((n, i) => <li key={i}>{PRESETS[n.preset].label} ×{n.factor.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} : {n.reason}</li>)}</ul>}
                <p className="small-copy flush">Ces signaux (mouvements de la souris, zoom, clavier, temps passé sur les plaques, réglages du système) sont calculés dans ton navigateur et ne sont ni envoyés ni conservés. Pour réécrire une plaque, seul son identifiant part vers le serveur du musée.</p>
            </div>

            <fieldset className="comfort-choice">
                <legend>Choisir directement</legend>
                <label><input type="radio" name="comfort-preset" checked={active === null} onChange={clearPreset} /> Affichage normal</label>
                {PRESET_IDS.map((id) => (
                    <label key={id}>
                        <input type="radio" name="comfort-preset" checked={active === id} onChange={() => applyPreset(id, 'choix')} />
                        {' '}<strong>{PRESETS[id].label}</strong> · <span className="small-copy">{PRESETS[id].description}</span>
                    </label>
                ))}
            </fieldset>

            <div className="casino-block">
                <h3 className="pixel casino-heading">Aperçu sur une plaque</h3>
                <div className="field">
                    <label htmlFor="comfort-sample">Plaque</label>
                    <select id="comfort-sample" value={sampleExhibit.id} onChange={(e) => setSample(e.target.value)}>
                        {catalogue.exhibits.map((e) => <option key={e.id} value={e.id}>{e.title} ({e.year})</option>)}
                    </select>
                </div>
                <div className="comfort-preview">
                    <p className="flush"><strong>{sampleExhibit.title}</strong> · <span className="fiction-label">Souvenir imaginé</span></p>
                    <ComfortText exhibit={sampleExhibit} track={false} />
                </div>
            </div>
        </section>
    );
}
