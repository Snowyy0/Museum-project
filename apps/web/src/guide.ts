import { WINGS, exhibitsInWing, exhibitPath, wingForYear, type WingId } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import messages from '../../../content/guide.fr.json';
import { store, sayGuide, setMascotMood, type GuideMessage } from './state/store';

// MUSEA's contextual voice: it notices where the visitor is and what they did, offers one useful
// next action, and stays silent once « Masquer le guide » is chosen.

type Key = keyof typeof messages;

export function t (key: Key, vars: Record<string, string | number> = {}): string
{
    return messages[key].replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k] ?? ''));
}

const total = catalogue.exhibits.length;

function firstUnrestored (wingId: WingId): string | undefined
{
    const restored = store.get().restored;
    return exhibitsInWing(catalogue, wingId).find((e) => !restored.includes(e.id))?.id;
}

export function guideWelcome (): void
{
    setMascotMood('wave', 4000);
    sayGuide({ id: 'welcome', text: t('welcome'), action: { label: t('welcomeAction'), command: 'start-tour' } }, { once: true, unsolicited: true });
}

export function guideWingEnter (wingId: WingId): void
{
    const next = firstUnrestored(wingId) ?? exhibitsInWing(catalogue, wingId)[0]?.id;
    const ex = next ? catalogue.byId.get(next) : undefined;
    setMascotMood('wave', 3000);
    sayGuide({
        id: `wing-${wingId}`,
        text: ex ? t('wingEnter') : 'Cette aile n’a pas encore de souvenir à visiter.',
        action: ex ? { label: t('wingEnterAction', { exhibit: ex.title }), href: exhibitPath(ex.id) } : undefined
    }, { once: true, unsolicited: true });
}

export function guideEmptyYear (year: number): void
{
    setMascotMood('curious', 4000);
    sayGuide({ id: `empty-${year}`, text: t('emptyYear', { year }), action: { label: t('emptyYearAction'), command: 'all-years' } });
}

export function guideAfterRestore (exhibitId: string): void
{
    setMascotMood('celebrate', 4500);
    const s = store.get();
    if (s.restored.length === total) { sayGuide({ id: 'all-done', text: t('allDone', { total }) }, { once: true }); return; }
    const exhibit = catalogue.byId.get(exhibitId);
    const wing = exhibit && wingForYear(exhibit.year);
    if (!wing) return;
    const wingDone = exhibitsInWing(catalogue, wing.id).every((e) => s.restored.includes(e.id));
    if (wingDone)
    {
        const next = WINGS.find((w) => exhibitsInWing(catalogue, w.id).some((e) => !s.restored.includes(e.id)));
        if (next)
        {
            const range = `${next.from}–${next.to}`;
            sayGuide({ id: `wing-done-${wing.id}`, text: t('wingDone', { range: `${wing.from}–${wing.to}`, next: range }), action: { label: t('wingDoneAction', { next: range }), href: `/ailes/${next.id}` } }, { once: true });
            return;
        }
    }
    if (s.restored.length === 1) sayGuide({ id: 'first-restore', text: t('firstRestore'), action: { label: t('firstRestoreAction'), href: '/roulette' } }, { once: true });
}

export function nextUnrestored (restored: readonly string[])
{
    const seed = catalogue.byId.get('banc-des-graines');
    if (seed && !restored.includes(seed.id)) return seed;
    return catalogue.exhibits.find((exhibit) => !restored.includes(exhibit.id));
}

export function guideIdle (wingId: WingId | null): void
{
    const restored = store.get().restored;
    const id = wingId ? firstUnrestored(wingId) : nextUnrestored(restored)?.id;
    if (id)
    {
        setMascotMood('wave', 3500);
        sayGuide({
            id: 'idle',
            text: 'Besoin d’un point de départ ? Je peux t’ouvrir une plaque à restaurer.',
            action: { label: 'Ouvrir une plaque', href: exhibitPath(id) }
        }, { once: true, unsolicited: true });
    }
}

export function guideNoToken (): void
{
    const next = nextUnrestored(store.get().restored);
    if (next)
    {
        setMascotMood('curious', 3500);
        sayGuide({ id: 'no-token', text: t('noToken'), action: { label: t('noTokenAction'), href: exhibitPath(next.id) } });
    }
}

/** Explicit « Parler à MUSEA »: always answers, with the most useful next step for where you are. */
export function guideTalk (wingId: WingId | null): void
{
    setMascotMood('talk', 3500);
    const s = store.get();
    let msg: Omit<GuideMessage, 'seq'>;
    const remainingHere = wingId ? exhibitsInWing(catalogue, wingId).filter((e) => !s.restored.includes(e.id)) : [];
    if (s.restored.length === 0 && !wingId)
    {
        const first = nextUnrestored(s.restored);
        if (!first) return;
        msg = { id: 'talk', text: t('talkStart', { exhibit: first.title }), action: { label: `Lire « ${first.title} »`, href: exhibitPath(first.id) } };
    }
    else if (remainingHere.length > 0)
    {
        const ex = remainingHere[0];
        msg = { id: 'talk', text: t('talkWing', { exhibit: ex.title }), action: { label: `Lire « ${ex.title} »`, href: exhibitPath(ex.id) } };
    }
    else if (s.balance > 0)
    {
        msg = { id: 'talk', text: t('talkTokens'), action: { label: t('firstRestoreAction'), href: '/roulette' } };
    }
    else if (s.restored.length < total)
    {
        const w = WINGS.find((x) => exhibitsInWing(catalogue, x.id).some((e) => !s.restored.includes(e.id)))!;
        msg = { id: 'talk', text: t('talkNext', { restored: s.restored.length, total, range: `${w.from}–${w.to}` }), action: { label: `Aller à l’aile ${w.from}–${w.to}`, href: `/ailes/${w.id}` } };
    }
    else msg = { id: 'talk', text: t('talkDone'), action: { label: 'Aller au Salon des Probabilités', href: '/roulette' } };
    sayGuide(msg, { force: true });
}
