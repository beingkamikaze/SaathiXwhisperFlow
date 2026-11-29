# Saathi · साथी

**A Hindi voice guide that helps elderly people who can't read order groceries, and shows them exactly where to tap.**

Millions of older people in Indian small towns have a phone and live where quick-commerce apps deliver, but can't read well, in any language, and those apps are built on text, small icons and buttons. A Hindi version of the app wouldn't help: they still couldn't read it. Today they wait for a son, grandchild or neighbour to order milk or atta for them.

With Saathi, she says *"Ek litre doodh chahiye"*. Saathi confirms what it heard, checks the price across her apps, opens the cheapest one, and then guides her one tap at a time: it speaks in Hindi, makes the right button glow and dims everything else. She can interrupt at any time with *"ruko, kaunsa button?"*. She enters her UPI PIN herself; Saathi never reads it.

**Pitch deck:** [docs/Saathi-Pitch-Deck.pdf](docs/Saathi-Pitch-Deck.pdf)

> In the real product Saathi runs as an Android accessibility service on top of real grocery apps. This prototype simulates that in the browser: a mock grocery app inside a phone frame, with Saathi on top. The three stores (QuickBasket, DailyCart, FreshNow) are fictional.

## Run it

**With Docker (one command):**

```bash
docker compose up --build
```

Open **http://localhost:3000** in **Google Chrome** and allow the microphone.

**Without Docker:** any static file server works, for example:

```bash
python3 -m http.server 3000 --directory public
```

No API keys, no `.env` and no backend are needed. `.env.example` only shows the optional `PORT`.

### Browser notes

- Voice input uses the browser's built-in Web Speech API. **Chrome (desktop or Android) works best.** Safari works partly; Firefox has no speech recognition.
- Browsers only allow the microphone on `localhost` or `https`. If the mic is blocked or unavailable, Saathi says so and the **answer buttons (chips) and the ⌨️ text box** run the whole flow instead.
- For the clearest demo, use headphones so the microphone doesn't hear Saathi's own voice (Saathi filters that out anyway).

## Try it

**Live:** https://saathixwhisperflow.vercel.app (open in Chrome, sound on)

Saathi greets you on the phone and offers two ways in (on a laptop, the problem and a before/after sit in the side panel; on a phone they sit above the greeting):

- **🎙️ The big mic (Try it with your voice):** allow the microphone, say *"Ek litre doodh chahiye"*, then *"Haan"* twice, tap each glowing button, say *"Haan"* at the total and type any 4 digits as the PIN. No mic, or no Hindi? Tap the answer buttons above the mic instead.
- **▶ Watch the 1-minute demo:** hands-free, see below.
- **How the demo works:** about one minute, hands-free. It speaks Dadi's lines aloud, feeds them to Saathi exactly as speech would arrive, and taps each glowing button, through to the order placed. "Stop and try it myself" hands over at the current step.

The **? Help** button brings the steps back at any time.

### Hindi, Hinglish or English

Pick the language on the start screen, in the side panel, or with the 🌐 button next to the mic (it remembers your choice):

| Mode | Saathi speaks | Big subtitle | Mic listens in |
|---|---|---|---|
| **हिंदी** | Hindi | Devanagari | Hindi (`hi-IN`) |
| **Hinglish** | Hindi, as people actually speak it | Roman letters: "Doodh ke aage hara ADD button dabaiye" | Hindi (`hi-IN`), which handles mixed Hindi–English speech |
| **English** | Indian English | English | Indian English (`en-IN`) |

Whatever the mode, Saathi understands Hindi, English and Hinglish words in one sentence ("ek litre milk order karo", "I need two kilos of aloo"). The answer buttons and the auto demo follow the chosen language.

| Say (or tap the button) | What happens |
|---|---|
| "Ek litre doodh chahiye" | Confirms "ek litre doodh", then compares prices |
| "Haan" | Opens the cheapest store, types the search for her, highlights ADD |
| "Ruko, kaunsa button?" | Stops talking at once, pulses the highlight harder, repeats slower with a position hint |
| Tap the wrong thing | "Yeh nahi. Chamakta hua hara button dabaiye." |
| "Wapas" / "Cancel" / "Dobara bolo" / "Ruko" … "Aage" | Back one step / cancel after confirming / repeat / pause and resume |
| "Nahi" at the price check | Reads all stores cheapest first; pick one by name ("FreshNow") |
| "Dawai chahiye" | "Yeh abhi nahi milta. Kuch aur chahiye?" |
| "Pichli baar jaisa" / "Same as last time" | Reads out the last order (saved in the browser), checks every app's price again, then guides the order |

The side panel (on a laptop screen) shows the current step and everything Saathi heard, with confidence and how it was understood.

## The voice flow

A state machine in [`public/js/guide.js`](public/js/guide.js):

`ASK_ITEM → (ASK_QTY) → CONFIRM_ITEM → COMPARE → SEARCH → TAP_ADD → TAP_CART → TAP_PROCEED → TAP_CONFIRM_ADDRESS → CONFIRM_ORDER → TAP_PAY → PIN → DONE`

with side states `GRID` (picture fallback), `PICK_STORE`, `CONFIRM_CANCEL` and `CONFIRM_REORDER`. Every tap instruction names the button's colour and position, never only its label, and every line is spoken (Hindi voice, rate 0.85) and subtitled in Hindi and English.

## Noise, accents, mixed languages and mishearing

| Problem | What Saathi does |
|---|---|
| **Accents and spellings** | Speech is transliterated from Devanagari to Roman, then reduced to a canonical spelling (aa/a, ee/i, w/v, aspirated consonants, doubled letters), so दूध, doodh, dudh and dudhwa all match. Item names also match fuzzily (edit distance 1–2). All 3 recognition alternatives are checked. |
| **Mixed languages** | Hindi, English and Hinglish in one sentence: "ek kilo rice order karo" and "I need two kilos of aloo" both work. Saathi can also speak Hindi, Hinglish or English. |
| **Numbers vs verbs** | A number only counts as a quantity when a unit or item follows it, so "doodh **do**" (give milk) is not read as "two". |
| **Background noise** | Results below 0.5 confidence or with no known keyword are not acted on: "Theek se sunai nahi diya. Phone paas laakar dheere boliye." |
| **Saathi hearing itself / TV** | While Saathi speaks, only interruption words (ruko, kaunsa, cancel) are accepted, and anything that mostly repeats Saathi's own last sentence is ignored. |
| **Misheard item** | Item and quantity are always read back before anything happens. "Nahi" asks again; "nahi, do litre doodh" corrects in one go. After two failed tries, the six closest items appear as big pictures to tap. |
| **Unclear quantity** | "Thoda doodh" → "Aadha litre ya ek litre?" |
| **Silence** | After 8 s the instruction is repeated once; after 8 s more the mic pulses with "Mic dabaiye aur boliye". |
| **Mic blocked / unsupported** | Answer buttons and a text box run the same flow. |
| **Payment safety** | No order without an explicit "haan" at the total. The PIN pad keeps digits to itself; Saathi only learns that the PIN was entered. |

## Project structure

```
public/
  index.html        page: side panel, phone frame, Saathi dock
  css/base.css      design tokens (Fresh Peach & Saffron palette), phone frame, glow and dim highlight
  css/page.css      desktop side panel for judges
  css/shop.css      mock grocery app screens
  css/saathi.css    Saathi's voice dock and start/help screen
  js/data.js        fictional stores, items (with accent variants) and prices
  js/nlu.js         transliteration, canonical spelling, fuzzy matching, parsing
  js/lines.js       everything Saathi says, in Hindi and English
  js/voice.js       Web Speech API wrapper (recognition + speech)
  js/shop.js        the mock grocery app screens
  js/guide.js       the state machine: confirm, guide taps, recover from errors
  js/main.js        wiring and UI updates
Dockerfile, nginx.conf, docker-compose.yml   serve ./public on port 3000
```

## What it depends on

Only the browser: Web Speech API for listening and speaking. No paid APIs, no keys, no server-side code. In the full product, speech would move to an on-device or Indian-language speech model for better Bhojpuri and Awadhi accuracy, and the guide would run as an Android accessibility service over real apps.
