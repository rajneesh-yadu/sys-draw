import { expect, test, type Page } from '@playwright/test';

/**
 * M01 smoke: the host mounts SysDraw at /sysdraw and a board saved before the monorepo still opens.
 * J01: JavaLab is mounted at /javalab and saves code boards next to SysDraw's without touching them.
 */
test.use({ viewport: { width: 1600, height: 900 } });

const tabs = (page: Page) => page.getByTestId('board-tabs').getByRole('tab');
const nodes = (page: Page) => page.locator('.react-flow__node-component');

async function drop(page: Page, defId: string, x: number, y: number) {
  await page
    .locator(`[data-def-id="${defId}"]`)
    .dragTo(page.getByTestId('board-canvas'), { targetPosition: { x, y } });
}

/** Rewrite what is stored into the pre-M01 format: schema v1, boards without `kind`. */
function downgradeToV1(page: Page) {
  return page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('sysdraw');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(['meta', 'boards'], 'readwrite');
          const meta = tx.objectStore('meta');
          const ws = meta.get('workspace');
          ws.onsuccess = () =>
            meta.put({ ...ws.result, value: { ...ws.result.value, schemaVersion: 1 } });
          const cursor = tx.objectStore('boards').openCursor();
          cursor.onsuccess = () => {
            const c = cursor.result;
            if (!c) return;
            const { kind: _kind, ...board } = c.value.board;
            void c.update({ ...c.value, board });
            c.continue();
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
}

function stored(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ schemaVersion: unknown; kinds: unknown[] }>((resolve, reject) => {
        const req = indexedDB.open('sysdraw');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(['meta', 'boards'], 'readonly');
          const ws = tx.objectStore('meta').get('workspace');
          const all = tx.objectStore('boards').getAll();
          tx.oncomplete = () => {
            db.close();
            resolve({
              schemaVersion: ws.result.value.schemaVersion,
              kinds: all.result.map((r: { board: { kind?: unknown } }) => r.board.kind),
            });
          };
        };
      }),
  );
}

test('/ redirects to /sysdraw and /javalab shows the JavaLab shell', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/sysdraw$/);
  await expect(tabs(page)).toHaveText(['Board 1']);
  await page.goto('/javalab');
  await expect(page.getByTestId('javalab-shell')).toBeVisible();
  await expect(page).toHaveURL(/\/javalab\/board\/board_/);
});

test('JavaLab code boards are saved and SysDraw boards are untouched', async ({ page }) => {
  await page.goto('/sysdraw');
  await expect(tabs(page)).toHaveText(['Board 1']);
  await page.goto('/javalab');
  const codeTabs = page.getByTestId('board-tabs').getByRole('tab');
  await expect(codeTabs).toHaveText(['Board 1']);
  await page.getByRole('button', { name: 'New sandbox board' }).click();
  await page.getByLabel('Source of Main.java').fill('class Lot {}');
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'saved');
  await page.reload();
  await expect(codeTabs).toHaveText(['Board 1', 'Board 2']);
  await expect(page.getByLabel('Source of Main.java')).toHaveValue('class Lot {}');
  await page.goto('/sysdraw');
  await expect(tabs(page)).toHaveText(['Board 1']);
});

test('a board saved before the monorepo opens unchanged at /sysdraw', async ({ page }) => {
  await page.goto('/sysdraw');
  await expect(tabs(page)).toHaveText(['Board 1']);
  await drop(page, 'client.app', 200, 300);
  await drop(page, 'network.load-balancer', 500, 300);
  await expect(nodes(page)).toHaveCount(2);
  await tabs(page).first().dblclick();
  await page.getByRole('textbox', { name: 'Board name' }).fill('Legacy board');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-state', 'saved');
  const before = await nodes(page).evaluateAll((els) =>
    els.map((e) => [e.getAttribute('data-id'), e.getAttribute('style')]),
  );

  await downgradeToV1(page);
  expect(await stored(page)).toEqual({ schemaVersion: 1, kinds: [undefined] });

  await page.reload();
  await expect(tabs(page)).toHaveText(['Legacy board']);
  await expect(nodes(page)).toHaveCount(2);
  await expect(page.getByText('load-balancer-1')).toBeVisible();
  const after = await nodes(page).evaluateAll((els) =>
    els.map((e) => [e.getAttribute('data-id'), e.getAttribute('style')]),
  );
  expect(after).toEqual(before);
  // Upgraded on load: schema v2, the board is a 'system' board.
  expect(await stored(page)).toEqual({ schemaVersion: 2, kinds: ['system'] });
});
