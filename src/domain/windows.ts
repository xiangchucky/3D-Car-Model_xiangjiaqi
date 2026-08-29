export const WINDOW_IDS = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'] as const;

export type WindowId = (typeof WINDOW_IDS)[number];
export type WindowAction = 'open' | 'close' | 'toggle';
export type ControlSource = 'model' | 'panel' | 'voice';
export type WindowPhase = 'closed' | 'opening' | 'open' | 'closing';

export interface WindowCommand {
  target: WindowId | 'all';
  action: WindowAction;
  source: ControlSource;
}

export interface WindowState {
  progress: number;
  targetProgress: 0 | 1;
  phase: WindowPhase;
}

export type WindowStateMap = Record<WindowId, WindowState>;

export interface CommandResult {
  changed: boolean;
  targets: WindowId[];
  command: WindowCommand;
}

type Listener = (state: Readonly<WindowStateMap>) => void;

export const WINDOW_LABELS: Record<WindowId, string> = {
  frontLeft: '左前车窗',
  frontRight: '右前车窗',
  rearLeft: '左后车窗',
  rearRight: '右后车窗',
};

function initialWindowState(): WindowState {
  return { progress: 0, targetProgress: 0, phase: 'closed' };
}

export class WindowStore {
  private readonly state: WindowStateMap = {
    frontLeft: initialWindowState(),
    frontRight: initialWindowState(),
    rearLeft: initialWindowState(),
    rearRight: initialWindowState(),
  };

  private readonly listeners = new Set<Listener>();

  constructor(private readonly durationMs = 800) {}

  getSnapshot(): Readonly<WindowStateMap> {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  dispatchWindowCommand(command: WindowCommand): CommandResult {
    const targets = command.target === 'all' ? [...WINDOW_IDS] : [command.target];
    let changed = false;

    for (const id of targets) {
      const windowState = this.state[id];
      const nextTarget = this.resolveTarget(windowState, command.action);
      if (windowState.targetProgress !== nextTarget) {
        windowState.targetProgress = nextTarget;
        windowState.phase = nextTarget === 1 ? 'opening' : 'closing';
        changed = true;
      }
    }

    if (changed) this.notify();
    return { changed, targets, command };
  }

  update(deltaMs: number): boolean {
    if (!Number.isFinite(deltaMs) || deltaMs <= 0) return false;
    const step = deltaMs / this.durationMs;
    let changed = false;

    for (const id of WINDOW_IDS) {
      const windowState = this.state[id];
      if (windowState.progress === windowState.targetProgress) continue;

      changed = true;
      if (windowState.targetProgress === 1) {
        windowState.progress = Math.min(1, windowState.progress + step);
        windowState.phase = windowState.progress === 1 ? 'open' : 'opening';
      } else {
        windowState.progress = Math.max(0, windowState.progress - step);
        windowState.phase = windowState.progress === 0 ? 'closed' : 'closing';
      }
    }

    if (changed) this.notify();
    return changed;
  }

  private resolveTarget(state: WindowState, action: WindowAction): 0 | 1 {
    if (action === 'open') return 1;
    if (action === 'close') return 0;
    return state.targetProgress === 1 ? 0 : 1;
  }

  private notify(): void {
    for (const listener of this.listeners) listener(this.state);
  }
}

