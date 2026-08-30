import { chromium } from '@playwright/test';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
});

async function createPage(initScript) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  if (initScript) await context.addInitScript(initScript);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('requestfailed', (request) => errors.push(`${request.url()} :: ${request.failure()?.errorText ?? 'unknown'}`));
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  return { context, page, errors };
}

const supported = await createPage(() => {
  class ControlledSpeechRecognition {
    lang = '';
    continuous = false;
    interimResults = false;
    maxAlternatives = 1;
    onstart = null;
    onend = null;
    onresult = null;
    onerror = null;

    start() {
      this.onstart?.();
      setTimeout(() => {
        this.onresult?.({
          results: [{ 0: { transcript: '打开副驾驶车窗' }, length: 1, isFinal: true }],
        });
      }, 30);
      setTimeout(() => this.onend?.(), 60);
    }

    abort() {}
  }
  Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: ControlledSpeechRecognition });
  Object.defineProperty(window, 'webkitSpeechRecognition', { configurable: true, value: ControlledSpeechRecognition });
});

const { page, errors } = supported;
await page.waitForFunction(() => document.documentElement.dataset.modelReady === 'true');

const leftState = () => page.evaluate(() => window.__NOVA_PREVIEW__?.getDriverWindowState() ?? null);
const rightState = () => page.evaluate(() => window.__NOVA_PREVIEW__?.getFrontRightWindowState() ?? null);
const leftPoint = () => page.evaluate(() => window.__NOVA_PREVIEW__?.getDriverWindowScreenPoint() ?? null);
const rightPoint = () => page.evaluate(() => window.__NOVA_PREVIEW__?.getFrontRightWindowScreenPoint() ?? null);
const speechStateText = () => page.locator('#voice-state').textContent();
const transcriptText = () => page.locator('#voice-transcript').textContent();
const resultText = () => page.locator('#voice-result').textContent();

async function submitText(text) {
  const details = page.locator('.text-command-details');
  if (!(await details.evaluate((element) => element.open))) {
    await details.locator('summary').click();
  }
  await page.locator('#text-command').fill(text);
  await page.locator('#text-command-form button[type="submit"]').click();
}

const initialLeftPoint = await leftPoint();
const initialRightPoint = await rightPoint();
if (!initialLeftPoint || !initialRightPoint) throw new Error('Window screen points unavailable');

await page.locator('#voice-trigger').click();
await page.waitForTimeout(120);
const voiceOpening = {
  state: await rightState(),
  speechState: await speechStateText(),
  transcript: await transcriptText(),
  result: await resultText(),
};
await page.waitForTimeout(820);
const voiceOpened = { state: await rightState(), point: await rightPoint() };

await submitText('关闭副驾驶车窗');
await page.waitForTimeout(900);
const textClosedRight = { state: await rightState(), result: await resultText() };

await submitText('打开主驾驶车窗');
await page.waitForTimeout(900);
const textOpenedLeft = { state: await leftState(), point: await leftPoint(), result: await resultText() };

await submitText('关闭主驾驶车窗');
await page.waitForTimeout(900);
const textClosedLeft = { state: await leftState(), result: await resultText() };

await submitText('打开全部车窗');
await page.waitForTimeout(900);
const allOpened = { left: await leftState(), right: await rightState(), result: await resultText() };

await submitText('关闭全部车窗');
await page.waitForTimeout(900);
const allClosed = { left: await leftState(), right: await rightState(), result: await resultText() };

await submitText('把车窗弄一下');
const unknownResult = { state: await speechStateText(), result: await resultText() };
await submitText('打开主驾驶和副驾驶车窗');
const ambiguousResult = { state: await speechStateText(), result: await resultText() };
await page.screenshot({ path: 'voice-control-verification.png', fullPage: true });

const movedDown = (before, after) => Boolean(before && after && after.y - before.y > 15);
const supportedAssertions = {
  controlledRecognitionUsesParser: voiceOpening.transcript === '打开副驾驶车窗' && voiceOpening.result === '已执行：打开副驾驶车窗',
  controlledRecognitionUpdatesState: voiceOpening.state?.phase === 'opening' && voiceOpened.state?.phase === 'open',
  controlledRecognitionMovesGlass: movedDown(initialRightPoint, voiceOpened.point),
  textClosesRight: textClosedRight.state?.phase === 'closed' && textClosedRight.result === '已执行：关闭副驾驶车窗',
  textOpensRealLeftGlass: textOpenedLeft.state?.phase === 'open' && movedDown(initialLeftPoint, textOpenedLeft.point),
  textClosesLeft: textClosedLeft.state?.phase === 'closed',
  textAllOpen: allOpened.left?.phase === 'open' && allOpened.right?.phase === 'open',
  textAllClose: allClosed.left?.phase === 'closed' && allClosed.right?.phase === 'closed',
  unknownRejected: unknownResult.state === '无法理解命令' && unknownResult.result === '无法理解命令',
  ambiguousRejected: ambiguousResult.state === '无法理解命令' && ambiguousResult.result === '无法理解命令',
  noSupportedPageErrors: errors.length === 0,
};
await supported.context.close();

const unsupported = await createPage(() => {
  Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: undefined });
  Object.defineProperty(window, 'webkitSpeechRecognition', { configurable: true, value: undefined });
});
const unsupportedState = await unsupported.page.locator('#voice-state').textContent();
const unsupportedDisabled = await unsupported.page.locator('#voice-trigger').isDisabled();
const unsupportedAssertions = {
  unsupportedMessage: unsupportedState === '当前浏览器不支持 SpeechRecognition',
  unsupportedButtonDisabled: unsupportedDisabled,
  noUnsupportedPageErrors: unsupported.errors.length === 0,
};
await unsupported.context.close();

const denied = await createPage(() => {
  class DeniedSpeechRecognition {
    onstart = null;
    onend = null;
    onresult = null;
    onerror = null;
    start() {
      this.onstart?.();
      setTimeout(() => this.onerror?.({ error: 'not-allowed' }), 20);
      setTimeout(() => this.onend?.(), 40);
    }
    abort() {}
  }
  Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: DeniedSpeechRecognition });
  Object.defineProperty(window, 'webkitSpeechRecognition', { configurable: true, value: DeniedSpeechRecognition });
});
await denied.page.locator('#voice-trigger').click();
await denied.page.waitForTimeout(100);
const deniedState = await denied.page.locator('#voice-state').textContent();
const deniedResult = await denied.page.locator('#voice-result').textContent();
const deniedAssertions = {
  permissionDeniedMessage: deniedState?.startsWith('麦克风权限被拒绝') && deniedResult?.startsWith('麦克风权限被拒绝'),
  controlsRemainAvailable: await denied.page.locator('button[data-target="frontLeft"][data-action="open"]').isEnabled(),
  noDeniedPageErrors: denied.errors.length === 0,
};
await denied.context.close();

const assertions = { ...supportedAssertions, ...unsupportedAssertions, ...deniedAssertions };
console.log(JSON.stringify({
  voiceOpening,
  voiceOpened,
  textClosedRight,
  textOpenedLeft,
  textClosedLeft,
  allOpened,
  allClosed,
  unknownResult,
  ambiguousResult,
  unsupported: { state: unsupportedState, disabled: unsupportedDisabled },
  denied: { state: deniedState, result: deniedResult },
  assertions,
  errors: { supported: errors, unsupported: unsupported.errors, denied: denied.errors },
  screenshot: 'voice-control-verification.png',
  boundary: 'SpeechRecognition events are controlled test doubles; real microphone accuracy is not asserted.',
}, null, 2));

await browser.close();
if (Object.values(assertions).some((value) => !value)) process.exitCode = 1;
