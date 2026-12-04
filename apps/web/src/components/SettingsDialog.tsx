import { useId, type ReactNode } from 'react';
import { Modal } from './Modal';
import { KeysHelp } from './KeysHelp';
import { Logo } from './Header';
import { useStore, updateSettings, announce, silenceGuide, type Settings } from '../state/store';
import { t } from '../guide';
import { getMuseaPortrait } from '../game/art/characters';
import '../styles/settings.css';

function Toggle ({ label, checked, onChange, icon, hint }: {
    label: string;
    checked: boolean;
    onChange: (v: boolean) => void;
    icon: ReactNode;
    hint?: string;
})
{
    const id = useId();
    return (
        <li>
            <button type="button" className="settings-toggle" role="switch" aria-checked={checked} aria-labelledby={id}
                aria-describedby={hint ? `${id}-hint` : undefined} onClick={() => onChange(!checked)}>
                <span className="settings-icon" aria-hidden="true">{icon}</span>
                <span className="settings-toggle__copy">
                    <span id={id}>{label}</span>
                    {hint && <span id={`${id}-hint`} className="settings-toggle__hint">{hint}</span>}
                </span>
                <span className="settings-toggle__state" aria-hidden="true">{checked ? 'Activé' : 'Désactivé'}</span>
            </button>
        </li>
    );
}

function SettingsTrim ()
{
    const portrait = getMuseaPortrait();
    return (
        <div className="settings-trim" aria-hidden="true">
            <div className="settings-pier">
                <span className="settings-pennant"><Logo /></span>
                <span className="settings-sconce" />
                <span className="settings-sconce settings-sconce--lower" />
                <span className="settings-planter" />
            </div>
            <div className="settings-pier">
                <span className="settings-pennant"><span className="settings-hourglass" /></span>
                <span className="settings-sconce" />
                {portrait && <span className="settings-monitor"><img src={portrait} alt="" /></span>}
                <span className="settings-sconce settings-sconce--lower" />
                <span className="settings-planter" />
            </div>
        </div>
    );
}

/** Pause menu: resume, go back to the hall, accessibility and sound settings, keyboard commands. */
export function SettingsDialog ({ onClose, onHall, onRecallGuide, scene }: { onClose: () => void; onHall: () => void; onRecallGuide: () => void; scene: 'explore' | 'roulette' })
{
    const settings = useStore((s) => s.settings);
    const set = (patch: Partial<Settings>): void => updateSettings(patch);
    return (
        <Modal title="Pause et réglages" className="settings-dialog" onClose={onClose} closeLabel="Reprendre la visite"
            closeIcon={<span className="settings-icon" aria-hidden="true">▶</span>}>
            <SettingsTrim />
            <div className="settings-actions">
                <button type="button" className="btn" onClick={onHall}><Logo /> Retour au hall</button>
                <a className="btn" href="/expositions" onClick={onClose}><span className="settings-icon" aria-hidden="true">☷</span> Vue en liste</a>
            </div>
            <section className="museum-frame settings-section" aria-labelledby="pause-comfort">
                <h3 className="museum-frame settings-section__title" id="pause-comfort">Confort</h3>
                <ul className="settings-list">
                    <Toggle label="Réduire les effets" icon="✦" hint="Animations, flashs, particules et lumières clignotantes" checked={settings.reducedEffects} onChange={(v) => set({ reducedEffects: v })} />
                    <Toggle label="Réduire les flashs" icon="⚡︎" checked={settings.reducedFlashes} onChange={(v) => set({ reducedFlashes: v })} />
                    <Toggle label="Contraste élevé" icon="◐" checked={settings.highContrast} onChange={(v) => set({ highContrast: v })} />
                    <Toggle label="Effets sonores du jeu" icon="♬" hint="Coupés au départ" checked={settings.sound} onChange={(v) => set({ sound: v })} />
                    <Toggle label="Guide MUSEA" icon={<span className="settings-guide-icon" />} hint="Conseils selon le lieu et tes actions" checked={settings.guideEnabled} onChange={(v) => {
                        if (v) set({ guideEnabled: true });
                        else silenceGuide();
                        announce(v ? t('unsilenced') : t('silenced'));
                    }} />
                </ul>
                <div className="settings-fields">
                    <div className="field">
                        <label htmlFor="guide-frequency">Fréquence des conseils de MUSEA</label>
                        <select id="guide-frequency" value={settings.guideFrequency} onChange={(e) => set({ guideFrequency: e.target.value as Settings['guideFrequency'] })}>
                            <option value="discreet">Discrète · quand tu agis</option>
                            <option value="balanced">Équilibrée · après 30 s d’inactivité</option>
                            <option value="chatty">Bavarde · après 15 s d’inactivité</option>
                        </select>
                    </div>
                    <button type="button" className="btn" onClick={onRecallGuide}><span className="settings-icon" aria-hidden="true">↻</span> Rappeler MUSEA</button>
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
                </div>
            </section>
            <section className="museum-frame settings-section" aria-labelledby="pause-controls">
                <h3 className="museum-frame settings-section__title" id="pause-controls">Commandes clavier</h3>
                <KeysHelp scene={scene} />
            </section>
        </Modal>
    );
}
