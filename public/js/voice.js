// Thin wrapper over the browser's Web Speech API (no keys, no server).
// - Speech output: speechSynthesis with a Hindi voice at a slow rate.
// - Speech input: SpeechRecognition in hi-IN, continuous, with interim results and 3 alternatives.

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export class Voice {
  constructor({ onResult, onInterim, onStatus }) {
    this.onResult = onResult;
    this.onInterim = onInterim;
    this.onStatus = onStatus;
    this.sttSupported = Boolean(Recognition);
    this.ttsSupported = 'speechSynthesis' in window;
    this.want = false;
    this.speaking = false;
    this.speakId = 0;
    this.lastText = '';
    this.lastSpokeAt = 0;
    this.errors = 0;
    this.hindiVoice = null;
  }

  initTTS() {
    if (!this.ttsSupported) return;
    const pick = () => {
      const voices = speechSynthesis.getVoices();
      this.hindiVoice =
        voices.find((v) => v.lang === 'hi-IN' && /google/i.test(v.name)) ||
        voices.find((v) => v.lang?.toLowerCase().startsWith('hi')) ||
        null;
      this.onStatus?.('voice', this.hindiVoice ? this.hindiVoice.name : 'default voice');
    };
    pick();
    speechSynthesis.addEventListener?.('voiceschanged', pick);
  }

  /** Speaks text. Resolves true if it finished, false if it was cut off by cancel() or a newer line. */
  speak(text, { rate = 0.85, pitch = 1 } = {}) {
    if (!this.ttsSupported) return Promise.resolve(true);
    const id = ++this.speakId;
    this.speaking = true;
    this.lastText = text;
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (id === this.speakId) {
          this.speaking = false;
          this.lastSpokeAt = Date.now();
          this.onStatus?.('speaking', false);
        }
        resolve(id === this.speakId);
      };
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'hi-IN';
      if (this.hindiVoice) u.voice = this.hindiVoice;
      u.rate = rate;
      u.pitch = pitch;
      u.onend = finish;
      u.onerror = finish;
      this.onStatus?.('speaking', true);
      speechSynthesis.speak(u);
      // Safety net: some browsers never fire onend.
      setTimeout(finish, 2500 + (text.length * 110) / rate);
    });
  }

  cancelSpeech() {
    this.speakId++;
    if (this.ttsSupported) speechSynthesis.cancel();
    if (this.speaking) this.lastSpokeAt = Date.now();
    this.speaking = false;
    this.onStatus?.('speaking', false);
  }

  start() {
    if (!this.sttSupported) return;
    this.want = true;
    if (!this.rec) this.rec = this.create();
    try {
      this.rec.start();
    } catch {
      /* already running */
    }
  }

  stop() {
    this.want = false;
    try {
      this.rec?.stop();
    } catch {
      /* not running */
    }
    this.onStatus?.('mic', 'off');
  }

  create() {
    const rec = new Recognition();
    rec.lang = 'hi-IN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;

    rec.onstart = () => this.onStatus?.('mic', 'listening');
    rec.onresult = (e) => {
      this.errors = 0;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const alts = Array.from({ length: r.length }, (_, k) => ({ text: r[k].transcript.trim(), confidence: r[k].confidence }))
          .filter((a) => a.text);
        if (!alts.length) continue;
        if (r.isFinal) this.onResult(alts);
        else this.onInterim(alts[0].text);
      }
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.want = false;
        this.onStatus?.('mic', 'blocked');
      } else if (e.error === 'network' || e.error === 'audio-capture') {
        this.errors++;
        if (this.errors >= 3) {
          this.want = false;
          this.onStatus?.('mic', 'blocked');
        }
      }
      // "no-speech" and "aborted" are normal; onend restarts listening.
    };
    rec.onend = () => {
      if (!this.want) return;
      setTimeout(() => {
        if (!this.want) return;
        try {
          rec.start();
        } catch {
          /* already restarted */
        }
      }, 250);
    };
    return rec;
  }
}
