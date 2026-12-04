import { expect, test } from '@playwright/test';
import catalogue from '../content/exhibits.json';
import { CASE_SLOTS } from '../apps/web/src/game/galleryLayout';
import { corner } from '../apps/web/src/game/iso';

test('an eight-case wing keeps every exhibit reachable and supports a local plaque image', async ({ page, baseURL }) => {
    const dev = new URL(baseURL!);
    dev.port = String(Number(dev.port) + 1);
    const seed = catalogue.find((item) => item.id === 'banc-des-graines')!;
    const extras = Array.from({ length: 5 }, (_, index) => ({
        ...seed, id: 'vitrine-test-' + index, title: 'Vitrine test ' + index, year: 2035, image: '/fixture-plaque.svg'
    }));
    await page.route(/\/content\/exhibits\.json(?:\?.*)?$/, (route) => route.fulfill({
        contentType: 'application/javascript',
        body: 'export default ' + JSON.stringify([...catalogue, ...extras])
    }));
    await page.route('**/fixture-plaque.svg', (route) => route.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="gold"/></svg>'
    }));
    await page.goto(dev.origin + '/ailes/2026-2035');
    const canvas = page.locator('#game-container canvas');
    await expect(canvas).toBeVisible();
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0);
    // No coffee popup at load: wait for the stage itself to be ready.
    await expect(page.locator('#game-container')).toHaveAttribute('tabindex', '0', { timeout: 15000 });
    await expect(page.getByRole('application')).toHaveAttribute('aria-label', /8 vitrines/);
    await expect(page.locator('[data-place^="case-"]')).toHaveCount(8);
    const access = page.locator('.game-access > summary');
    await access.click();
    await expect(page.getByText('Salle 1 sur 3')).toBeVisible();

    const game = page.locator('#game-container');
    const openCase = async (slotIndex: number, title: string): Promise<void> => {
        const slot = CASE_SLOTS[slotIndex];
        const point = corner(slot.gx + slot.w, slot.gy + slot.d);
        await canvas.scrollIntoViewIfNeeded();
        const rect = (await canvas.boundingBox())!;
        await page.mouse.click(rect.x + rect.width * point.x / 640, rect.y + rect.height * (point.y - 35) / 360);
        await expect(page.getByRole('dialog', { name: title })).toBeVisible();
    };

    await page.getByRole('button', { name: 'Salle suivante' }).click();
    await expect(page.getByText('Salle 2 sur 3')).toBeVisible();
    await expect.poll(() => game.evaluate((node) => {
        const scene = (window as typeof window & { __museaGame: { scene: { getScene: (key: string) => { gallery: number } } } }).__museaGame;
        return node.isConnected ? scene?.scene.getScene('Wing').gallery : undefined;
    })).toBe(1);
    await access.click();
    await openCase(0, 'Vitrine test 0');
    await expect(page.getByRole('dialog').getByRole('img')).toHaveJSProperty('naturalWidth', 32);
    await page.keyboard.press('Escape');

    await canvas.scrollIntoViewIfNeeded();
    const rect = (await canvas.boundingBox())!;
    await page.mouse.click(rect.x + rect.width * 602 / 640, rect.y + rect.height * 55 / 360);
    await expect.poll(() => game.evaluate(() =>
        (window as typeof window & { __museaGame: { scene: { getScene: (key: string) => { gallery: number } } } }).__museaGame
            ?.scene.getScene('Wing').gallery)).toBe(2);
    await openCase(1, 'Vitrine test 4');
    await page.keyboard.press('Escape');
    await access.click();
    await expect(page.getByText('Salle 3 sur 3')).toBeVisible();

    await page.goto(dev.origin + '/objets/vitrine-test-4');
    await expect(page.getByRole('dialog').getByRole('img')).toHaveJSProperty('naturalWidth', 32);
    await expect(canvas).toHaveCount(0);
});

test('the lobby supports pointer and keyboard movement with pixel feedback', async ({ page, baseURL }, testInfo) => {
    const dev = new URL(baseURL!);
    dev.port = String(Number(dev.port) + 1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(dev.origin);
    const canvas = page.locator('#game-container canvas');
    await expect(canvas).toBeVisible();
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0);
    // No coffee popup at load: wait for the stage itself to be ready.
    await expect(page.locator('#game-container')).toHaveAttribute('tabindex', '0', { timeout: 15000 });
    const guideY = await page.evaluate(() => {
        const game = (window as typeof window & { __museaGame?: {
            scene: { getScene: (key: string) => { musea?: { y: number } } }
        } }).__museaGame;
        return game?.scene.getScene('Lobby').musea?.y;
    });
    expect(guideY).toBe(196);
    await page.getByRole('application').focus();
    const scroll = await page.evaluate(() => window.scrollY);
    await page.keyboard.press('Space');
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const rect = (await canvas.boundingBox())!;
    const point = (x: number, y: number) => ({ x: rect.x + rect.width * x / 640, y: rect.y + rect.height * y / 360 });
    const door = point(196, 125);
    await page.mouse.move(door.x, door.y);
    await expect(canvas).toHaveCSS('cursor', 'pointer');
    await page.screenshot({ path: testInfo.outputPath('pixel-lobby.png') });
    const floor = point(360, 336);
    await page.mouse.click(floor.x, floor.y);
    const position = async (): Promise<number> => page.evaluate(() => {
        const game = (window as typeof window & { __museaGame?: {
            scene: { getScene: (key: string) => { player?: { x: number } } }
        } }).__museaGame;
        return game?.scene.getScene('Lobby').player?.x ?? 0;
    });
    await expect.poll(async () => Math.abs(await position() - 360)).toBeLessThan(5);
    await expect(page.getByRole('application')).toBeFocused();
    await page.keyboard.down('ArrowLeft');
    try { await expect.poll(position).toBeLessThan(345); }
    finally { await page.keyboard.up('ArrowLeft'); }
});
