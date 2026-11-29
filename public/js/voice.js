// Thin wrapper over the browser's Web Speech API (no keys, no server).
// - Speech output: speechSynthesis with a Hindi (hi-IN) or Indian English (en-IN) voice at a slow rate.
// - Speech input: SpeechRecognition in hi-IN (Hindi and Hinglish) or en-IN (English), continuous,
//   with interim results and 3 alternatives.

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
    this.englishVoice = null;
    this.listenLang = 'hi-IN';
  }

  initTTS() {
    if (!this.ttsSupported) return;
    const pick = () => {
      const voices = speechSynthesis.getVoices();
      this.hindiVoice =
        voices.find((v) => v.lang === 'hi-IN' && /google/i.test(v.name)) ||
        voices.find((v) => v.lang?.toLowerCase().startsWith('hi')) ||
        null;
      this.englishVoice =
        voices.find((v) => v.lang === 'en-IN' && /google/i.test(v.name)) ||
        voices.find((v) => v.lang?.replace('_', '-') === 'en-IN') ||
        voices.find((v) => /^en[-_](GB|US)/i.test(v.lang ?? '')) ||
        null;
      this.onStatus?.('voice', `${this.hindiVoice?.name ?? 'default'} / ${this.englishVoice?.name ?? 'default'}`);
    };
    pick();
    speechSynthesis.addEventListener?.('voiceschanged', pick);
  }

  /** Speaks text. Resolves true if it finished, false if it was cut off by cancel() or a newer line. */
  speak(text, { rate = 0.85, pitch = 1, lang = 'hi' } = {}) {
    if (!this.ttsSupported) return Promise.resolve(true);
    // One voice at a time: a new line replaces whatever is still playing instead of queuing behind it.
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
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
      const english = lang === 'en';
      u.lang = english ? 'en-IN' : 'hi-IN';
      const voice = english ? this.englishVoice : this.hindiVoice;
      if (voice) u.voice = voice;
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

  /** Changes what the microphone listens for ('hi-IN' or 'en-IN'); restarts listening if it is on. */
  setListenLang(code) {
    if (code === this.listenLang) return;
    this.listenLang = code;
    if (!this.rec) return;
    this.rec.lang = code;
    if (this.want) {
      try {
        this.rec.abort(); // onend restarts it with the new language
      } catch {
        /* not running */
      }
    }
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
    rec.lang = this.listenLang;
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
