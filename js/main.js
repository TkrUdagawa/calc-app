// 起動: 実物の localStorage / SpeechSynthesis を使って各モジュールを結線する。

import { createGame } from './game.js';
import { createSpeech, createRecognizer } from './speech.js';
import { createSound } from './sound.js';
import { createChallenge } from './challenge.js';
import { createUI } from './ui.js';

const game = createGame({ storage: window.localStorage });
const speech = createSpeech({ enabled: () => game.state.soundOn });
const sound = createSound({ enabled: () => game.state.soundOn && !document.hidden });
const challenge = createChallenge({ storage: window.localStorage });
const recog = createRecognizer({ lang: 'ja-JP' });
const ui = createUI({ game, speech, sound, challenge, recog });

sound.preload();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sound.stop();
  else sound.preload();
});
ui.start();

// PWA: Service Worker を登録(http(s) 環境でのみ動作)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* オフライン化に失敗してもアプリ自体は動く */
    });
  });
}
