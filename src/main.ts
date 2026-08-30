import './styles.css';
import type { CommandResult, WindowAction, WindowCommand, WindowId, WindowPhase, WindowState } from './domain/windows';
import { WindowStore } from './domain/windows';
import { VehicleScene, type VisualTheme } from './scene/VehicleScene';
import { parseVoiceCommand } from './voice/commandParser';
import { createSpeechController } from './voice/speechRecognition';

declare global {
  interface Window {
    __NOVA_PREVIEW__?: {
      getDriverWindowScreenPoint(): { x: number; y: number } | null;
      getDriverWindowState(): ReturnType<WindowStore['getSnapshot']>['frontLeft'];
      getFrontRightWindowScreenPoint(): { x: number; y: number } | null;
      getFrontRightWindowState(): ReturnType<WindowStore['getSnapshot']>['frontRight'];
    };
  }
}

const viewport = document.querySelector<HTMLElement>('#vehicle-viewport');
const loadingStatus = document.querySelector<HTMLElement>('#loading-status');
const controlPanel = document.querySelector<HTMLElement>('.control-panel');
const resetCameraButton = document.querySelector<HTMLButtonElement>('#reset-camera');
const themeToggleButton = document.querySelector<HTMLButtonElement>('#theme-toggle');
const themeToggleLabel = document.querySelector<HTMLElement>('#theme-toggle-label');
const frontLeftStatus = document.querySelector<HTMLOutputElement>('#front-left-status');
const frontRightStatus = document.querySelector<HTMLOutputElement>('#front-right-status');
const voiceTrigger = document.querySelector<HTMLButtonElement>('#voice-trigger');
const voiceState = document.querySelector<HTMLElement>('#voice-state');
const voiceTranscript = document.querySelector<HTMLOutputElement>('#voice-transcript');
const voiceResult = document.querySelector<HTMLOutputElement>('#voice-result');
const textCommandForm = document.querySelector<HTMLFormElement>('#text-command-form');
const textCommandInput = document.querySelector<HTMLInputElement>('#text-command');

if (
  !viewport || !loadingStatus || !controlPanel || !resetCameraButton || !themeToggleButton || !themeToggleLabel
  || !frontLeftStatus || !frontRightStatus
  || !voiceTrigger || !voiceState || !voiceTranscript || !voiceResult || !textCommandForm || !textCommandInput
) {
  throw new Error('预览页面缺少必要的挂载节点。');
}

const panel = controlPanel;
const themeButton = themeToggleButton;
const themeLabel = themeToggleLabel;
const microphoneButton = voiceTrigger;
const speechState = voiceState;
const transcriptOutput = voiceTranscript;
const commandResultOutput = voiceResult;
const commandForm = textCommandForm;
const commandInput = textCommandInput;
const store = new WindowStore();

function dispatchWindowCommand(command: WindowCommand): CommandResult {
  return store.dispatchWindowCommand(command);
}

const SUPPORTED_VOICE_TARGETS = new Set<WindowId | 'all'>(['frontLeft', 'frontRight', 'all']);
const VOICE_TARGET_LABELS: Record<'frontLeft' | 'frontRight' | 'all', string> = {
  frontLeft: '主驾驶车窗',
  frontRight: '副驾驶车窗',
  all: '全部车窗',
};

function setSpeechState(message: string, isError = false): void {
  speechState.textContent = message;
  speechState.classList.toggle('is-error', isError);
}

function setSpeechError(message: string): void {
  setSpeechState(message, true);
  commandResultOutput.textContent = message;
}

function processCommandText(text: string): void {
  transcriptOutput.textContent = text.trim() || '—';
  const parsed = parseVoiceCommand(text);
  if (!parsed.ok || !SUPPORTED_VOICE_TARGETS.has(parsed.command.target)) {
    setSpeechError('无法理解命令');
    return;
  }

  const result = dispatchWindowCommand(parsed.command);
  const target = parsed.command.target as keyof typeof VOICE_TARGET_LABELS;
  const action = parsed.command.action === 'open' ? '打开' : '关闭';
  const commandDescription = `${action}${VOICE_TARGET_LABELS[target]}`;
  setSpeechState('待命');
  commandResultOutput.textContent = result.changed
    ? `已执行：${commandDescription}`
    : `无需改变：${commandDescription}`;
}

const PHASE_LABELS: Record<WindowPhase, string> = {
  closed: '已关闭',
  opening: '正在下降',
  open: '已打开',
  closing: '正在升起',
};

function renderWindowStatus(id: WindowId, state: WindowState, output: HTMLOutputElement): void {
  const percent = Math.round(state.progress * 100);
  const isMoving = state.phase === 'opening' || state.phase === 'closing';
  output.textContent = isMoving ? `${PHASE_LABELS[state.phase]} ${percent}%` : PHASE_LABELS[state.phase];
  output.dataset.phase = state.phase;

  const controls = panel.querySelectorAll<HTMLButtonElement>(`button[data-target="${id}"]`);
  for (const button of controls) {
    const action = button.dataset.action as WindowAction | undefined;
    const isActive = action === 'open' ? state.targetProgress === 1 : state.targetProgress === 0;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  }
}

const unsubscribePanel = store.subscribe((state) => {
  renderWindowStatus('frontLeft', state.frontLeft, frontLeftStatus);
  renderWindowStatus('frontRight', state.frontRight, frontRightStatus);
});

const vehicleScene = new VehicleScene(viewport, store, {
  onLoadProgress: (percent) => {
    loadingStatus.textContent = percent > 0 ? `正在加载 3D 车模… ${percent}%` : '正在加载 3D 车模…';
  },
  onReady: () => {
    loadingStatus.textContent = '车模加载完成';
    loadingStatus.classList.add('is-ready');
    document.documentElement.dataset.modelReady = 'true';
  },
  onError: (message) => {
    loadingStatus.textContent = message;
    loadingStatus.classList.add('is-error');
  },
  onWindowClick: (id) => {
    dispatchWindowCommand({ target: id, action: 'toggle', source: 'model' });
  },
  onWindowHover: () => undefined,
  onFps: () => undefined,
});

let visualTheme: VisualTheme = 'dark';

function applyVisualTheme(theme: VisualTheme): void {
  visualTheme = theme;
  document.documentElement.dataset.theme = theme;
  vehicleScene.setTheme(theme);
  const isLight = theme === 'light';
  themeButton.setAttribute('aria-pressed', String(isLight));
  themeButton.setAttribute('aria-label', isLight ? '切换为深色主题' : '切换为浅色主题');
  themeLabel.textContent = isLight ? '深色' : '浅色';
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute(
    'content',
    isLight ? '#c7d3d8' : '#080b0d',
  );
}

applyVisualTheme('dark');

const speechController = createSpeechController({
  onListening: () => {
    microphoneButton.disabled = true;
    microphoneButton.classList.add('is-listening');
    setSpeechState('正在聆听');
    transcriptOutput.textContent = '—';
    commandResultOutput.textContent = '等待识别结果';
  },
  onTranscript: (text) => processCommandText(text),
  onError: (message) => setSpeechError(message),
  onEnd: () => {
    microphoneButton.classList.remove('is-listening');
    microphoneButton.disabled = !speechController.supported;
    if (speechState.textContent === '正在聆听') setSpeechState('待命');
  },
});

if (!speechController.supported) {
  microphoneButton.disabled = true;
  setSpeechError('当前浏览器不支持 SpeechRecognition');
}

panel.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-target][data-action]');
  if (!button || !panel.contains(button)) return;
  const target = button.dataset.target as WindowId | 'all' | undefined;
  const action = button.dataset.action as WindowAction | undefined;
  if (!target || !action) return;
  dispatchWindowCommand({ target, action, source: 'panel' });
});

resetCameraButton.addEventListener('click', () => vehicleScene.resetCamera());

themeButton.addEventListener('click', () => {
  applyVisualTheme(visualTheme === 'dark' ? 'light' : 'dark');
});

microphoneButton.addEventListener('click', () => {
  setSpeechState('待命');
  try {
    speechController.start();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    setSpeechError(`语音识别启动失败：${detail}`);
  }
});

commandForm.addEventListener('submit', (event) => {
  event.preventDefault();
  processCommandText(commandInput.value);
});

void vehicleScene.load();

window.__NOVA_PREVIEW__ = {
  getDriverWindowScreenPoint: () => vehicleScene.getWindowScreenPoint('frontLeft'),
  getDriverWindowState: () => ({ ...store.getSnapshot().frontLeft }),
  getFrontRightWindowScreenPoint: () => vehicleScene.getWindowScreenPoint('frontRight'),
  getFrontRightWindowState: () => ({ ...store.getSnapshot().frontRight }),
};

window.addEventListener('beforeunload', () => {
  speechController.abort();
  unsubscribePanel();
  vehicleScene.dispose();
}, { once: true });
