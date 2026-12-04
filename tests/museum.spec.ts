import { expect, test, type Locator, type Page } from '@playwright/test';

const seed = '/objets/banc-des-graines';
const wing = '/ailes/2026-2035';

async function dismissCoffee (page: Page): Promise<void>
{
    const enter = page.getByRole('button', { name: 'Entrer dans le musée' });
    if (await enter.isVisible()) await enter.click();
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0);
    // The stage becomes focusable once every texture is generated.
    await expect(page.locator('#game-container')).toHaveAttribute('tabindex', '0', { timeout: 15000 });
}

async function tabTo (page: Page, target: Locator): Promise<void>
{
    for (let i = 0; i < 70; i++)
    {
        if (await target.evaluate((el) => document.activeElement === el)) return;
        await page.keyboard.press('Tab');
    }
    await expect(target).toBeFocused();
}

async function checkPlatforms (page: Page): Promise<void>
{
    const platforms = await page.locator('[data-platform]').evaluateAll((nodes) => nodes
        .filter((node) => node.getClientRects().length > 0)
        .map((node) => ({ id: node.getAttribute('data-platform'), rect: node.getBoundingClientRect().toJSON() })));
    expect(platforms.length).toBeGreaterThan(1);
    expect(new Set(platforms.map(({ id }) => id)).size).toBe(platforms.length);
    for (const [index, { rect: a, id }] of platforms.entries())
        for (const { rect: b, id: other } of platforms.slice(index + 1))
            expect(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, id + ' overlaps ' + other).toBe(false);
}

test('V1 explores the lobby and 2032 by canvas and HTML, then restores focus', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    const canvas = page.locator('#game-container canvas');
    await expect(canvas).toBeVisible();
    await dismissCoffee(page);
    const access = page.locator('.game-access > summary');
    await expect(page.locator('[data-place="door-2026-2035"]')).toBeHidden();
    await page.screenshot({ path: testInfo.outputPath('lobby.png') });
    const bounds = (await canvas.boundingBox())!;
    const door = { x: bounds.x + bounds.width * (446 / 640), y: bounds.y + bounds.height * (120 / 360) };
    await page.mouse.move(door.x, door.y);
    await expect(canvas).toHaveCSS('cursor', 'pointer');
    await page.mouse.click(door.x, door.y);
    await expect(page).toHaveURL(new RegExp(wing + '$'));
    await access.click();
    const terminal = page.getByLabel('Filtrer par année', { exact: true });
    await terminal.selectOption('2031');
    await expect(page.getByText('Aucun souvenir pour cette année')).toBeVisible();
    await page.locator('#lieu').getByRole('button', { name: 'Voir toute l’aile' }).click();
    await terminal.selectOption('2032');
    const plaque = page.locator('[data-place="case-banc-des-graines"]');
    await expect(plaque).toBeVisible();
    await plaque.click();
    const dialog = page.getByRole('dialog', { name: 'Le banc des graines' });
    await expect(dialog.getByText('Souvenir imaginé', { exact: true })).toBeVisible();
    await expect(dialog.getByText('2032', { exact: true })).toBeVisible();
    await expect(plaque).toContainText('Tu es juste devant.');
    await page.keyboard.press('Escape');
    await expect(plaque).toBeFocused();
    await expect(terminal).toHaveValue('2032');
    await checkPlatforms(page);
    await access.click();
    const stage = page.getByRole('application');
    await tabTo(page, stage);
    await expect(page.locator('.stage__focus-hint')).toBeVisible();
    await page.keyboard.press('Space');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    expect(errors).toEqual([]);
});

test('V2 retries a failed restoration and finds the same reward in a tour and after reload', async ({ page }) => {
    let restored = false;
    let requests = 0;
    await page.route('**/api/visit', (route) => route.fulfill({
        json: { restored: restored ? [seed.split('/').at(-1)] : [], balance: Number(restored), cards: [] }
    }));
    await page.route('**/api/visit/restorations/banc-des-graines', (route) => {
        requests++;
        if (requests === 1) return route.abort();
        const newlyAwarded = !restored;
        restored = true;
        return route.fulfill({ json: { restored: ['banc-des-graines'], balance: 1, newlyAwarded } });
    });
    await page.goto(seed);
    await page.getByRole('button', { name: 'Restaurer ce souvenir' }).click();
    await expect(page.getByText('La restauration n’a pas abouti.', { exact: false })).toBeVisible();
    await expect(page.getByRole('dialog').getByText('Souvenir imaginé', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await expect(page.getByText('✓ Souvenir restauré. Un jeton Mémoire gagné.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Fermer la plaque' }).click();
    await page.getByRole('link', { name: 'Visites guidées', exact: true }).click();
    await page.getByRole('button', { name: 'Commencer la visite' }).first().click();
    await page.getByRole('button', { name: 'Étape suivante' }).click();
    await page.getByRole('button', { name: 'Étape suivante' }).click();
    await expect(page).toHaveURL(new RegExp(seed + '$'));
    await expect(page.getByText('✓ Souvenir restauré.', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText('✓ Souvenir restauré.', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Étape suivante' })).toBeVisible();
    expect(requests).toBe(2);
});

test('V3 follows and exits a tour from the hall', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#game-container canvas')).toBeVisible();
    await dismissCoffee(page);
    await page.locator('.game-access > summary').click();
    await page.locator('[data-place="tour"]').click();
    await expect(page).toHaveURL(/objets\/atelier-sans-frontieres$/);
    await expect(page.getByRole('dialog').getByText(/Étape 1 sur 4/)).toBeVisible();
    await page.getByRole('button', { name: 'Étape suivante' }).click();
    await expect(page).toHaveURL(/objets\/toit-solaire-partage$/);
    await expect(page.getByRole('dialog').getByText(/Étape 2 sur 4/)).toBeVisible();
    await page.getByRole('button', { name: 'Quitter la visite' }).click();
    await expect(page).toHaveURL('/');
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0);
    await expect(page.locator('#game-container canvas')).toBeVisible();
});

for (const width of [320, 480])
{
    test('V4 keyboard-only visit with reduced effects and 200% text at ' + width + 'px', async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: 760 });
        await page.goto('/expositions');
        const settings = page.getByRole('button', { name: 'Réglages et pause' });
        await tabTo(page, settings);
        await page.keyboard.press('Enter');
        const pause = page.getByRole('dialog');
        await expect(pause.getByRole('heading', { name: 'Commandes clavier' })).toBeVisible();
        const effects = pause.getByRole('switch', { name: /Réduire les effets/ });
        await tabTo(page, effects);
        await page.keyboard.press('Space');
        await expect(effects).toHaveAttribute('aria-checked', 'true');
        const guide = pause.getByRole('switch', { name: /Guide MUSEA/ });
        await tabTo(page, guide);
        await page.keyboard.press('Space');
        await expect(guide).toHaveAttribute('aria-checked', 'false');
        const scale = pause.getByLabel('Taille du texte');
        await tabTo(page, scale);
        await page.keyboard.press('End');
        await page.keyboard.press('Enter');
        await expect(scale).toHaveValue('2');
        expect(await pause.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
        await page.keyboard.press('Escape');
        await expect(settings).toBeFocused();
        await expect(page.locator('html')).toHaveCSS('font-size', '32px');
        const link = page.getByRole('link', { name: 'Le banc des graines' });
        await tabTo(page, link);
        await page.keyboard.press('Enter');
        const dialog = page.getByRole('dialog');
        const restore = dialog.getByRole('button', { name: 'Restaurer ce souvenir' });
        await tabTo(page, restore);
        await page.keyboard.press('Enter');
        await expect(dialog.getByText('✓ Souvenir restauré. Un jeton Mémoire gagné.')).toBeVisible();
        await expect(page.locator('canvas, litha-coffee-loader')).toHaveCount(0);
        await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
        expect(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
        await page.screenshot({ path: testInfo.outputPath('plaque-200-percent.png') });
        await page.keyboard.press('Escape');
        await expect(link).toBeFocused();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        const undersized = await page.locator('a[href], button, select').evaluateAll((controls) => controls
            .filter((el) => el.getClientRects().length > 0)
            .filter((el) => { const { width, height } = el.getBoundingClientRect(); return width < 44 || height < 44; })
            .map((el) => el.textContent));
        expect(undersized).toEqual([]);
    });
}

test('direct public plaques omit sharing controls and use no unsolicited network or storage', async ({ page, context, baseURL }) => {
    const unexpected: string[] = [];
    const requests: string[] = [];
    page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.protocol === 'data:') return;
        requests.push(url.pathname);
        if (url.origin !== baseURL || (url.pathname.startsWith('/api/') && url.pathname !== '/api/visit')) unexpected.push(request.url());
    });
    await page.goto(seed);
    await expect(page).toHaveURL(seed);
    const dialog = page.getByRole('dialog', { name: 'Le banc des graines' });
    await expect(dialog.getByText('Souvenir imaginé', { exact: true })).toBeVisible();
    await expect(dialog.getByRole('list', { name: 'Thèmes' })).toBeVisible();
    await expect(dialog.getByText(/Crédits.*Driven minds/)).toBeVisible();
    await expect(dialog.getByRole('img')).toHaveJSProperty('naturalWidth', 24);
    await expect(dialog.getByRole('button', { name: 'Copier le lien' })).toHaveCount(0);
    await expect(dialog.getByRole('link', { name: /Partager sur/ })).toHaveCount(0);
    await expect(dialog.locator('.plaque__public-link')).toHaveCount(0);
    expect(unexpected).toEqual([]);
    expect(requests.some((url) => /PhaserGame|\/phaser-/i.test(url))).toBe(false);
    expect(await context.cookies()).toEqual([]);
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});

test('HTML-only pages render without Phaser; a scene boot failure still offers the list', async ({ page }) => {
    const phaser: string[] = [];
    page.on('request', (request) => { if (/PhaserGame|\/phaser-/i.test(request.url())) phaser.push(request.url()); });
    for (const path of ['/expositions', '/visites', '/collections', '/a-propos'])
    {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.locator('litha-coffee-loader, canvas')).toHaveCount(0);
    }
    expect(phaser).toEqual([]);
    await page.route('**/assets/PhaserGame-*', (route) => route.abort());
    await page.goto('/');
    await expect(page.getByText(/La scène animée est indisponible/)).toBeVisible();
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0);
    await page.getByRole('status').getByRole('link', { name: 'Vue en liste' }).click();
    await expect(page.getByRole('heading', { name: 'Toutes les expositions' })).toBeVisible();
});

test('a texture-generation failure closes the loader and preserves HTML navigation', async ({ page }) => {
    await page.addInitScript(() => {
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (...args: Parameters<typeof getContext>) {
            if (args[0] === '2d' && this.width === 24 && this.height === 24) throw new Error('Canvas fixture failure');
            return Reflect.apply(getContext, this, args);
        } as typeof getContext;
    });
    await page.goto('/');
    await expect(page.getByText(/La scène animée est indisponible/)).toBeVisible({ timeout: 15000 });
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0);
    await page.locator('.game-access > summary').click();
    await expect(page.locator('[data-place="door-2026-2035"]')).toBeVisible();
});

test('collection cards keep their artwork and return focus after a backdrop dismissal', async ({ page }) => {
    await page.route('**/api/visit', (route) => route.fulfill({
        json: {
            balance: 0,
            restored: ['former-exhibit'],
            cards: [
                { exhibitId: 'former-exhibit', rarity: 'rare', operationId: 'unknown' },
                { exhibitId: 'banc-des-graines', rarity: 'rare', operationId: 'known' }
            ]
        }
    }));
    await page.goto('/collections');
    const card = page.locator('.card');
    await expect(card).toHaveCount(1);
    await expect(card.locator('img')).toHaveJSProperty('naturalWidth', 24);
    await checkPlatforms(page);
    const plaqueLink = card.getByRole('link', { name: 'Le banc des graines' });
    await plaqueLink.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.locator('canvas, litha-coffee-loader')).toHaveCount(0);
    await page.mouse.click(4, 4);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(plaqueLink).toBeFocused();
    await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
});

test('MUSEA gives a clear next action and returns focus at a narrow width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(wing);
    await expect(page.locator('#game-container canvas')).toBeVisible();
    await dismissCoffee(page);
    const guide = page.getByRole('complementary', { name: 'MUSEA, guide holographique' });
    await expect(guide).toHaveCount(0);
    const opener = page.getByRole('button', { name: /Parler à MUSEA/ });
    await page.locator('.game-access > summary').click();
    await opener.click();
    await expect(guide.getByRole('heading')).toBeFocused();
    await expect(guide).toContainText('Tu peux le restaurer après avoir lu sa plaque.');
    await expect(guide.getByRole('link', { name: /Lire/ })).toHaveAttribute('href', /\/objets\//);
    await guide.getByRole('button', { name: 'Fermer ce conseil' }).click();
    await expect(guide).toHaveCount(0);
    await expect(opener).toBeFocused();
    await page.getByLabel('Filtrer par année').selectOption('2031');
    await expect(guide).toContainText('Il n’y a pas de souvenir pour 2031.');
    await guide.getByRole('button', { name: 'Voir toute l’aile' }).click();
    await expect(page.getByLabel('Filtrer par année')).toBeFocused();
    await expect(page.getByLabel('Filtrer par année')).toHaveValue('');
    await opener.click();
    await guide.getByRole('button', { name: 'Masquer le guide' }).click();
    await expect(opener).toBeFocused();
    await page.getByLabel('Filtrer par année').selectOption('2031');
    await expect(guide).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('Roulette explains how to earn a token and keeps odds and curator one step away', async ({ page }, testInfo) => {
    await page.goto('/roulette');
    await expect(page.locator('#game-container canvas')).toBeVisible();
    await dismissCoffee(page);
    const access = page.locator('.game-access > summary');
    await access.click();
    const earnToken = page.getByRole('link', { name: 'Ouvrir un souvenir à restaurer' });
    await expect(earnToken).toBeInViewport();
    await expect(page.getByText('Restaure un souvenir pour gagner le jeton nécessaire.')).toBeVisible();
    await expect(page.getByRole('table')).toBeHidden();
    await page.screenshot({ path: testInfo.outputPath('roulette.png') });
    await page.getByText('Probabilités du tirage', { exact: true }).click();
    await expect(page.getByRole('table')).toBeVisible();
    await page.getByText('Conseil du conservateur', { exact: true }).click();
    await expect(page.getByRole('group', { name: 'Choisis jusqu’à 5 thèmes' })).toBeVisible();
    await earnToken.click();
    await expect(page).toHaveURL(seed);
    await page.getByRole('button', { name: 'Restaurer ce souvenir' }).click();
    await expect(page.getByText('✓ Souvenir restauré. Un jeton Mémoire gagné.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Fermer la plaque' }).click();
    await access.click();
    await expect(page.getByRole('button', { name: 'Lancer la roue (1 jeton)' })).toBeVisible();
});

test('CESI guide detects idle time, remembers visibility and frequency, and can be recalled', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install();
    await page.goto('/expositions');
    const guide = page.getByRole('complementary', { name: 'MUSEA, guide holographique' });
    await page.clock.fastForward(29000);
    await expect(guide).toHaveCount(0);
    await page.clock.fastForward(1000);
    await expect(guide.getByRole('link', { name: 'Ouvrir une plaque' })).toBeVisible();
    await guide.getByRole('button', { name: 'Réduire', exact: true }).click();
    await expect(guide.getByRole('button', { name: 'Voir le conseil de MUSEA' })).toBeVisible();
    await guide.getByRole('button', { name: 'Masquer le guide' }).click();
    await expect(guide).toHaveCount(0);

    const settings = page.getByRole('button', { name: 'Réglages et pause' });
    await settings.focus();
    await page.keyboard.press('Enter');
    const frequency = page.getByLabel('Fréquence des conseils de MUSEA');
    await frequency.selectOption('chatty');
    await page.keyboard.press('Escape');
    await page.reload();
    await page.clock.fastForward(32000);
    await expect(guide).toHaveCount(0);
    await settings.focus();
    await page.keyboard.press('Enter');
    await expect(frequency).toHaveValue('chatty');
    await expect(page.getByRole('switch', { name: /Guide MUSEA/ })).toHaveAttribute('aria-checked', 'false');
    await page.getByRole('button', { name: 'Rappeler MUSEA' }).click();
    await expect(guide.getByRole('link', { name: /Lire.*banc des graines/i })).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('musea:guide') ?? '{}'))).toEqual({
        guideCompact: false, guideEnabled: true, guideFrequency: 'chatty'
    });
});

test('the hub opening sound stops on departure and remembers mute after refresh', async ({ page }) => {
    await page.addInitScript(() => {
        window.Audio = new Proxy(window.Audio, {
            construct (target, args)
            {
                const audio = Reflect.construct(target, args) as HTMLAudioElement;
                const root = document.documentElement;
                root.dataset.hubPlayback = 'ready';
                audio.addEventListener('playing', () => { root.dataset.hubPlayback = 'playing'; });
                audio.addEventListener('pause', () => { root.dataset.hubPlayback = 'paused'; });
                return audio;
            }
        });
    });
    const root = page.locator('html');
    const control = page.getByRole('button', { name: 'Son d’accueil' });
    await page.goto('/expositions');
    await expect(control).toHaveCount(0);
    await expect(root).not.toHaveAttribute('data-hub-playback', /.+/);

    const home = page.getByRole('link', { name: 'MUSEA 2046, retour à l’accueil' });
    await home.click();
    await expect(control).toHaveAttribute('aria-pressed', 'true');
    await expect(root).toHaveAttribute('data-hub-playback', 'playing');
    await page.getByRole('link', { name: 'Expositions', exact: true }).click();
    await expect(root).toHaveAttribute('data-hub-playback', 'paused');
    await expect(control).toHaveCount(0);
    await home.click();
    await expect(root).toHaveAttribute('data-hub-playback', 'paused');
    await control.click();
    await page.reload();
    await expect(control).toHaveAttribute('aria-pressed', 'false');
    await expect(root).not.toHaveAttribute('data-hub-playback', /.+/);
    await control.click();
    await expect(root).toHaveAttribute('data-hub-playback', 'playing');
    await control.click();
    await expect(root).toHaveAttribute('data-hub-playback', 'paused');
});

test('the game fills the window with the directory closed at desktop and mobile widths', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#game-container canvas')).toBeVisible();
    await dismissCoffee(page);
    await expect(page.getByRole('complementary', { name: 'MUSEA, guide holographique' })).toHaveCount(0);
    for (const width of [1280, 390])
    {
        await page.setViewportSize({ width, height: 800 });
        await expect(page.locator('#lieu')).toBeHidden();
        const sizing = await page.evaluate(() => {
            const scene = document.querySelector('.stage')!.getBoundingClientRect();
            const header = document.querySelector('header')!.getBoundingClientRect();
            return { left: scene.left, right: scene.right, top: scene.top, headerBottom: header.bottom, bottom: scene.bottom };
        });
        expect(sizing).toEqual({ left: 0, right: width, top: sizing.headerBottom, headerBottom: sizing.headerBottom, bottom: 800 });
    }

    const access = page.locator('.game-access > summary');
    await access.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-place="door-2026-2035"]')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('#lieu')).toBeHidden();

    if (await page.evaluate(() => document.fullscreenEnabled))
    {
        await page.getByRole('button', { name: 'Plein écran', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Quitter le plein écran' })).toBeVisible();
        await page.getByRole('button', { name: 'Quitter le plein écran' }).click();
        await expect(page.getByRole('button', { name: 'Plein écran', exact: true })).toBeVisible();
    }
});

test('redesigned galleries show real restored progress, display cases, and direct tour links at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/api/visit', (route) => route.fulfill({
        json: {
            balance: 0,
            restored: ['banc-des-graines'],
            cards: [
                { exhibitId: 'banc-des-graines', rarity: 'rare', operationId: 'first-card' },
                { exhibitId: 'banc-des-graines', rarity: 'commune', operationId: 'duplicate-card' }
            ]
        }
    }));
    await page.goto('/expositions');
    await page.getByLabel('Période').selectOption('2026-2035');
    await page.getByLabel('Année', { exact: true }).selectOption('2032');
    await expect(page.locator('.museum-display-case')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'Le banc des graines', exact: true })).toBeVisible();
    await expect(page.locator('.museum-display-case img')).toHaveJSProperty('naturalWidth', 24);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    await page.getByRole('link', { name: 'Visites guidées', exact: true }).click();
    await expect(page.locator('.museum-itinerary li')).toHaveCount(4);
    await expect(page.getByRole('button', { name: 'Commencer la visite' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    await page.getByRole('link', { name: 'Collections', exact: true }).click();
    await expect(page.getByRole('progressbar', { name: 'Souvenirs restaurés' })).toHaveJSProperty('value', 1);
    await expect(page.getByRole('progressbar', { name: 'Cartes différentes' })).toHaveJSProperty('value', 1);
    await expect(page.locator('.museum-roulette-card')).toHaveCount(2);
    await expect(page.locator('.museum-restored')).toContainText('Restauré');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('the Litha café brews the chosen drink only when the visitor enters it', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#game-container canvas')).toBeVisible();
    // Loading the page never shows the coffee machine.
    await page.waitForTimeout(1500);
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0);

    await page.locator('.game-access > summary').click();
    await page.locator('[data-place="coffee"]').click();
    const cafe = page.getByRole('dialog', { name: /LITHA/ });
    await expect(cafe).toBeVisible();
    const menu = cafe.getByRole('group', { name: 'Choisissez votre boisson' });
    for (const drink of ['Ristretto', 'Espresso', 'Café long', 'Café crème', 'Cappuccino', 'Latte macchiato'])
    {
        await expect(menu.getByRole('button', { name: drink })).toBeVisible();
    }
    await expect(menu.getByRole('button', { name: 'Ristretto' })).toBeFocused();
    await expect(cafe.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');

    await menu.getByRole('button', { name: 'Café crème' }).click();
    await expect(menu.getByRole('button', { name: 'Café crème' })).toHaveAttribute('aria-pressed', 'true');
    await expect(cafe.getByText('Votre café crème est prêt !').first()).toBeVisible({ timeout: 10000 });
    await cafe.getByRole('button', { name: 'Déguster et continuer la visite' }).click();
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0);
    // The café's curator follows the drink, as before.
    await expect(page.getByRole('dialog', { name: 'Pause café avec le conservateur' })).toBeVisible();
});

test('MUSEA interactive AI receptionist answers in French, offers grounded actions, and fits 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/api/receptionist', (route) => route.fulfill({
        status: 503,
        json: { error: 'MODEL_UNAVAILABLE' }
    }));
    await page.goto('/');
    await expect(page.locator('#game-container canvas')).toBeVisible();
    await dismissCoffee(page);

    await page.getByRole('button', { name: 'MUSEA · Accueil' }).click();
    const dialog = page.getByRole('dialog', { name: 'Accueil · Discuter avec MUSEA' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('réceptionniste holographique');

    const input = dialog.getByLabel('Pose une question à MUSEA');
    await input.fill('Parle-moi de 2032');
    await dialog.getByRole('button', { name: 'Envoyer' }).click();

    await expect(dialog).toContainText('Le banc des graines');
    await expect(dialog).toContainText('Mode local · IA hors ligne');
    expect(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);

    await dialog.getByRole('button', { name: /Ouvrir « Le banc des graines »/ }).click();
    await expect(page).toHaveURL(new RegExp(seed + '$'));
    await expect(page.getByRole('dialog', { name: 'Le banc des graines' })).toBeVisible();
});
