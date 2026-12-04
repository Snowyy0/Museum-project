import { WINGS, exhibitsInWing, exhibitPath, wingForYear, type WingId } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import messages from '../../../content/guide.fr.json';
import { store, sayGuide, type GuideMessage } from './state/store';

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
    sayGuide({ id: 'welcome', text: t('welcome'), action: { label: t('welcomeAction'), command: 'start-tour' } }, { once: true });
}

export function guideWingEnter (wingId: WingId): void
{
    const wing = WINGS.find((w) => w.id === wingId)!;
    const next = firstUnrestored(wingId) ?? exhibitsInWing(catalogue, wingId)[0]?.id;
    const ex = next ? catalogue.byId.get(next) : undefined;
    sayGuide({
        id: `wing-${wingId}`,
        text: t('wingEnter', { range: `${wing.from}–${wing.to}`, title: wing.title, question: wing.question }),
        action: ex ? { label: t('wingEnterAction', { exhibit: ex.title }), href: exhibitPath(ex.id) } : undefined
    }, { once: true });
}

export function guideEmptyYear (year: number): void
{
    sayGuide({ id: `empty-${year}`, text: t('emptyYear', { year }), action: { label: t('emptyYearAction'), command: 'all-years' } });
}

export function guideAfterRestore (exhibitId: string): void
{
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

export function guideNoToken (): void
{
    const s = store.get();
    const wing = WINGS.find((w) => exhibitsInWing(catalogue, w.id).some((e) => !s.restored.includes(e.id))) ?? WINGS[2];
    sayGuide({ id: 'no-token', text: t('noToken'), action: { label: t('noTokenAction', { range: `${wing.from}–${wing.to}` }), href: `/ailes/${wing.id}` } }, { force: true });
}

/** Explicit « Parler à MUSEA »: always answers, with the most useful next step for where you are. */
export function guideTalk (wingId: WingId | null): void
{
    const s = store.get();
    let msg: Omit<GuideMessage, 'seq'>;
    const remainingHere = wingId ? exhibitsInWing(catalogue, wingId).filter((e) => !s.restored.includes(e.id)) : [];
    if (s.restored.length === 0 && !wingId)
    {
        const seed = catalogue.byId.get('banc-des-graines') ?? catalogue.exhibits[0];
        msg = { id: 'talk', text: t('talkStart', { exhibit: seed.title }), action: { label: `Lire « ${seed.title} »`, href: exhibitPath(seed.id) } };
    }
    else if (remainingHere.length > 0)
    {
        const ex = remainingHere[0];
        msg = { id: 'talk', text: t('talkWing', { left: remainingHere.length, exhibit: ex.title }), action: { label: `Lire « ${ex.title} »`, href: exhibitPath(ex.id) } };
    }
    else if (s.balance > 0)
    {
        msg = { id: 'talk', text: t('talkTokens', { balance: s.balance }), action: { label: 'Aller au Salon des Probabilités', href: '/roulette' } };
    }
    else if (s.restored.length < total)
    {
        const w = WINGS.find((x) => exhibitsInWing(catalogue, x.id).some((e) => !s.restored.includes(e.id)))!;
        msg = { id: 'talk', text: t('talkNext', { restored: s.restored.length, total, range: `${w.from}–${w.to}` }), action: { label: `Aller à l’aile ${w.from}–${w.to}`, href: `/ailes/${w.id}` } };
    }
    else msg = { id: 'talk', text: t('talkDone'), action: { label: 'Aller au Salon des Probabilités', href: '/roulette' } };
    sayGuide(msg, { force: true });
}
