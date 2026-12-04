/*
 * litha-coffee-loader
 * A modal coffee break shown while something loads: a pixel-art Litha espresso machine fills a cup
 * at the pace of the real progress you report. Framework-free, no dependency, no network request,
 * no storage, no font download.
 */
import { LithaLoader, type LithaLoaderOptions } from './loader.js';
import type { Beverage } from './animation.js';

export { LithaLoader } from './loader.js';
export type { LithaLoaderOptions, LithaColors, LithaMessages, LithaTheme, LithaState, LithaCloseDetail } from './loader.js';
export { BEVERAGES, stageFor } from './animation.js';
export type { Beverage, BeverageSpec, Stage } from './animation.js';

/** Options of the original 0.1 helpers. */
export interface CoffeeLoaderOptions extends Omit<LithaLoaderOptions, 'beverage'> {
    /** Old name of `beverage`. */
    drink?: Beverage;
    beverage?: Beverage;
    /** Message once the coffee is ready. */
    readyMessage?: string;
    /** Label of the button that closes the popup once ready. */
    closeLabel?: string;
}

/** Handle returned by openCoffeeLoader(). Progress is a fraction from 0 to 1. */
export interface CoffeeLoaderHandle {
    readonly loader: LithaLoader;
    readonly element: HTMLElement | null;
    /** Report real progress between 0 and 1. */
    setProgress (value: number): void;
    setMessage (message: string): void;
    /** Mark loading as finished. Resolves when the popup has closed. */
    complete (): Promise<void>;
    /** Close immediately, ready or not (e.g. on error). */
    close (): void;
    /** Resolves when the popup has closed. */
    readonly closed: Promise<void>;
}

function toOptions (options: CoffeeLoaderOptions): LithaLoaderOptions
{
    const { drink, readyMessage, closeLabel, beverage, messages, ...rest } = options;
    return {
        ...rest,
        beverage: beverage ?? drink,
        messages: {
            ...(readyMessage !== undefined ? { ready: readyMessage } : {}),
            ...(closeLabel !== undefined ? { closeLabel } : {}),
            ...messages
        }
    };
}

/** Open a one-off loader and drive it with progress from 0 to 1. It is destroyed when it closes. */
export function openCoffeeLoader (options: CoffeeLoaderOptions = {}): CoffeeLoaderHandle
{
    const loader = new LithaLoader(toOptions(options)).start();
    const closed = loader.closed.then(() => loader.destroy());
    return {
        loader,
        get element () { return loader.element; },
        setProgress: (v) => { loader.setProgress(v * 100); },
        setMessage: (m) => { loader.setMessage(m); },
        complete: () => loader.complete().then(() => closed),
        close: () => loader.stop(),
        closed
    };
}

/**
 * Show the coffee break while `task` runs. The cup brews without a percentage until the task
 * reports real progress (0 to 1) through `report`; it fills completely once the task resolves.
 * If the task fails, the popup closes and the error is rethrown.
 */
export async function withCoffee<T> (task: (report: (progress: number) => void) => Promise<T>, options: CoffeeLoaderOptions = {}): Promise<T>
{
    const h = openCoffeeLoader({ indeterminate: true, ...options });
    try
    {
        const result = await task((p) => h.setProgress(p));
        await h.complete();
        return result;
    }
    catch (error)
    {
        h.close();
        throw error;
    }
}
