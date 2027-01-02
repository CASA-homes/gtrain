// After every deploy: open a fresh demo league (anonymous, nothing to sign in to, cleared after 24h) and click through
// the main pages like a coach would. Fails on a crash, a server error, an API error, or an error message on screen.
import { test, expect, type Page } from '@playwright/test';

const BAD_TEXT = /\bNot found\b|Couldn[’']t load|Application error|client-side exception|Something went wrong|Internal Server Error|This page could not be found/i;

function watch(page: Page, origin: string) {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`JS crash on ${page.url()}: ${e.message}`));
  page.on('response', (r) => {
    const u = r.url();
    if (!u.startsWith(origin)) return;
    if (r.status() >= 500) problems.push(`${r.status()} from ${u}`);
    else if (u.includes('/api/') && r.status() >= 400 && r.status() !== 401) problems.push(`${r.status()} from ${u}`);
  });
  return problems;
}

async function settle(page: Page) {
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(1500);
  // The start-of-game tutorial opens over the first page.
  const tut = page.getByRole('button', { name: 'Skip tutorial' });
  if (await tut.isVisible().catch(() => false)) await tut.click();
  // The demo guide's page tour: skip it so it never covers what we click.
  const skip = page.getByRole('button', { name: 'Skip this tour' });
  if (await skip.isVisible().catch(() => false)) await skip.click();
}

async function noErrorText(page: Page, where: string) {
  const text = await page.locator('body').innerText();
  const hit = text.match(BAD_TEXT);
  expect(hit, `"${hit?.[0]}" shown on ${where}`).toBeNull();
}

test('demo league: every main page loads and the obvious clicks work', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const problems = watch(page, origin);

  await test.step('build a demo league', async () => {
    await page.goto('/auth/demo');
    try {
      await page.waitForURL(/\/clubhouse\/\d+/, { timeout: 60_000 });
    } catch {
      throw new Error(`Demo league didn't open. Page said: ${(await page.locator('body').innerText()).slice(0, 300)}`);
    }
  });
  const team = page.url().match(/\/clubhouse\/(\d+)/)![1];

  const pages = [
    `/clubhouse/${team}`, `/clubhouse/${team}?view=contracts`, `/clubhouse/${team}?view=finances`, `/clubhouse/${team}?view=picks`,
    '/market', '/market?tab=clauses', '/market?tab=free-agents', '/market/desk', '/market/desk?view=planner', '/league/rules', '/players', '/rankings', '/league', '/league/settings', '/draft/centre',
    '/live', '/live/matchups', '/live/cup', '/contracts',
  ];
  for (const p of pages) {
    await test.step(`open ${p}`, async () => {
      const res = await page.goto(p);
      expect(res?.status(), `status for ${p}`).toBeLessThan(400);
      await settle(page);
      await noErrorText(page, p);
    });
  }

  await test.step('player list → a player profile', async () => {
    await page.goto('/players');
    await settle(page);
    // The first link to an actual player (the page also links to sub-pages like /players/rather).
    const href = await page.locator('a[href^="/players/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? '').find((h) => /^\/players\/\d+$/.test(h)) ?? null);
    expect(href, 'a player link on /players').not.toBeNull();
    await page.locator(`a[href="${href}"]`).first().click();
    await page.waitForURL(/\/players\/\d+/);
    await settle(page);
    await expect(page.locator('h1').first()).toBeVisible();
    await noErrorText(page, page.url());
  });

  await test.step('Live Matchups → tap a player → his profile card', async () => {
    await page.goto('/live/matchups');
    await settle(page);
    await page.locator('.cl-nm').first().click();
    await expect(page.getByRole('dialog').getByText('Open full profile')).toBeVisible();
    await noErrorText(page, 'the Live Matchups player card');
  });

  await test.step('Squad Selector → Auto-pick → tap a player on the field → profile card', async () => {
    await page.goto('/live');
    await settle(page);
    await page.getByRole('button', { name: 'Auto-pick' }).click();
    await page.locator('.bx-nm').first().click();
    await expect(page.getByRole('dialog').getByText('Open full profile')).toBeVisible();
  });

  await test.step('Trade desk → open the waiting offer', async () => {
    await page.goto('/market/desk');
    await settle(page);
    await page.locator('a[href^="/market/desk/"]').first().click();
    await page.waitForURL(/\/market\/desk\/[0-9a-f-]{36}/);
    await settle(page);
    await expect(page.getByText(/Trade with/).first()).toBeVisible();
    await noErrorText(page, 'the trade desk offer');
  });

  expect(problems, problems.join('\n')).toEqual([]);
});
