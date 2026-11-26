import { chromium } from 'playwright-core';
import { start } from '../helpers.js';

export async function setup() {
  const srv = await start();
  const browser = await chromium.launch({
    executablePath: process.env.CHROME ?? '/usr/bin/google-chrome',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  });
  const errors = [];
  const open = async (token, name) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`${srv.url}/?k=${token}`);
    if (name) {
      await page.fill('#nome', name);
      await page.click('#entrar');
      await page.waitForSelector('#app:not([hidden])');
    }
    return page;
  };
  return { srv, browser, open, errors, async close() { await browser.close(); await srv.close(); } };
}
