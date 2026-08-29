import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
});

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const consoleMessages = [];
const pageErrors = [];
const failedRequests = [];
const glbResponses = [];
const nonOkResponses = [];

page.on('console', (message) => {
  consoleMessages.push(`[${message.type()}] ${message.text()}`);
});
page.on('pageerror', (error) => {
  pageErrors.push(error.message);
});
page.on('requestfailed', (request) => {
  failedRequests.push(`${request.method()} ${request.url()} :: ${request.failure()?.errorText ?? 'unknown'}`);
});
page.on('response', (response) => {
  if (response.url().endsWith('.glb')) {
    glbResponses.push(`${response.status()} ${response.url()} content-type=${response.headers()['content-type'] ?? 'unknown'}`);
  }
  if (!response.ok()) nonOkResponses.push(`${response.status()} ${response.url()}`);
});

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

const state = await page.evaluate(() => ({
  url: location.href,
  modelReady: document.documentElement.dataset.modelReady ?? null,
  loadingText: document.querySelector('#loading-status')?.textContent?.trim() ?? null,
  canvasCount: document.querySelectorAll('canvas').length,
  canvasSize: (() => {
    const canvas = document.querySelector('canvas');
    if (!(canvas instanceof HTMLCanvasElement)) return null;
    const rect = canvas.getBoundingClientRect();
    return { cssWidth: rect.width, cssHeight: rect.height, width: canvas.width, height: canvas.height };
  })(),
}));

await page.screenshot({ path: 'preview-diagnostic.png', fullPage: true });

const filePage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await filePage.goto(pathToFileURL(resolve('index.html')).href, { waitUntil: 'domcontentloaded' });
await filePage.waitForTimeout(500);
const fileProtocolState = {
  url: filePage.url(),
  loadingText: await filePage.locator('#loading-status').textContent(),
};
await filePage.close();

console.log(JSON.stringify({
  state,
  glbResponses,
  nonOkResponses,
  failedRequests,
  pageErrors,
  consoleMessages,
  fileProtocolState,
  screenshot: 'preview-diagnostic.png',
}, null, 2));

await browser.close();
