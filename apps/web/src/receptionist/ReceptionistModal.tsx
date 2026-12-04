import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { catalogue } from '@musea/shared/content';
import {
    RECEPTIONIST_LIMITS,
    actionToTarget,
    type MascotMood,
    type ReceptionistAction,
    type ReceptionistContext,
    type ReceptionistLocation,
    type ReceptionistTurn
} from '@musea/shared/receptionist';
import type { WingId } from '@musea/shared';
import { Modal } from '../components/Modal';
import { getMuseaMoodPortrait } from '../game/art/characters';
import { announce, setMascotMood, useStore } from '../state/store';
import { askReceptionist } from './api';
import { welcomeGreeting } from './local';
import './receptionist.css';

interface ChatEntry {
    id: number;
    role: 'user' | 'assistant';
    text: string;
    mood?: MascotMood;
    actions?: ReceptionistAction[];
    suggestions?: string[];
    source?: 'model' | 'local';
}

const MOOD_LABELS: Record<MascotMood, string> = {
    idle: 'À l’écoute',
    wave: 'Bienvenue !',
    talk: 'MUSEA te répond',
    think: 'MUSEA réfléchit…',
    curious: 'Curieuse',
    celebrate: 'Bravo !'
};

// Keep the session thread in memory while navigating between rooms (never persisted to storage).
let sessionEntries: ChatEntry[] | null = null;
let nextEntryId = 1;

function makeInitialEntries (context: ReceptionistContext): ChatEntry[]
{
    const welcome = welcomeGreeting(context);
    return [{
        id: nextEntryId++,
        role: 'assistant',
        text: welcome.reply,
        mood: welcome.mood,
        actions: welcome.actions,
        suggestions: welcome.suggestions
    }];
}

export function resetReceptionistSession (): void
{
    sessionEntries = null;
}

interface Props {
    location: ReceptionistLocation;
    wingId: WingId | null;
    onClose: () => void;
    onAction: (target: { href?: string; command?: string }) => void;
}

export function ReceptionistModal ({ location, wingId, onClose, onAction }: Props)
{
    const restored = useStore((s) => s.restored);
    const balance = useStore((s) => s.balance);
    const mascotMood = useStore((s) => s.mascotMood);
    const inputId = useId();
    const logRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const context = useMemo<ReceptionistContext>(() => ({
        location,
        wingId,
        restored,
        balance
    }), [location, wingId, restored, balance]);

    const [entries, setEntries] = useState<ChatEntry[]>(() => {
        if (!sessionEntries || sessionEntries.length === 0) sessionEntries = makeInitialEntries(context);
        return sessionEntries;
    });
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);

    const lastAssistant = [...entries].reverse().find((e) => e.role === 'assistant');
    const currentMood: MascotMood = busy ? 'think' : (lastAssistant?.mood ?? mascotMood ?? 'wave');
    const portrait = getMuseaMoodPortrait(currentMood);
    const total = catalogue.exhibits.length;
    const restoredCount = restored.filter((id) => catalogue.byId.has(id)).length;

    useEffect(() => {
        sessionEntries = entries;
    }, [entries]);

    useEffect(() => {
        setMascotMood('wave');
        return () => setMascotMood('idle');
    }, []);

    useEffect(() => {
        const el = logRef.current;
        if (el) el.scrollTop = el.scrollHeight;
    }, [entries, busy]);

    const sendMessage = async (text: string): Promise<void> => {
        const clean = text.trim();
        if (!clean || busy) return;

        const userEntry: ChatEntry = { id: nextEntryId++, role: 'user', text: clean };
        const history: ReceptionistTurn[] = entries
            .slice(-RECEPTIONIST_LIMITS.historyTurns)
            .map((e) => ({ role: e.role, content: e.text }));

        setEntries((prev) => [...prev, userEntry]);
        setDraft('');
        setBusy(true);
        setMascotMood('think');

        try
        {
            const reply = await askReceptionist(clean, history, context);
            const assistantEntry: ChatEntry = {
                id: nextEntryId++,
                role: 'assistant',
                text: reply.reply,
                mood: reply.mood,
                actions: reply.actions,
                suggestions: reply.suggestions,
                source: reply.source
            };
            setEntries((prev) => [...prev, assistantEntry]);
            setMascotMood(reply.mood);
            announce(`MUSEA répond : ${reply.reply}`);
        }
        finally
        {
            setBusy(false);
            requestAnimationFrame(() => inputRef.current?.focus());
        }
    };

    const handleSubmit = (event: FormEvent): void => {
        event.preventDefault();
        void sendMessage(draft);
    };

    const handleAction = (action: ReceptionistAction): void => {
        const target = actionToTarget(action);
        onClose();
        onAction(target);
    };

    const handleReset = (): void => {
        const fresh = makeInitialEntries(context);
        sessionEntries = fresh;
        setEntries(fresh);
        setMascotMood('wave');
        announce('Nouvelle discussion avec MUSEA.');
        inputRef.current?.focus();
    };

    return (
        <Modal title="Accueil · Discuter avec MUSEA" className="receptionist-dialog" onClose={onClose} closeLabel="Fermer l’accueil">
            <div className="receptionist__stage">
                <div className={`receptionist__portrait receptionist__portrait--${currentMood}`} aria-hidden="true">
                    {portrait && <img src={portrait} alt="" />}
                </div>
                <div className="receptionist__meta">
                    <div className="receptionist__badges">
                        <span className="receptionist__mood">{MOOD_LABELS[currentMood]}</span>
                        {lastAssistant?.source && (
                            <span className="fiction-label">
                                {lastAssistant.source === 'model' ? 'Réceptionniste IA' : 'Mode local · IA hors ligne'}
                            </span>
                        )}
                    </div>
                    <p className="receptionist__progress">
                        Souvenirs restaurés : <strong>{restoredCount} / {total}</strong> · Jetons Mémoire : <strong>{balance}</strong>
                    </p>
                </div>
                {entries.length > 1 && (
                    <button type="button" className="btn btn--small btn--quiet receptionist__reset" onClick={handleReset} disabled={busy}>
                        Nouvelle discussion
                    </button>
                )}
            </div>

            <div className="receptionist__log" ref={logRef} role="log" aria-live="polite" aria-label="Discussion avec MUSEA">
                {entries.map((entry) => (
                    <article key={entry.id} className={`receptionist__msg receptionist__msg--${entry.role}`}>
                        <p className="receptionist__speaker">{entry.role === 'assistant' ? 'MUSEA' : 'Toi'}</p>
                        <p className="receptionist__bubble">{entry.text}</p>
                        {entry.actions && entry.actions.length > 0 && (
                            <div className="receptionist__actions">
                                {entry.actions.map((action, idx) => (
                                    <button key={`${entry.id}-a-${idx}`} type="button" className="btn btn--small btn--primary"
                                        onClick={() => handleAction(action)}>
                                        {action.label}
                                    </button>
                                ))}
                            </div>
                        )}
                        {entry.id === lastAssistant?.id && entry.suggestions && entry.suggestions.length > 0 && !busy && (
                            <div className="receptionist__chips" aria-label="Questions suggérées">
                                {entry.suggestions.map((chip) => (
                                    <button key={chip} type="button" className="btn btn--small receptionist__chip"
                                        onClick={() => void sendMessage(chip)}>
                                        {chip}
                                    </button>
                                ))}
                            </div>
                        )}
                    </article>
                ))}
                {busy && (
                    <p className="receptionist__thinking" role="status">
                        MUSEA consulte le catalogue du musée…
                    </p>
                )}
            </div>

            <form className="receptionist__form" onSubmit={handleSubmit}>
                <label className="sr-only" htmlFor={inputId}>Pose une question à MUSEA</label>
                <input
                    id={inputId}
                    ref={inputRef}
                    type="text"
                    className="receptionist__input"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Ex. : Que voir en 2032 ? Comment gagner un jeton ?"
                    maxLength={RECEPTIONIST_LIMITS.messageChars}
                    autoComplete="off"
                    disabled={busy}
                />
                <button type="submit" className="btn btn--primary receptionist__send" disabled={busy || draft.trim().length === 0}>
                    {busy ? 'Envoi…' : 'Envoyer'}
                </button>
            </form>
        </Modal>
    );
}
