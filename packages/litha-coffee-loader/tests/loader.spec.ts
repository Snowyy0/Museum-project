import { readFile } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'http://litha.test';

/** Serve the built package from a fake origin and expose it as window.L. */
async function setup (page: Page, body = '<button id="opener">Ouvrir</button><div id="a"></div><div id="b"></div>'): Promise<string[]>
{
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await page.route(`${ORIGIN}/**`, async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/') return route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="fr"><body>${body}</body></html>` });
        const file = normalize(join(ROOT, path));
        if (!file.startsWith(ROOT)) return route.fulfill({ status: 403 });
        try { return await route.fulfill({ contentType: 'text/javascript', body: await readFile(file, 'utf8') }); }
        catch { return route.fulfill({ status: 404 }); }
    });
    await page.goto(`${ORIGIN}/`);
    await page.evaluate(async () => {
        (window as unknown as { L: unknown }).L = await import('/dist/index.js');
    });
    return requests;
}

const shadow = (page: Page, sel: string) => page.locator(`litha-coffee-loader >> ${sel}`);

test('initialises without touching the page', async ({ page }) => {
    await setup(page);
    const state = await page.evaluate(() => {
        const { LithaLoader } = (window as any).L;
        const l = new LithaLoader();
        return { state: l.state, progress: l.progress, element: l.element, hosts: document.querySelectorAll('litha-coffee-loader').length };
    });
    expect(state).toEqual({ state: 'idle', progress: 0, element: null, hosts: 0 });
});

test('start opens one modal and stop removes it', async ({ page }) => {
    await setup(page);
    await page.evaluate(() => {
        const l = new (window as any).L.LithaLoader();
        (window as any).l = l;
        l.start();
        l.start(); // a second start must not open a second popup
    });
    await expect(page.locator('litha-coffee-loader')).toHaveCount(1);
    await expect(shadow(page, 'dialog')).toBeVisible();
    expect(await page.evaluate(() => (window as any).l.element.shadowRoot.querySelector('dialog').matches(':modal'))).toBe(true);
    await expect(page.getByRole('dialog', { name: /LITHA/ })).toBeVisible();
    const reason = await page.evaluate(() => new Promise((resolve) => {
        const l = (window as any).l;
        l.addEventListener('close', (e: CustomEvent) => resolve(e.detail));
        l.stop();
    }));
    expect(reason).toEqual({ completed: false, reason: 'api' });
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).l.state)).toBe('idle');
    // Reusable after stop().
    await page.evaluate(() => (window as any).l.start());
    await expect(page.locator('litha-coffee-loader')).toHaveCount(1);
});

test('progress fills the cup and never flows back', async ({ page }) => {
    await setup(page);
    await page.evaluate(() => { (window as any).l = new (window as any).L.LithaLoader({ beverage: 'long' }).start(); });
    const bar = page.getByRole('progressbar');
    await expect(bar).toHaveAttribute('aria-valuenow', '0');
    await expect(shadow(page, '.panel')).toHaveClass(/is-empty/);

    for (const v of [25, 50, 75])
    {
        await page.evaluate((x) => (window as any).l.setProgress(x), v);
        await expect(bar).toHaveAttribute('aria-valuenow', String(v));
        await expect(shadow(page, '.pct')).toHaveText(`${v} %`);
    }
    const fill = await shadow(page, '.panel').evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--fill')));
    expect(fill).toBeCloseTo(0.75 * 0.9, 3); // long glass fills to 90 % of its height
    await expect(shadow(page, '.panel')).toHaveClass(/is-pouring/);
    await expect(shadow(page, '.panel')).toHaveClass(/steam-3/);
    await expect(shadow(page, '.status')).toHaveText('Votre café est presque prêt !');

    await page.evaluate(() => { const l = (window as any).l; l.setProgress(10); l.setProgress(Number.NaN); });
    await expect(bar).toHaveAttribute('aria-valuenow', '75');
    await page.evaluate(() => (window as any).l.setProgress(250));
    await expect(bar).toHaveAttribute('aria-valuenow', '100');
    // Reaching 100 % is not completion: only complete() serves the coffee.
    expect(await page.evaluate(() => (window as any).l.state)).toBe('loading');

    // The liquid really grows on screen.
    await page.waitForTimeout(800);
    const h = await shadow(page, '.drink[data-beverage="long"] .liquid').evaluate((el) => el.getBoundingClientRect().height);
    expect(h).toBeGreaterThan(10);
});

test('indeterminate mode brews without a percentage', async ({ page }) => {
    await setup(page);
    await page.evaluate(() => { (window as any).l = new (window as any).L.LithaLoader().start({ indeterminate: true }); });
    const bar = page.getByRole('progressbar');
    await expect(bar).not.toHaveAttribute('aria-valuenow', /.*/);
    await expect(bar).toHaveAttribute('aria-valuetext', 'Chargement en cours');
    await expect(shadow(page, '.panel')).toHaveClass(/is-indeterminate/);
    await expect(shadow(page, '.pct')).toBeHidden();
    expect(await page.evaluate(() => (window as any).l.isIndeterminate)).toBe(true);
    // Real progress arriving switches to determinate.
    await page.evaluate(() => (window as any).l.setProgress(30));
    await expect(bar).toHaveAttribute('aria-valuenow', '30');
    await expect(shadow(page, '.panel')).not.toHaveClass(/is-indeterminate/);
});

test('complete serves the coffee, focuses the button and restores focus on close', async ({ page }) => {
    await setup(page);
    await page.getByRole('button', { name: 'Ouvrir' }).focus();
    await page.evaluate(() => {
        const l = new (window as any).L.LithaLoader({ messages: { closeLabel: 'Entrer' } }).start();
        (window as any).l = l;
        (window as any).events = [];
        for (const t of ['ready', 'close']) l.addEventListener(t, () => (window as any).events.push(t));
        l.setProgress(60);
        (window as any).done = l.complete().then(() => 'closed');
    });
    const enter = page.getByRole('button', { name: 'Entrer' });
    await expect(enter).toBeVisible();
    await expect(enter).toBeFocused();
    await expect(shadow(page, '.bubble strong')).toHaveText('Votre café est prêt !');
    await expect(shadow(page, '.thanks')).toContainText('Merci Litha !');
    await expect(shadow(page, '.thanks')).toContainText('Bonne visite au musée !');
    await expect(shadow(page, '.panel')).toHaveClass(/is-ready/);
    await expect(shadow(page, '.panel')).not.toHaveClass(/is-pouring/); // the stream stops
    await expect(shadow(page, '[role="status"]')).toContainText('Votre café est prêt !');
    await enter.click();
    expect(await page.evaluate(() => (window as any).done)).toBe('closed');
    expect(await page.evaluate(() => (window as any).events)).toEqual(['ready', 'close']);
    await expect(page.getByRole('button', { name: 'Ouvrir' })).toBeFocused();
});

test('autoCloseMs closes by itself once ready', async ({ page }) => {
    await setup(page);
    const detail = await page.evaluate(() => new Promise((resolve) => {
        const l = new (window as any).L.LithaLoader({ autoCloseMs: 50, reducedMotion: true }).start();
        l.addEventListener('close', (e: CustomEvent) => resolve(e.detail));
        void l.complete();
    }));
    expect(detail).toEqual({ completed: true, reason: 'auto' });
});

test('destroy cleans up and forbids reuse', async ({ page }) => {
    await setup(page);
    const result = await page.evaluate(() => {
        const l = new (window as any).L.LithaLoader({ sound: false }).start();
        let destroyed = false;
        l.addEventListener('destroy', () => { destroyed = true; });
        l.setProgress(40);
        l.destroy();
        l.destroy(); // idempotent
        let threw = false;
        try { l.start(); } catch { threw = true; }
        l.setProgress(90); // ignored, no throw
        return { state: l.state, destroyed, threw, hosts: document.querySelectorAll('litha-coffee-loader').length };
    });
    expect(result).toEqual({ state: 'destroyed', destroyed: true, threw: true, hosts: 0 });
});

test('multiple instances stay independent', async ({ page }) => {
    await setup(page);
    await page.evaluate(() => {
        const { LithaLoader } = (window as any).L;
        (window as any).a = new LithaLoader({ container: document.getElementById('a'), beverage: 'espresso' }).start();
        (window as any).b = new LithaLoader({ container: document.getElementById('b'), beverage: 'cappuccino', theme: 'nuit' }).start({ indeterminate: true });
        (window as any).a.setProgress(40);
    });
    await expect(page.locator('#a litha-coffee-loader').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');
    await expect(page.locator('#b litha-coffee-loader').getByRole('progressbar')).not.toHaveAttribute('aria-valuenow', /.*/);
    await expect(page.locator('#b litha-coffee-loader')).toHaveAttribute('data-theme', 'nuit');
    await page.evaluate(() => (window as any).a.destroy());
    await expect(page.locator('#a litha-coffee-loader')).toHaveCount(0);
    await expect(page.locator('#b litha-coffee-loader')).toHaveCount(1);
});

test('accessibility basics: names, Escape and the dismissible option', async ({ page }) => {
    await setup(page);
    await page.evaluate(() => { (window as any).l = new (window as any).L.LithaLoader({ title: 'Ouverture du musée…' }).start(); });
    const dialog = page.getByRole('dialog', { name: /LITHA.*Ouverture du musée/ });
    await expect(dialog).toBeVisible();
    await expect(page.getByRole('progressbar', { name: 'Préparation du café' })).toBeVisible();
    const close = page.getByRole('button', { name: 'Fermer la pause café' });
    await expect(close).toBeEnabled();
    await expect(close).toBeFocused(); // first control receives focus
    await page.keyboard.press('Escape');
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0);

    // Not dismissible: Escape and × wait until the coffee is ready.
    await page.evaluate(() => { (window as any).l.start({ dismissible: false, reducedMotion: true }); });
    await expect(close).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(page.locator('litha-coffee-loader')).toHaveCount(1);
    await page.evaluate(() => { void (window as any).l.complete(); });
    await expect(close).toBeEnabled();
    await page.keyboard.press('Escape');
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0);
});

test('respects prefers-reduced-motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await setup(page);
    await page.evaluate(() => { new (window as any).L.LithaLoader().start({ indeterminate: true }); });
    await expect(shadow(page, '.panel')).toHaveClass(/reduced/);
    const animation = await shadow(page, '.stream-flow').first().evaluate((el) => getComputedStyle(el).animationName);
    expect(animation).toBe('none');
});

test('withCoffee brews indeterminately and returns the task result', async ({ page }) => {
    await setup(page);
    const result = await page.evaluate(async () => {
        const { withCoffee } = (window as any).L;
        let sawIndeterminate = false;
        const value = await withCoffee(async () => {
            const bar = document.querySelector('litha-coffee-loader')!.shadowRoot!.querySelector('[role="progressbar"]')!;
            sawIndeterminate = !bar.hasAttribute('aria-valuenow');
            return 42;
        }, { autoCloseMs: 0, reducedMotion: true });
        return { value, sawIndeterminate, hosts: document.querySelectorAll('litha-coffee-loader').length };
    });
    expect(result).toEqual({ value: 42, sawIndeterminate: true, hosts: 0 });
});

test('makes no network request of its own', async ({ page }) => {
    const requests = await setup(page);
    await page.evaluate(() => { void new (window as any).L.LithaLoader({ beverage: 'cappuccino' }).start().complete(); });
    await expect(page.locator('litha-coffee-loader')).toHaveCount(1);
    expect(requests.every((url) => url.startsWith(ORIGIN))).toBe(true);
});

test('a drink menu waits for the choice, then brew() pours and serves it', async ({ page }) => {
    await setup(page);
    await page.evaluate(() => {
        const l = new (window as any).L.LithaLoader({ menu: ['espresso', 'creme', 'latte'], animationSpeed: 4 });
        (window as any).l = l;
        (window as any).picked = null;
        l.addEventListener('select', (e: CustomEvent) => { (window as any).picked = e.detail.beverage; void l.brew(600); });
        l.start();
    });
    const menu = page.getByRole('group', { name: 'Choisissez votre boisson' });
    await expect(menu.getByRole('button')).toHaveText(['Espresso', 'Café crème', 'Latte macchiato']);
    await expect(menu.getByRole('button', { name: 'Espresso' })).toBeFocused();
    await expect(shadow(page, '.bubble strong')).toHaveText('Que désirez-vous ?');
    await expect(shadow(page, '.panel')).toHaveClass(/is-choosing/);
    await expect(shadow(page, '.panel')).not.toHaveClass(/is-pouring/); // nothing pours before the choice

    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter'); // keyboard picks « Café crème »
    expect(await page.evaluate(() => (window as any).picked)).toBe('creme');
    await expect(menu.getByRole('button', { name: 'Café crème' })).toHaveAttribute('aria-pressed', 'true');
    await expect(menu.getByRole('button', { name: 'Espresso' })).toHaveAttribute('aria-disabled', 'true');
    await expect(shadow(page, '.machine')).toHaveAttribute('data-beverage', 'creme');
    await expect(shadow(page, '.bubble strong')).toHaveText('Votre café crème est prêt !');
    await expect(page.getByRole('button', { name: 'Déguster' })).toBeFocused();
});

test('every drink has its own cup', async ({ page }) => {
    await setup(page);
    const drinks = await page.evaluate(() => {
        const { LithaLoader, BEVERAGES } = (window as any).L;
        const l = new LithaLoader({ reducedMotion: true }).start();
        const out: Record<string, number> = {};
        for (const b of Object.keys(BEVERAGES))
        {
            l.setBeverage(b);
            const cup = l.element.shadowRoot.querySelector(`.drink[data-beverage="${b}"] .cup`);
            out[b] = cup.getBoundingClientRect().height;
        }
        return out;
    });
    expect(Object.keys(drinks)).toEqual(['ristretto', 'espresso', 'long', 'creme', 'cappuccino', 'latte']);
    for (const h of Object.values(drinks)) expect(h).toBeGreaterThan(10);
});
