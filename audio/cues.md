# Owney the Postal Dog - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 2,906,406 samples = 60.550 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 3.6 LU, max momentary -7.3 LUFS, max short-term -11.7 LUFS
- Stems: voice -13.7 LUFS, music -24.0 LUFS, sfx -33.1 LUFS (voice gain +6.21 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 6.02 dB, active (>0.1 dB) on 16.17 % of samples, >0.5 dB on 7.59 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.1 LUFS
  Loudness range:
    LRA:         3.6 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.9 LUFS
    LRA high:  -12.2 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-4.27 | -11.9 | -21.7 | -36.5 | -21.6 | 9.6 | 8.6 | 4.9 |
| setting | 4.27-12.35 | -12.3 | -22.8 | -30.9 | -22.1 | 9.9 | 9.1 | 4.7 |
| action | 12.35-46.30 | -13.9 | -23.9 | -33.7 | -23.5 | 9.6 | 9.5 | 3.6 |
| burst (dropout) | 46.30-50.19 | -15.8 | -52.2 | -31.5 | -31.5 | 15.7 | 14.2 | 12.7 |
| return | 50.19-54.65 | -16.5 | -28.5 | -35.5 | -27.7 | 11.3 | 10.5 | 5.7 |
| bowl | 54.65-57.38 | -14.7 | -26.2 | -43.6 | -26.1 | 11.4 | 9.7 | 4.5 |
| consequence | 57.38-58.80 | -13.0 | -23.5 | -36.0 | -23.3 | 10.3 | 9.4 | 3.4 |
| callback | 58.80-60.55 | -18.6 | -30.4 | -35.5 | -29.2 | 10.6 | 10.8 | 5.5 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -10.4, setting -7.5, action -9.0, return -11.2, bowl -9.7, consequence -10.5, callback -16.0, dropout -9.0.

Rides (music only, dB): 3.55-4.05 s -3.0, 45.70-46.20 s -4.0, 59.60-60.10 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'thirty-three men climbed out.' |
| 4.45 | 134 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | 252 | full band: theme A3-A4 (cymbal) under eighteen safe dives, routine |
| 12.45 | 374 | action march: the next dive, then Falcon lowering and divers docking (theme repeats) |
| 13.30 | 399 | action: snare roll as bags roll to wagon then train |
| 18.70 | 561 | warm pad under mascot/tags/harness beats |
| 31.60 | 948 | analogy: music-box theme over suitcase nap |
| 38.60 | 1158 | around the world: march returns, 6 whistlers |
| 46.30 | 1389 | DEAD STOP on Owney dies - held breath |
| 46.30 | 1389 | DEAD STOP on Owney dies 1897 - respectful quiet |
| 50.30 | 1509 | museum: warm pad returns, tags still worn |
| 57.45 | 1724 | callback: special delivery, swung vibes + brushes |
| 59.95 | 1798 | final Bb chord on forever, rings out |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.7 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | town + station air, distant train (hook-action) | -29 | -29.0 | -42.7 | +0.00 |
| 2 | 1.090 | 32.7 | bell_knock | Owney's medals jingle on the train (hook) | -8 | -14.0 | -27.7 | +0.00 |
| 3 | 4.271 | 128.1 | family_murmur | Albany townsfolk murmur at post office | -10 | -16.0 | -29.9 | +0.00 |
| 4 | 12.354 | 370.6 | warning_clank | mailbags roll to wagon: wood clank + tag rattle | -7 | -13.0 | -26.7 | +0.00 |
| 5 | 15.493 | 464.8 | doors_smash | mail train surges: wheels + steam (no voices) | -5 | -11.0 | -24.7 | +0.00 |
| 6 | 20.668 | 620.0 | exploded_hit | tags clipped on: metal ticks + collar clink | -6 | -12.0 | -25.7 | +0.00 |
| 7 | 23.754 | 712.6 | cat_bell | harness bell jingle (gentle) | -16 | -22.0 | -35.7 | +0.20 |
| 8 | 23.754 | 712.6 | house_wreck | harness shake: tags jingle like sleigh bells | -5 | -11.0 | -24.7 | +0.00 |
| 9 | 27.405 | 822.2 | release_clank | luckily: Owney finds the mail, tag clink | -10 | -16.0 | -29.7 | +0.00 |
| 10 | 29.306 | 879.2 | fall_whistle | train departs, Owney chases: whoosh + wheels | -6 | -12.0 | -25.7 | +0.00 |
| 11 | 31.448 | 943.4 | squeeze_creak | suitcase leather creak, analogy | -9 | -15.0 | -28.7 | +0.00 |
| 12 | 33.000 | 990.0 | hands_strain | waking in a new city: soft whoosh + creak | -10 | -16.0 | -29.7 | +0.00 |
| 13 | 34.723 | 1041.7 | empty_swell | wind swell over 140,000 miles | -10 | -16.0 | -29.7 | +0.00 |
| 14 | 42.564 | 1276.9 | empty_pop | home a celebrity: pop + crowd relief | -5 | -11.0 | -24.7 | +0.00 |
| 15 | 46.296 | 1388.9 | amb_blast (bed, integrated) | quiet room tone as Owney is preserved (gentle) | -18 | -18.0 | -31.7 | +0.00 |
| 16 | 46.296 | 1388.9 | impact_boom | Owney dies: soft thud, then quiet | -12 | -18.0 | -31.7 | +0.00 |
| 17 | 50.189 | 1505.7 | amb_farm2 (bed, integrated) | museum hush returns (museum-stamp-callback) | -30 | -30.0 | -43.7 | +0.00 |
| 18 | 50.189 | 1505.7 | chickens_gone | museum visitors murmur | -13 | -19.0 | -33.0 | +0.00 |
| 19 | 57.384 | 1721.5 | crater_steps | paw steps on platform, callback | -16 | -22.0 | -35.7 | +0.00 |
| 20 | 57.384 | 1721.5 | survived_clank | callback: quiet tag clanks | -11 | -17.0 | -30.7 | +0.00 |
| 21 | 58.184 | 1745.5 | theatre_step | quiet paw step 2/3 beside the train | -16 | -22.0 | -35.7 | +0.20 |
| 22 | 58.984 | 1769.5 | theatre_step | quiet paw step 3/3 beside the train | -16 | -22.0 | -35.7 | +0.00 |
| 23 | 59.650 | 1789.5 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.7 | +0.30 |
