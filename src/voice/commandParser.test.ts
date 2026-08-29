import { describe, expect, it } from 'vitest';
import { parseVoiceCommand } from './commandParser';

describe('parseVoiceCommand', () => {
  it.each([
    ['打开主驾驶车窗', 'frontLeft', 'open'],
    ['关闭主驾驶车窗', 'frontLeft', 'close'],
    ['打开副驾驶车窗', 'frontRight', 'open'],
    ['关闭副驾驶车窗', 'frontRight', 'close'],
    ['打开全部车窗', 'all', 'open'],
    ['关闭全部车窗', 'all', 'close'],
  ] as const)('把“%s”解析为统一车窗命令', (text, target, action) => {
    const result = parseVoiceCommand(text);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.command).toEqual({ target, action, source: 'voice' });
  });

  it.each(['', '把车窗弄一下', '打开主驾驶和副驾驶车窗'])('不猜测无法确认的命令“%s”', (text) => {
    expect(parseVoiceCommand(text).ok).toBe(false);
  });
});
