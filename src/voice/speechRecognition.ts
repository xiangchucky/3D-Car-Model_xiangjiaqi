interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  abort(): void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export interface SpeechCallbacks {
  onListening(): void;
  onTranscript(text: string): void;
  onError(message: string): void;
  onEnd(): void;
}

export interface SpeechController {
  readonly supported: boolean;
  start(): void;
  abort(): void;
}

const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': '麦克风权限被拒绝，请在浏览器地址栏中允许访问。',
  'service-not-allowed': '当前浏览器或系统禁止使用语音识别服务。',
  'audio-capture': '没有检测到可用麦克风。',
  network: '语音服务网络不可用，3D 点击和按钮仍可使用。',
  'no-speech': '没有听到语音，请靠近麦克风后重试。',
  aborted: '语音识别已取消。',
  'language-not-supported': '当前浏览器不支持中文语音识别。',
};

export function createSpeechController(callbacks: SpeechCallbacks): SpeechController {
  const Constructor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Constructor) {
    return {
      supported: false,
      start: () => callbacks.onError('当前浏览器不支持 SpeechRecognition，请使用最新版 Chrome。'),
      abort: () => undefined,
    };
  }

  const recognition = new Constructor();
  recognition.lang = 'zh-CN';
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onstart = callbacks.onListening;
  recognition.onend = callbacks.onEnd;
  recognition.onerror = (event) => {
    callbacks.onError(ERROR_MESSAGES[event.error] ?? `语音识别失败：${event.error}`);
  };
  recognition.onresult = (event) => {
    const result = event.results[event.results.length - 1];
    const transcript = result?.[0]?.transcript?.trim();
    if (transcript) callbacks.onTranscript(transcript);
    else callbacks.onError('没有得到有效识别文本，请重试。');
  };

  return {
    supported: true,
    start: () => recognition.start(),
    abort: () => recognition.abort(),
  };
}
