import type { WindowCommand, WindowId } from '../domain/windows';

export type ParseResult =
  | { ok: true; command: WindowCommand; normalizedText: string }
  | { ok: false; reason: 'empty' | 'missing-action' | 'missing-target' | 'ambiguous-target'; normalizedText: string };

const OPEN_WORDS = ['打开', '开启', '降下', '放下', '降'];
const CLOSE_WORDS = ['关闭', '关上', '升起', '摇上', '升'];
const ALL_WORDS = ['全部车窗', '所有车窗', '四个车窗', '全车车窗', '全部窗户', '所有窗户'];

const TARGET_WORDS: Record<WindowId, string[]> = {
  frontLeft: ['左前车窗', '左前窗', '前排左侧车窗', '驾驶位车窗', '主驾驶车窗', '主驾车窗', '主驾驶'],
  frontRight: ['右前车窗', '右前窗', '前排右侧车窗', '副驾驶车窗', '副驾车窗', '副驾驶'],
  rearLeft: ['左后车窗', '左后窗', '后排左侧车窗'],
  rearRight: ['右后车窗', '右后窗', '后排右侧车窗'],
};

function normalize(text: string): string {
  return text
    .trim()
    .replace(/[，。！？、,.!?\s]/g, '')
    .replace(/窗户/g, '车窗');
}

function includesAny(text: string, words: string[]): boolean {
  return words.some((word) => text.includes(word));
}

export function parseVoiceCommand(text: string): ParseResult {
  const normalizedText = normalize(text);
  if (!normalizedText) return { ok: false, reason: 'empty', normalizedText };

  const hasOpen = includesAny(normalizedText, OPEN_WORDS);
  const hasClose = includesAny(normalizedText, CLOSE_WORDS);
  if (hasOpen === hasClose) return { ok: false, reason: 'missing-action', normalizedText };

  const action = hasOpen ? 'open' : 'close';
  if (includesAny(normalizedText, ALL_WORDS)) {
    return {
      ok: true,
      normalizedText,
      command: { target: 'all', action, source: 'voice' },
    };
  }

  const targets = (Object.entries(TARGET_WORDS) as [WindowId, string[]][])
    .filter(([, words]) => includesAny(normalizedText, words))
    .map(([id]) => id);

  if (targets.length === 0) return { ok: false, reason: 'missing-target', normalizedText };
  if (targets.length > 1) return { ok: false, reason: 'ambiguous-target', normalizedText };

  return {
    ok: true,
    normalizedText,
    command: { target: targets[0], action, source: 'voice' },
  };
}
