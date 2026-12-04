import { Modal } from './Modal';
import { KeysHelp } from './KeysHelp';
import { useStore, updateSettings, announce, silenceGuide, type Settings } from '../state/store';
import { t } from '../guide';

function Toggle ({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string })
{
    return (
        <li>
            <button type="button" className="btn settings-toggle" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
                <span>{label}{hint && <span className="place-meta">{hint}</span>}</span>
                <span aria-hidden="true">{checked ? 'Activé' : 'Désactivé'}</span>
            </button>
        </li>
    );
}

/** Pause menu: resume, go back to the hall, accessibility and sound settings, keyboard commands. */
export function SettingsDialog ({ onClose, onHall, onRecallGuide, scene }: { onClose: () => void; onHall: () => void; onRecallGuide: () => void; scene: 'explore' | 'roulette' })
{
    const settings = useStore((s) => s.settings);
    const set = (patch: Partial<Settings>): void => updateSettings(patch);
    return (
        <Modal title="Pause et réglages" onClose={onClose} closeLabel="Reprendre la visite">
            <div className="guide__actions">
                <button type="button" className="btn btn--primary" onClick={onClose}>Reprendre</button>
                <button type="button" className="btn" onClick={onHall}>Retour au hall</button>
                <a className="btn" href="/expositions" onClick={onClose}>Vue en liste</a>
            </div>
            <h3 className="pixel settings-heading">Confort</h3>
            <ul className="places settings-list">
                <Toggle label="Réduire les effets" hint="Animations, flashs, particules et lumières clignotantes" checked={settings.reducedEffects} onChange={(v) => set({ reducedEffects: v })} />
                <Toggle label="Réduire les flashs" checked={settings.reducedFlashes} onChange={(v) => set({ reducedFlashes: v })} />
                <Toggle label="Contraste élevé" checked={settings.highContrast} onChange={(v) => set({ highContrast: v })} />
                <Toggle label="Son" hint="Coupé au départ" checked={settings.sound} onChange={(v) => set({ sound: v })} />
                <Toggle label="Guide MUSEA" hint="Conseils selon le lieu et tes actions" checked={settings.guideEnabled} onChange={(v) => {
                    if (v) set({ guideEnabled: true });
                    else silenceGuide();
                    announce(v ? t('unsilenced') : t('silenced'));
                }} />
            </ul>
            <div className="field">
                <label htmlFor="guide-frequency">Fréquence des conseils de MUSEA</label>
                <select id="guide-frequency" value={settings.guideFrequency} onChange={(e) => set({ guideFrequency: e.target.value as Settings['guideFrequency'] })}>
                    <option value="discreet">Discrète · quand tu agis</option>
                    <option value="balanced">Équilibrée · après 30 s d’inactivité</option>
                    <option value="chatty">Bavarde · après 15 s d’inactivité</option>
                </select>
                <button type="button" className="btn btn--small" onClick={onRecallGuide}>Rappeler MUSEA</button>
            </div>
            <div className="field">
                <label htmlFor="shake-strength">Secousses de la scène · {settings.shakeStrength} %</label>
                <input id="shake-strength" type="range" min={0} max={100} step={5} value={settings.shakeStrength}
                    disabled={settings.reducedEffects} onChange={(e) => set({ shakeStrength: e.target.valueAsNumber })} />
            </div>
            <div className="field">
                <label htmlFor="text-size">Taille du texte</label>
                <select id="text-size" value={settings.textScale} onChange={(e) => set({ textScale: Number(e.target.value) as Settings['textScale'] })}>
                    <option value={1}>Normale</option>
                    <option value={1.25}>Grande (125 %)</option>
                    <option value={1.5}>Très grande (150 %)</option>
                    <option value={2}>Double (200 %)</option>
                </select>
            </div>
            <h3 className="pixel settings-heading">Commandes clavier</h3>
            <KeysHelp scene={scene} />
        </Modal>
    );
}
