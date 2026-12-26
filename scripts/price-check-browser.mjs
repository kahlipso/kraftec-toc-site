// Run after npm run build, with Playwright and Chrome available locally.
// Uses only a loopback server, no account or booking actions.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import next from 'next';
import { chromium } from 'playwright';

const app = next({ dev: false, hostname: '127.0.0.1' });
await app.prepare();
const server = createServer(app.getRequestHandler());
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port + '/check-quote';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(12000);
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const button = name => page.getByRole('button', { name, exact: true });
  const check = async () => {
    await page.getByRole('button', { name: /Check my quote/ }).click();
    await page.locator('article[id^="quote-line-"],p[role=alert]').first().waitFor();
    assert.equal(await page.locator('p[role=alert]').count(), 0);
    await fits();
  };
  await page.goto(base);
  await page.getByRole('combobox', { name: 'Trade', exact: true }).selectOption('3/');
  await page.getByLabel('HVAC category (optional)').waitFor();
  await page.getByLabel('State code (optional)').fill('CA');
  assert.equal(await page.locator('input[type=file]').count(), 0);
  await button('+ Add another item').click();
  await button('Remove item 2').click();
  const first = page.getByLabel('Service description item 1');
  await first.fill('outdoor dual cap');
  await page.getByRole('option', { name: /Replace outdoor dual capacitor/i }).waitFor();
  await first.press('ArrowDown');
  await first.press('Enter');
  assert.match(await first.inputValue(), /outdoor dual capacitor/i);
  await first.fill('AC che');
  await page.getByRole('option', { name: /performance operation inspection/i }).tap();
  assert.match(await first.inputValue(), /performance operation inspection/i);
  await first.fill('Replace faulty capacitor');
  await page.getByLabel('Quantity item 1').tap();
  assert.equal(await page.getByRole('listbox', { name: 'Suggested services' }).count(), 0);
  await page.getByText(/Closest match.*outdoor dual capacitor/i).waitFor();
  await page.getByLabel('Line total ($) item 1').fill('350');
  await button('+ Add another item').click();
  await page.getByLabel('Service description item 2').fill('AC checkup');
  await page.getByLabel('Quantity item 2').fill('2');
  await page.getByLabel('Line total ($) item 2').fill('0.01');
  await fits();
  await check();
  assert.equal(await page.getByText(/pending your selection|confirm the service/i).count(), 0);
  await page.getByText('2 of 2 items compared').waitFor();
  await page.locator('#quote-line-0').getByText('Above historical range').waitFor();
  await page.locator('#quote-line-1').getByText('Below historical range').waitFor();
  assert.match(await page.getByRole('link', { name: 'Find a Kraftec professional' }).getAttribute('href'), /category=hvac/);
  await fits();
  await page.locator('#quote-line-0 summary').click();
  await page.getByRole('button', { name: /Replace Indoor Capacitor/i }).click();
  await page.getByText(/Kraftec match.*Replace Indoor Capacitor/).waitFor();
  await button('Edit quote').click();
  assert.equal(await page.getByLabel('Line total ($) item 1').inputValue(), '350');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '?unitId=3&categoryId=15&serviceId=33768');
  await page.getByLabel('Line total ($) item 1').fill('999999999.99');
  await check();
  await page.getByText('Above historical range').waitFor();
  await page.setViewportSize({ width: 1280, height: 900 });
  await fits();
  await button('Edit quote').click();
  await page.getByRole('combobox', { name: 'Trade', exact: true }).selectOption('6/62');
  await first.fill('outdoor dual cap');
  assert.equal(await page.getByRole('option', { name: /outdoor dual capacitor/i }).count(), 0);
  await first.fill('Replace electrical panel');
  await check();
  await page.getByText("We couldn't find enough comparable records for this service.").waitFor();
  console.log('Price Check browser flow passed at 320, 390 and 1280 px.');
} catch (error) {
  console.log((await browser.contexts()[0].pages()[0].locator('body').innerText()).slice(0, 1900));
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  await app.close();
  process.exit(process.exitCode ?? 0);
}
