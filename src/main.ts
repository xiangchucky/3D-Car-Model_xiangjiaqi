import './styles.css';
import type { WindowAction, WindowCommand, WindowId, WindowPhase, WindowState } from './domain/windows';
import { WindowStore } from './domain/windows';
import { VehicleScene } from './scene/VehicleScene';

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
const frontLeftStatus = document.querySelector<HTMLOutputElement>('#front-left-status');
const frontRightStatus = document.querySelector<HTMLOutputElement>('#front-right-status');

if (!viewport || !loadingStatus || !controlPanel || !resetCameraButton || !frontLeftStatus || !frontRightStatus) {
  throw new Error('预览页面缺少必要的挂载节点。');
}

const panel = controlPanel;
const store = new WindowStore();

function dispatchWindowCommand(command: WindowCommand): void {
  store.dispatchWindowCommand(command);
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

panel.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-target][data-action]');
  if (!button || !panel.contains(button)) return;
  const target = button.dataset.target as WindowId | 'all' | undefined;
  const action = button.dataset.action as WindowAction | undefined;
  if (!target || !action) return;
  dispatchWindowCommand({ target, action, source: 'panel' });
});

resetCameraButton.addEventListener('click', () => vehicleScene.resetCamera());

void vehicleScene.load();

window.__NOVA_PREVIEW__ = {
  getDriverWindowScreenPoint: () => vehicleScene.getWindowScreenPoint('frontLeft'),
  getDriverWindowState: () => ({ ...store.getSnapshot().frontLeft }),
  getFrontRightWindowScreenPoint: () => vehicleScene.getWindowScreenPoint('frontRight'),
  getFrontRightWindowState: () => ({ ...store.getSnapshot().frontRight }),
};

window.addEventListener('beforeunload', () => {
  unsubscribePanel();
  vehicleScene.dispose();
}, { once: true });
