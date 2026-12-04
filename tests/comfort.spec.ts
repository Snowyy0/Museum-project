import { expect, test, type Page } from '@playwright/test';

async function dismissCoffee (page: Page): Promise<void>
{
    const enter = page.getByRole('button', { name: 'Entrer dans le musée' });
    if (await enter.isVisible()) await enter.click();
    await expect(page.locator('litha-coffee-loader')).toHaveCount(0);
}

async function openComfortTable (page: Page): Promise<void>
{
    await page.goto('/roulette');
    await expect(page.locator('#game-container canvas')).toBeVisible();
    await dismissCoffee(page);
    await page.locator('.game-access > summary').click();
    await page.getByRole('tab', { name: 'Roue du Confort' }).click();
    await expect(page.getByRole('tabpanel', { name: 'Roue du Confort' })).toBeVisible();
}

test('the Roue du Confort applies a profile to the whole museum and gives it back', async ({ page }) => {
    const lines = ['Trois inconnus dessinent ensemble une main articulée', 'Une étudiante de Dakar publie le croquis', 'La première main sort d’une imprimante de bibliothèque'];
    await page.route('**/api/adapt', (route) => route.fulfill({ json: { exhibitId: 'atelier-sans-frontieres', mode: 'puces', lines, source: 'model' } }));
    await openComfortTable(page);
    await expect(page.getByText('Aucun signal pour l’instant : chaque profil a la même chance.')).toBeVisible();

    // Picked directly: no spin needed to get a profile.
    await page.getByRole('radio', { name: /Lecture dys/ }).check();
    await expect(page.locator('html')).toHaveAttribute('data-comfort', 'dys');
    await page.getByLabel('Plaque', { exact: true }).selectOption('atelier-sans-frontieres');
    const preview = page.locator('.comfort-preview');
    await expect(preview.getByText('Version IA, vérifiée sur la plaque')).toBeVisible();
    await expect(preview.locator('.comfort-text__lines li')).toHaveCount(3);
    await preview.getByText('Texte original de la plaque').click();
    await expect(preview.locator('.plaque__summary')).toBeVisible();
    await page.getByRole('radio', { name: 'OpenDyslexic' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-comfort-font', 'opendyslexic');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-comfort', 'dys');
    await expect(page.locator('html')).toHaveAttribute('data-comfort-font', 'opendyslexic');

    // Back to normal from the badge shown on every page.
    await page.getByRole('button', { name: 'Affichage normal', exact: true }).click();
    await expect(page.locator('html')).not.toHaveAttribute('data-comfort', /.+/);
});

test('an invented rewrite is refused and the local version is labelled', async ({ page }) => {
    await page.route('**/api/adapt', (route) => route.fulfill({ json: { exhibitId: 'atelier-sans-frontieres', mode: 'falc', lines: ['Inventée en 1999.', 'Vendue dans 40 pays.'], source: 'model' } }));
    await openComfortTable(page);
    await page.getByRole('radio', { name: /Facile à lire/ }).check();
    await page.getByLabel('Plaque', { exact: true }).selectOption('atelier-sans-frontieres');
    await expect(page.locator('.comfort-preview').getByText('Version locale · IA hors ligne')).toBeVisible();
    await expect(page.locator('.comfort-preview')).not.toContainText('1999');
});

test('key A spins the wheel from the page, the profile reaches the plaques and the settings come back', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openComfortTable(page);
    await page.locator('.game-access > summary').click();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('a');
    await expect(page.locator('html')).toHaveAttribute('data-comfort', /^(contraste|dys|falc|audio|zen|grand)$/);
    const profile = await page.locator('html').getAttribute('data-comfort');
    await expect(page.getByText(/^Confort :/)).toBeVisible();

    // The profile follows the visitor to a plaque (in-app navigation keeps the visit).
    await page.getByRole('link', { name: 'Expositions', exact: true }).click();
    await page.getByRole('link', { name: 'Le banc des graines', exact: true }).first().click();
    const plaque = page.getByRole('dialog', { name: 'Le banc des graines' });
    await expect(plaque).toBeVisible();
    if (profile === 'dys' || profile === 'falc' || profile === 'audio' || profile === 'zen')
        await expect(plaque.getByText('Version locale · IA hors ligne')).toBeVisible();
    else await expect(plaque.locator('.plaque__summary')).toBeVisible();
    await plaque.getByRole('button', { name: 'Fermer la plaque' }).click();
    await page.getByRole('button', { name: 'Affichage normal', exact: true }).first().click();
    await expect(page.locator('html')).not.toHaveAttribute('data-comfort', /.+/);
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'normal');
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--text-scale'))).toBe('1');
});
