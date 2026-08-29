import './styles.css';
import { WindowStore } from './domain/windows';
import { VehicleScene } from './scene/VehicleScene';

const viewport = document.querySelector<HTMLElement>('#vehicle-viewport');
const loadingStatus = document.querySelector<HTMLElement>('#loading-status');

if (!viewport || !loadingStatus) {
  throw new Error('预览页面缺少必要的挂载节点。');
}

const store = new WindowStore();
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
  onWindowClick: () => undefined,
  onWindowHover: () => undefined,
  onFps: () => undefined,
});

void vehicleScene.load();

window.addEventListener('beforeunload', () => vehicleScene.dispose(), { once: true });

