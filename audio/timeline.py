# Owney the Postal Dog picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 60.550 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.271, 2: 9.026, 3: 12.354, 4: 15.493, 5: 18.633, 6: 20.668, 7: 23.754, 8: 27.405, 9: 29.306, 10: 31.448, 11: 34.723, 12: 38.535, 13: 42.564, 14: 46.296, 15: 50.189, 16: 54.648, 17: 57.384}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # Albany 1888
SETTING_END = SENT[3]                    # relay begins
HOOP = SENT[2]
SLIP = SENT[3]                           # bags to wagon
BURST = SENT[8]                          # Luckily finds mail
BURST_SENT = SENT[9]                     # Unluckily, cameras
BLAST = SENT[6]                          # Norton Sound ice crossing
WALL = 23.754                              # ice crack / wrong turn
GALLONS = SENT[4]                        # clerks adopt
WAVE = SENT[9]                           # mail never still
TEA = SENT[7]                            # twelve-year-old veteran
WAKE = SENT[15]                          # Seward Park statue, 2001
SNAP = 46.296                              # crack moment, soft thud then quiet
DIED2 = SENT[14]
LUCKILY = SENT[8]
UNLUCKY = SENT[9]
VAT = SENT[10]                           # relay-baton analogy
HOOPS = SENT[10]
STRAIN = 33.0                            # baton passed paw to paw
BALLOON = SENT[11]                       # 140k miles
POP = SENT[13]                           # home celebrity
AFTER = SENT[17]                         # callback
CENTURY = SENT[17]
THEATRE = SENT[17]                       # callback run past the statue
STILL = SENT[17]
END = DUR

# music dropout: silent on the ice crack / wrong turn in the dark,
# returning warm on "Luckily, Togo found the way across."
QUAKE = 46.296                             # ice crack
DROPOUT_START = QUAKE
RETURN = SENT[15]                         # Luckily
CRASH = SNAP
BOWL_ANALOGY = SENT[16]
LAKE = 58.8

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
