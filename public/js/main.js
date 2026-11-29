// Wires the voice layer, the mock shop and the guide to the page.

import { Voice } from './voice.js';
import { Shop } from './shop.js';
import { Guide } from './guide.js';
import { Demo } from './demo.js';
import { LANGS } from './lines.js';

const $ = (sel) => document.querySelector(sel);
const STATE_ORDER = ['ASK_ITEM', 'ASK_QTY', 'CONFIRM_ITEM', 'COMPARE', 'SEARCH', 'TAP_ADD', 'TAP_CART', 'TAP_PROCEED', 'TAP_CONFIRM_ADDRESS', 'CONFIRM_ORDER', 'TAP_PAY', 'PIN', 'DONE'];
const SIDE_STATES = ['GRID', 'PICK_STORE', 'CONFIRM_CANCEL', 'CONFIRM_REORDER'];

let guide;

const ui = {
  // v = { big, small } from lines.view(): the line in Saathi's language, and its translation
  subtitle(v) {
    $('#subHi').textContent = v.big;
    $('#subEn').textContent = v.small ?? '';
  },
  heard(text) {
    $('#heardText').textContent = text ? `“${text}”` : '…';
    $('#heardText').parentElement.classList.toggle('is-empty', !text); // visual only: compact dock hides an empty "Heard"
  },
  chips(list) {
    $('#chips').replaceChildren(...list.map((label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = label;
      b.addEventListener('click', () => guide.handleInput([{ text: label, confidence: 1 }], 'chip'));
      return b;
    }));
  },
  mic(status) {
    const btn = $('#micBtn');
    btn.dataset.status = status;
    const labels = {
      listening: 'सुन रही हूँ · Listening',
      off: 'माइक बंद · Tap mic to talk',
      blocked: 'माइक की इजाज़त नहीं · Use the buttons',
      unsupported: 'No voice input here · Use Chrome or the buttons',
    };
    $('#micLabel').textContent = labels[status] ?? '';
  },
  speaking(on) {
    $('#dock').classList.toggle('is-speaking', on);
  },
  nudge(on) {
    $('#nudge').hidden = !on;
    $('#micBtn').classList.toggle('nudge', on);
  },
  paused(on) {
    $('#pausedBanner').hidden = !on;
  },
  tick() {
    const t = $('#tick');
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
  },
  state(state) {
    document.querySelectorAll('#stateList li').forEach((li) => li.classList.toggle('on', li.dataset.state === state));
  },
  log({ heard, conf, note }) {
    const li = document.createElement('li');
    const c = typeof conf === 'number' && conf > 0 ? ` <em>${conf.toFixed(2)}</em>` : '';
    li.innerHTML = `${heard ? `<b></b>${c}<br>` : ''}<span></span>`;
    if (heard) li.querySelector('b').textContent = `“${heard}”`;
    li.querySelector('span').textContent = note ?? '';
    const log = $('#log');
    log.querySelector('.log-empty')?.remove();
    log.prepend(li);
    while (log.children.length > 12) log.lastChild.remove();
  },
  demo(on) {
    $('#demoBanner').hidden = !on;
    $('#helpBtn').hidden = on;
    if (on) {
      ui.mic('off');
      $('#micLabel').textContent = 'Auto demo';
    } else if (!voice.want) ui.mic(voice.sttSupported ? 'off' : 'unsupported');
  },
  showText(on) {
    $('#textForm').hidden = !on;
    if (on) $('#textInput').focus({ preventScroll: true });
  },
};

const voice = new Voice({
  onResult: (alts) => guide.handleInput(alts, 'voice'),
  onInterim: (text) => {
    ui.heard(text);
    guide.onInterim(text);
  },
  onStatus: (kind, value) => {
    if (kind === 'mic') {
      ui.mic(value);
      if (value === 'blocked') {
        // The answer buttons are enough; the ⌨️ button still opens the text box.
        guide.onMicProblem();
      }
    } else if (kind === 'speaking') ui.speaking(value);
    else if (kind === 'voice') $('#voiceName').textContent = value;
  },
});

const shop = new Shop($('#app'));
guide = new Guide({ voice, shop, ui });

// Taps inside the phone go to the guide first (capture phase), so it can catch wrong taps.
$('#app').addEventListener('click', (e) => guide.onAppClick(e), true);

let started = false;

function begin() {
  if (started) return;
  started = true;
  voice.initTTS();
  $('#helpBtn').hidden = false;
  $('#start').classList.add('is-help'); // reopened as Help: "Close and continue" replaces the big mic
  $('#howtoDetails').open = true; // when reopened as Help, show the steps straight away
  $('#panelMore').open = true; // the live console is only interesting once Saathi is running
}

$('#closeHelpBtn').addEventListener('click', () => {
  $('#start').hidden = true;
});

// "Try it yourself": real voice (or the answer buttons if there is no mic).
$('#startBtn').addEventListener('click', () => {
  $('#start').hidden = true;
  if (started) return;
  begin();
  if (voice.sttSupported) voice.start();
  else {
    ui.mic('unsupported');
  }
  guide.start();
});

// "Watch auto demo": the whole core flow, hands-free.
const demo = new Demo({ guide, voice, ui });
function startDemo() {
  $('#start').hidden = true;
  begin();
  if (voice.want) voice.stop(); // don't let the mic hear the demo voices
  demo.run();
}
$('#demoBtn').addEventListener('click', startDemo);
$('#panelDemoBtn').addEventListener('click', startDemo);
$('#demoStopBtn').addEventListener('click', () => {
  demo.stop();
  if (voice.sttSupported) voice.start();
  // Hand over where the demo left off: repeat the current instruction (a new order if it had finished).
  if (guide.state === 'DONE') guide.goto('ASK_ITEM');
  else if (guide.prompt && !['TRANSITION', 'SEARCH'].includes(guide.state)) guide.say(guide.prompt);
});
$('#helpBtn').addEventListener('click', () => {
  if (demo.running) demo.stop();
  $('#start').hidden = false;
});

$('#micBtn').addEventListener('click', () => {
  guide.activity();
  if (!voice.sttSupported) return ui.showText(true);
  if (voice.want) voice.stop();
  else voice.start();
});

$('#kbdBtn').addEventListener('click', () => ui.showText($('#textForm').hidden));

$('#textForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('#textInput').value.trim();
  if (!text) return;
  $('#textInput').value = '';
  guide.handleInput([{ text, confidence: 1 }], 'text');
});

$('#resetBtn').addEventListener('click', () => {
  if ($('#start').hidden) guide.reset();
});

$('#clearBtn').addEventListener('click', () => {
  try {
    localStorage.removeItem('saathi.lastOrder');
  } catch {
    /* ignore */
  }
  ui.log({ note: 'saved order cleared' });
});

$('#enToggle').addEventListener('change', (e) => document.body.classList.toggle('no-en', !e.target.checked));

// Side panel: the state machine, so judges can watch where Saathi is.
$('#stateList').innerHTML = [...STATE_ORDER, ...SIDE_STATES]
  .map((s) => `<li data-state="${s}" class="${SIDE_STATES.includes(s) ? 'side' : ''}">${s}</li>`)
  .join('');

// Language: start screen, side panel and the 🌐 button in the voice panel all stay in sync.
const LANG_ORDER = ['hi', 'hg', 'en'];
function syncLang() {
  document.querySelectorAll('.lang-seg button').forEach((b) => {
    const on = b.dataset.lang === guide.lang;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
  $('#langBtn').textContent = `🌐 ${LANGS[guide.lang].label}`;
  document.documentElement.lang = guide.lang === 'en' ? 'en' : 'hi';
}
function chooseLang(lang) {
  if (demo.running) demo.stop();
  guide.setLang(lang);
  syncLang();
}
document.querySelectorAll('.lang-seg button').forEach((b) => b.addEventListener('click', () => chooseLang(b.dataset.lang)));
$('#langBtn').addEventListener('click', () => chooseLang(LANG_ORDER[(LANG_ORDER.indexOf(guide.lang) + 1) % LANG_ORDER.length]));
syncLang();

window.saathi = guide; // handy for debugging in the browser console

shop.showLauncher();
ui.mic(voice.sttSupported ? 'off' : 'unsupported');
ui.chips([]);
