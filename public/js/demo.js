// Hands-free demo of the core flow, for judges without a microphone or Hindi.
// It speaks Dadi's lines aloud, feeds them to Saathi exactly as speech would arrive,
// and taps each glowing button, so viewers see and hear the whole order.

const DADI = {
  milk: { hi: 'एक लीटर दूध चाहिए', en: 'Dadi: “I need one litre of milk.”' },
  yes: { hi: 'हाँ', en: 'Dadi: “Yes.”' },
  which: { hi: 'रुको, कौन सा बटन?', en: 'Dadi: “Wait, which button?”' },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Demo {
  constructor({ guide, voice, ui }) {
    this.guide = guide;
    this.voice = voice;
    this.ui = ui;
    this.running = false;
    this.stopped = false;
  }

  /** Resolves once Saathi is in `state` and has finished speaking. */
  waitIdle(state, ms = 30000) {
    const start = Date.now();
    return new Promise((resolve, reject) => {
      const poll = () => {
        if (this.stopped) return reject(new Error('stopped'));
        if (this.guide.state === state && !this.voice.speaking) return resolve();
        if (Date.now() - start > ms) return reject(new Error(`timed out waiting for ${state}`));
        setTimeout(poll, 150);
      };
      poll();
    });
  }

  async pause(ms) {
    await sleep(ms);
    if (this.stopped) throw new Error('stopped');
  }

  async dadiSays(line) {
    await this.pause(500);
    this.ui.subtitle({ hi: `👵 ${line.hi}`, en: line.en });
    this.ui.heard(line.hi);
    await this.voice.speak(line.hi, { rate: 0.8, pitch: 0.75 });
    if (this.stopped) throw new Error('stopped');
    this.guide.handleInput([{ text: line.hi, confidence: 1 }], 'demo');
  }

  async tapGlowing() {
    await this.pause(700);
    const el = document.querySelector('#app .s-target');
    if (!el) throw new Error('nothing to tap');
    el.classList.add('strong');
    await this.pause(500);
    el.click();
  }

  async typePin() {
    for (const d of ['1', '2', '3', '4']) {
      await this.pause(350);
      document.querySelector(`#app [data-tap="pin-${d}"]`)?.click();
    }
  }

  async run() {
    if (this.running) return;
    this.running = true;
    this.stopped = false;
    this.ui.demo(true);
    const g = this.guide;
    try {
      g.reset();
      await this.waitIdle('ASK_ITEM');
      await this.dadiSays(DADI.milk);
      await this.waitIdle('CONFIRM_ITEM');
      await this.dadiSays(DADI.yes);
      await this.waitIdle('COMPARE');
      await this.dadiSays(DADI.yes);
      await this.waitIdle('TAP_ADD');
      await this.dadiSays(DADI.which);
      await this.waitIdle('TAP_ADD');
      await this.tapGlowing();
      for (const state of ['TAP_CART', 'TAP_PROCEED', 'TAP_CONFIRM_ADDRESS']) {
        await this.waitIdle(state);
        await this.tapGlowing();
      }
      await this.waitIdle('CONFIRM_ORDER');
      await this.dadiSays(DADI.yes);
      await this.waitIdle('TAP_PAY');
      await this.tapGlowing();
      await this.waitIdle('PIN');
      await this.typePin();
      await this.waitIdle('DONE', 15000).catch(() => {});
      this.ui.log({ note: 'auto demo finished' });
    } catch (e) {
      if (e.message !== 'stopped') this.ui.log({ note: `auto demo stopped: ${e.message}` });
    } finally {
      this.running = false;
      this.ui.demo(false);
    }
  }

  stop() {
    this.stopped = true;
    this.voice.cancelSpeech();
  }
}
