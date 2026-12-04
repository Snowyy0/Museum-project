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
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0, { timeout: 15000 });
    await expect(page.getByRole('application')).toHaveAttribute('aria-label', /8 vitrines/);
    await expect(page.locator('[data-place^="case-"]')).toHaveCount(8);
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
    await openCase(0, 'Vitrine test 0');
    await expect(page.getByRole('dialog').getByRole('img')).toHaveJSProperty('naturalWidth', 32);
    await page.keyboard.press('Escape');

    await canvas.scrollIntoViewIfNeeded();
    const rect = (await canvas.boundingBox())!;
    await page.mouse.click(rect.x + rect.width * 602 / 640, rect.y + rect.height * 55 / 360);
    await expect(page.getByText('Salle 3 sur 3')).toBeVisible();
    await expect.poll(() => game.evaluate(() =>
        (window as typeof window & { __museaGame: { scene: { getScene: (key: string) => { gallery: number } } } }).__museaGame
            ?.scene.getScene('Wing').gallery)).toBe(2);
    await openCase(1, 'Vitrine test 4');
    await page.keyboard.press('Escape');
    await expect(page.getByText('Salle 3 sur 3')).toBeVisible();

    await page.goto(dev.origin + '/objets/vitrine-test-4');
    await expect(page.getByRole('dialog').getByRole('img')).toHaveJSProperty('naturalWidth', 32);
    await expect(canvas).toHaveCount(0);
});
