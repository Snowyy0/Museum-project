import { LithaLoader, type Beverage } from 'litha-coffee-loader';
import { store } from './state/store';

/*
 * The Litha café counter in the hall. Entering it opens the espresso machine with a drink menu;
 * the visitor picks a drink and the machine pours it. This is a coffee moment, not a loading
 * indicator: the pour has a fixed length per drink (brew()), and nothing is loading meanwhile.
 * The page itself loads without any coffee popup.
 */

const MENU: Beverage[] = ['ristretto', 'espresso', 'long', 'creme', 'cappuccino', 'latte'];

let cafe: LithaLoader | null = null;

/** Open the café. `onLeave` runs once the visitor closes it (after their drink, or earlier). */
export function openCafe (onLeave?: () => void): void
{
    // One café at a time: a second visit to the counter while it is open does nothing.
    if (cafe && cafe.state !== 'idle' && cafe.state !== 'destroyed') return;
    cafe?.destroy();
    const loader = new LithaLoader({
        menu: MENU,
        title: 'Comptoir Litha · Pause café',
        reducedMotion: store.get().settings.reducedEffects ? true : 'auto',
        messages: {
            greeting: 'Une petite pause café ?',
            intro: 'Pendant que vos souvenirs se restaurent…',
            readyDetail: 'Bonne dégustation !',
            closeLabel: 'Déguster et continuer la visite'
        }
    });
    cafe = loader;
    loader.addEventListener('select', () => { void loader.brew(); });
    loader.addEventListener('close', () => {
        loader.destroy();
        if (cafe === loader) cafe = null;
        onLeave?.();
    }, { once: true });
    loader.start();
}
