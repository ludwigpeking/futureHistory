// Synthesised sound cues for the chart (Web Audio, no sound files).
// Pitch follows the horizontal position on the sheet (a pentatonic scale from left to right), so elements of the
// same cluster share a register. Technologies ring as bells, events knock like a marimba, China's decision is a
// low drum, and every ending has its own chord.
(function () {
  "use strict";

  var PENTATONIC_STEPS = [0, 2, 4, 7, 9];
  var STORAGE_KEY = "history-pathways-sound";
  var audioContext = null;
  var masterGain = null;
  var reverbSend = null;
  var noiseBuffer = null;
  var enabled = true;
  try { enabled = localStorage.getItem(STORAGE_KEY) !== "off"; } catch (storageError) { /* default: sound on */ }

  function clampUnit(value) { return Math.min(1, Math.max(0, value)); }

  function reverbImpulse(context, durationSeconds) {
    var sampleCount = Math.floor(context.sampleRate * durationSeconds);
    var impulse = context.createBuffer(2, sampleCount, context.sampleRate);
    for (var channelIndex = 0; channelIndex < 2; channelIndex++) {
      var samples = impulse.getChannelData(channelIndex);
      for (var sampleIndex = 0; sampleIndex < sampleCount; sampleIndex++) {
        var remainingFraction = 1 - sampleIndex / sampleCount;
        samples[sampleIndex] = (Math.random() * 2 - 1) * remainingFraction * remainingFraction * remainingFraction;
      }
    }
    return impulse;
  }

  function ensureContext() {
    if (audioContext) return audioContext;
    var ContextClass = window.AudioContext || window.webkitAudioContext;
    if (!ContextClass) return null;
    audioContext = new ContextClass();
    var compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.ratio.value = 4;
    compressor.connect(audioContext.destination);
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.55;
    masterGain.connect(compressor);
    var convolver = audioContext.createConvolver();
    convolver.buffer = reverbImpulse(audioContext, 2.6);
    var reverbReturn = audioContext.createGain();
    reverbReturn.gain.value = 0.3;
    convolver.connect(reverbReturn);
    reverbReturn.connect(masterGain);
    reverbSend = audioContext.createGain();
    reverbSend.gain.value = 1;
    reverbSend.connect(convolver);
    var noiseSampleCount = audioContext.sampleRate;
    noiseBuffer = audioContext.createBuffer(1, noiseSampleCount, audioContext.sampleRate);
    var noiseSamples = noiseBuffer.getChannelData(0);
    for (var sampleIndex = 0; sampleIndex < noiseSampleCount; sampleIndex++) noiseSamples[sampleIndex] = Math.random() * 2 - 1;
    return audioContext;
  }

  // Browsers only start audio after a click or key press; the page calls this from its Play handlers.
  function unlock() {
    if (!enabled) return;
    var context = ensureContext();
    if (context && context.state === "suspended") context.resume();
  }

  function ready() {
    return enabled && audioContext && audioContext.state === "running";
  }

  function frequencyAt(horizontalPosition, baseFrequency, octaveCount) {
    var stepCount = PENTATONIC_STEPS.length * octaveCount;
    var stepIndex = Math.round(clampUnit(horizontalPosition) * (stepCount - 1));
    var semitones = Math.floor(stepIndex / PENTATONIC_STEPS.length) * 12 + PENTATONIC_STEPS[stepIndex % PENTATONIC_STEPS.length];
    return baseFrequency * Math.pow(2, semitones / 12);
  }

  // One enveloped oscillator, sent dry to the master and wet to the reverb.
  function voice(settings) {
    var startTime = settings.startTime;
    var oscillator = audioContext.createOscillator();
    oscillator.type = settings.waveform || "sine";
    oscillator.frequency.setValueAtTime(settings.frequency, startTime);
    if (settings.detuneCents) oscillator.detune.setValueAtTime(settings.detuneCents, startTime);
    if (settings.endFrequency) oscillator.frequency.exponentialRampToValueAtTime(settings.endFrequency, startTime + settings.attackSeconds + settings.decaySeconds * 0.6);
    var envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.linearRampToValueAtTime(settings.peakLevel, startTime + settings.attackSeconds);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + settings.attackSeconds + settings.decaySeconds);
    var lastNode = oscillator;
    if (settings.distortionAmount) {
      var shaper = audioContext.createWaveShaper();
      shaper.curve = distortionCurve(settings.distortionAmount);
      shaper.oversample = "2x";
      lastNode.connect(shaper);
      lastNode = shaper;
    }
    if (settings.lowpassFrequency) {
      var filter = audioContext.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(settings.lowpassFrequency, startTime);
      // A filter that closes as the note dies (a brass stab's bite going dark).
      if (settings.lowpassEndFrequency) filter.frequency.exponentialRampToValueAtTime(settings.lowpassEndFrequency, startTime + settings.attackSeconds + settings.decaySeconds * 0.7);
      lastNode.connect(filter);
      lastNode = filter;
    }
    if (settings.tremoloHertz) {
      // The level trembles (bowed strings in tremolo).
      var tremolo = audioContext.createGain();
      tremolo.gain.value = 1 - settings.tremoloDepth / 2;
      var tremoloOscillator = audioContext.createOscillator();
      tremoloOscillator.frequency.value = settings.tremoloHertz;
      var tremoloDepth = audioContext.createGain();
      tremoloDepth.gain.value = settings.tremoloDepth / 2;
      tremoloOscillator.connect(tremoloDepth);
      tremoloDepth.connect(tremolo.gain);
      lastNode.connect(tremolo);
      lastNode = tremolo;
      tremoloOscillator.start(startTime);
      tremoloOscillator.stop(startTime + settings.attackSeconds + settings.decaySeconds + 0.05);
    }
    lastNode.connect(envelope);
    envelope.connect(masterGain);
    var sendLevel = audioContext.createGain();
    sendLevel.gain.value = settings.reverbLevel === undefined ? 0.4 : settings.reverbLevel;
    envelope.connect(sendLevel);
    sendLevel.connect(reverbSend);
    oscillator.start(startTime);
    oscillator.stop(startTime + settings.attackSeconds + settings.decaySeconds + 0.05);
  }

  // A soft-clipping curve: the more amount (0 to 1), the harsher the grit. Kept per amount, rounded.
  var distortionCurves = {};
  function distortionCurve(amount) {
    var key = Math.round(clampUnit(amount) * 20);
    if (distortionCurves[key]) return distortionCurves[key];
    var drive = 1 + key * 2.5;
    var sampleCount = 1024;
    var curve = new Float32Array(sampleCount);
    for (var sampleIndex = 0; sampleIndex < sampleCount; sampleIndex++) {
      var input = sampleIndex / (sampleCount - 1) * 2 - 1;
      curve[sampleIndex] = Math.tanh(drive * input) / Math.tanh(drive);
    }
    distortionCurves[key] = curve;
    return curve;
  }

  // ── Dark chords: the worse the event, the lower, louder and more dissonant ──
  // Impact 1 (harmful): a minor chord around G2. Impact 2 (a grave harm): a diminished chord with a minor ninth around
  // D2. Impact 3 (a catastrophe): a cluster of minor seconds and tritones around A1. The position on the sheet moves the
  // root by up to two semitones either way. Five timbres play the same chords; sound-lab.html auditions them.
  var CHORDS_BY_IMPACT = {
    1: { semitones: [0, 3, 7], rootFrequency: 98, level: 1.2, seconds: 1.8 },
    2: { semitones: [0, 3, 6, 13], rootFrequency: 73.42, level: 1.6, seconds: 2.6 },
    3: { semitones: [0, 1, 6, 7, 13, 18], rootFrequency: 55, level: 2, seconds: 3.6 },
  };
  var CHORD_FAMILY_STORAGE_KEY = "history-pathways-chord-family";
  // Strings, chosen in the sound lab; a viewer may still pick another there.
  var chordFamily = "strings";
  try { chordFamily = localStorage.getItem(CHORD_FAMILY_STORAGE_KEY) || chordFamily; } catch (storageError) { /* default timbre */ }
  // Each timbre plays one chord: its frequencies, its overall level (0 to 1, times the call's own level), its length.
  var CHORD_FAMILIES = {
    // Organ: detuned sawtooth pairs that beat, ground through distortion, over a sub-bass.
    organ: function (frequencies, startTime, level, seconds, impact) {
      frequencies.forEach(function (frequency) {
        [-12, 12].forEach(function (detuneCents) {
          voice({ startTime: startTime, frequency: frequency, detuneCents: detuneCents, waveform: "sawtooth", distortionAmount: 0.25 + 0.2 * impact,
            lowpassFrequency: 450 + 250 * impact, attackSeconds: 0.03, decaySeconds: seconds, peakLevel: 0.032 * level, reverbLevel: 0.5 });
        });
      });
      voice({ startTime: startTime, frequency: frequencies[0] / 2, attackSeconds: 0.03, decaySeconds: seconds, peakLevel: 0.22 * level, reverbLevel: 0.2 });
    },
    // Brass: a hard stab whose bite closes into darkness, the low notes doubled an octave down.
    brass: function (frequencies, startTime, level, seconds, impact) {
      frequencies.forEach(function (frequency, noteIndex) {
        voice({ startTime: startTime, frequency: frequency, waveform: "sawtooth", lowpassFrequency: 2600, lowpassEndFrequency: 260,
          attackSeconds: 0.035, decaySeconds: seconds, peakLevel: 0.05 * level, reverbLevel: 0.55 });
        if (noteIndex < 2) voice({ startTime: startTime, frequency: frequency / 2, waveform: "sawtooth", lowpassFrequency: 900, lowpassEndFrequency: 120,
          attackSeconds: 0.04, decaySeconds: seconds, peakLevel: 0.05 * level, reverbLevel: 0.4 });
      });
      noise({ startTime: startTime, filterType: "lowpass", filterFrequency: 300, attackSeconds: 0.01, decaySeconds: 0.4, peakLevel: 0.12 * level });
    },
    // Strings: bowed in a nervous tremolo, swelling in, detuned against each other.
    strings: function (frequencies, startTime, level, seconds, impact) {
      frequencies.forEach(function (frequency, noteIndex) {
        voice({ startTime: startTime + noteIndex * 0.04, frequency: frequency * 2, detuneCents: noteIndex % 2 ? 9 : -9, waveform: "sawtooth",
          lowpassFrequency: 1500, tremoloHertz: 7 + impact, tremoloDepth: 0.8, attackSeconds: 0.35, decaySeconds: seconds * 1.2, peakLevel: 0.04 * level, reverbLevel: 0.7 });
      });
      voice({ startTime: startTime, frequency: frequencies[0], waveform: "sawtooth", lowpassFrequency: 500, tremoloHertz: 6, tremoloDepth: 0.5,
        attackSeconds: 0.4, decaySeconds: seconds * 1.2, peakLevel: 0.06 * level, reverbLevel: 0.6 });
    },
    // Low piano: the chord struck hard at the bottom of the keyboard, with the hammer's thud.
    piano: function (frequencies, startTime, level, seconds, impact) {
      frequencies.forEach(function (frequency) {
        voice({ startTime: startTime, frequency: frequency, waveform: "triangle", attackSeconds: 0.003, decaySeconds: seconds * 1.3, peakLevel: 0.1 * level, reverbLevel: 0.6 });
        voice({ startTime: startTime, frequency: frequency * 2.005, attackSeconds: 0.003, decaySeconds: seconds * 0.6, peakLevel: 0.04 * level, reverbLevel: 0.5 });
        voice({ startTime: startTime, frequency: frequency * 3.02, attackSeconds: 0.002, decaySeconds: seconds * 0.3, peakLevel: 0.02 * level, reverbLevel: 0.4 });
      });
      noise({ startTime: startTime, filterType: "lowpass", filterFrequency: 450, attackSeconds: 0.002, decaySeconds: 0.12, peakLevel: 0.25 * level });
    },
    // Metal: an inharmonic clang (each note with partials at a tritone and beyond), a scrape, and a falling boom.
    metal: function (frequencies, startTime, level, seconds, impact) {
      frequencies.forEach(function (frequency) {
        [1, 1.414, 2.76, 4.07].forEach(function (partialRatio, partialIndex) {
          voice({ startTime: startTime, frequency: frequency * 2 * partialRatio, waveform: partialIndex ? "sine" : "square", lowpassFrequency: 3000,
            attackSeconds: 0.002, decaySeconds: seconds / (1 + partialIndex * 0.6), peakLevel: (0.03 / (1 + partialIndex)) * level, reverbLevel: 0.6 });
        });
      });
      noise({ startTime: startTime + 0.02, filterType: "bandpass", filterFrequency: 1700, attackSeconds: 0.15, decaySeconds: seconds * 0.6, peakLevel: 0.08 * level, reverbLevel: 0.7 });
      voice({ startTime: startTime, frequency: 70, endFrequency: 30, attackSeconds: 0.005, decaySeconds: seconds * 0.6, peakLevel: 0.35 * level, reverbLevel: 0.2 });
    },
  };
  function darkChord(impact, horizontalPosition, startTime, levelScale, family) {
    var chord = CHORDS_BY_IMPACT[Math.min(3, Math.max(1, Math.round(impact)))];
    var rootShiftSemitones = Math.round(clampUnit(horizontalPosition) * 4) - 2;
    var rootFrequency = chord.rootFrequency * Math.pow(2, rootShiftSemitones / 12);
    var frequencies = chord.semitones.map(function (semitones) { return rootFrequency * Math.pow(2, semitones / 12); });
    (CHORD_FAMILIES[family || chordFamily] || CHORD_FAMILIES.organ)(frequencies, startTime, chord.level * (levelScale || 1), chord.seconds, impact);
  }

  // ── Good chords: the better the event, the brighter, fuller and more rhythmic ──
  // Impact −1 (good): a major chord with an added ninth around middle C, in a short rhythm. Impact −2 (a great good):
  // a wide, open major-ninth chord around G3, in a longer, lilting rhythm that climbs. Each note of the chord comes in
  // at its own moment of the rhythm (seconds after the start); the position on the sheet moves the root as for the dark.
  var GOOD_CHORDS_BY_IMPACT = {
    "-1": { semitones: [0, 4, 7, 14], rootFrequency: 261.63, level: 1.2, seconds: 1.5, rhythmSeconds: [0, 0.13, 0.26, 0.52] },
    "-2": { semitones: [0, 7, 12, 16, 19, 26], rootFrequency: 196, level: 1.6, seconds: 2.4, rhythmSeconds: [0, 0.12, 0.24, 0.36, 0.6, 0.72] },
  };
  var GOOD_FAMILY_STORAGE_KEY = "history-pathways-good-family";
  var goodFamily = "celesta";
  try { goodFamily = localStorage.getItem(GOOD_FAMILY_STORAGE_KEY) || goodFamily; } catch (storageError) { /* default timbre */ }
  // Each timbre plays the chord's notes at their moments: frequencies[noteIndex] at startTime + rhythmSeconds[noteIndex].
  var GOOD_FAMILIES = {
    // Celesta: small bright bells rising one by one, then ringing together.
    celesta: function (frequencies, rhythmSeconds, startTime, level, seconds) {
      frequencies.forEach(function (frequency, noteIndex) {
        var noteTime = startTime + rhythmSeconds[noteIndex];
        voice({ startTime: noteTime, frequency: frequency * 2, attackSeconds: 0.003, decaySeconds: seconds, peakLevel: 0.07 * level, reverbLevel: 0.6 });
        voice({ startTime: noteTime, frequency: frequency * 8, attackSeconds: 0.002, decaySeconds: 0.35, peakLevel: 0.015 * level, reverbLevel: 0.5 });
      });
    },
    // Marimba: warm wooden notes in a syncopated figure, played twice, the second time an octave up at the end.
    marimba: function (frequencies, rhythmSeconds, startTime, level, seconds) {
      [0, 1].forEach(function (passIndex) {
        var passStart = startTime + passIndex * (rhythmSeconds[rhythmSeconds.length - 1] + 0.18);
        frequencies.forEach(function (frequency, noteIndex) {
          var lift = passIndex === 1 && noteIndex === frequencies.length - 1 ? 2 : 1;
          var noteTime = passStart + rhythmSeconds[noteIndex] + (noteIndex % 2 ? 0.035 : 0);
          voice({ startTime: noteTime, frequency: frequency * lift, waveform: "triangle", attackSeconds: 0.003, decaySeconds: 0.55, peakLevel: 0.12 * level, reverbLevel: 0.35 });
          voice({ startTime: noteTime, frequency: frequency * lift * 4, attackSeconds: 0.002, decaySeconds: 0.08, peakLevel: 0.025 * level, reverbLevel: 0.2 });
        });
      });
    },
    // Harp: strummed, down then up then down, each strum a quick ripple of plucks.
    harp: function (frequencies, rhythmSeconds, startTime, level, seconds) {
      var strumTimes = rhythmSeconds.length > 4 ? [0, 0.3, 0.6] : [0, 0.3];
      strumTimes.forEach(function (strumTime, strumIndex) {
        var order = strumIndex % 2 ? frequencies.slice().reverse() : frequencies;
        order.forEach(function (frequency, noteIndex) {
          voice({ startTime: startTime + strumTime + noteIndex * 0.028, frequency: frequency, waveform: "sawtooth", lowpassFrequency: 3200, lowpassEndFrequency: 500,
            attackSeconds: 0.003, decaySeconds: seconds * (strumIndex === strumTimes.length - 1 ? 1 : 0.5), peakLevel: 0.035 * level, reverbLevel: 0.55 });
        });
      });
    },
    // Warm pad: the chord swells in softly with a shimmer an octave up, over soft ticks in eighth notes.
    pad: function (frequencies, rhythmSeconds, startTime, level, seconds) {
      frequencies.forEach(function (frequency) {
        voice({ startTime: startTime, frequency: frequency, waveform: "triangle", attackSeconds: 0.35, decaySeconds: seconds * 1.2, peakLevel: 0.05 * level, reverbLevel: 0.7 });
        voice({ startTime: startTime + 0.1, frequency: frequency * 2, detuneCents: 6, attackSeconds: 0.5, decaySeconds: seconds, peakLevel: 0.018 * level, reverbLevel: 0.8 });
      });
      for (var tickIndex = 0; tickIndex < 6; tickIndex++) {
        noise({ startTime: startTime + tickIndex * 0.15, filterType: "highpass", filterFrequency: 6500, attackSeconds: 0.002, decaySeconds: 0.05, peakLevel: (tickIndex % 2 ? 0.025 : 0.045) * level, reverbLevel: 0.2 });
      }
    },
    // Horns: a soft fanfare, short, short, long, the whole chord each time.
    horns: function (frequencies, rhythmSeconds, startTime, level, seconds) {
      [[0, 0.12], [0.16, 0.12], [0.32, seconds]].forEach(function (stab) {
        frequencies.forEach(function (frequency) {
          voice({ startTime: startTime + stab[0], frequency: frequency, waveform: "sawtooth", lowpassFrequency: 1800, lowpassEndFrequency: 700,
            attackSeconds: 0.03, decaySeconds: stab[1], peakLevel: 0.03 * level, reverbLevel: 0.5 });
        });
      });
    },
  };
  function goodChord(impact, horizontalPosition, startTime, levelScale, family) {
    var chord = GOOD_CHORDS_BY_IMPACT[impact <= -2 ? "-2" : "-1"];
    var rootShiftSemitones = Math.round(clampUnit(horizontalPosition) * 4) - 2;
    var rootFrequency = chord.rootFrequency * Math.pow(2, rootShiftSemitones / 12);
    var frequencies = chord.semitones.map(function (semitones) { return rootFrequency * Math.pow(2, semitones / 12); });
    (GOOD_FAMILIES[family || goodFamily] || GOOD_FAMILIES.celesta)(frequencies, chord.rhythmSeconds, startTime, chord.level * (levelScale || 1), chord.seconds);
  }

  // Dread (earlier version, kept for comparison in the sound lab): what makes a dark sound unpleasant. A cluster of a root, a minor second and a tritone, each as a pair of
  // detuned sawtooths that beat against each other, through a grinding distortion and a closing filter, sagging in
  // pitch as it dies; under it a sub-bass that drops, and a low rumble. The darker (0 to 1), the louder, harsher,
  // lower and longer.
  var DREAD_INTERVAL_SEMITONES = [0, 1, 6];
  function dread(frequency, startTime, darkness, lengthSeconds) {
    var clusterRoot = frequency;
    while (clusterRoot > 160) clusterRoot /= 2;
    while (clusterRoot < 70) clusterRoot *= 2;
    var sagRatio = 1 - 0.18 * darkness;
    DREAD_INTERVAL_SEMITONES.forEach(function (semitones, intervalIndex) {
      var toneFrequency = clusterRoot * Math.pow(2, semitones / 12);
      [-14, 14].forEach(function (detuneCents) {
        voice({
          startTime: startTime + intervalIndex * 0.03, frequency: toneFrequency, endFrequency: toneFrequency * sagRatio, detuneCents: detuneCents * (0.5 + darkness),
          waveform: "sawtooth", distortionAmount: 0.3 + 0.7 * darkness, lowpassFrequency: 380 + 900 * darkness,
          attackSeconds: 0.015, decaySeconds: lengthSeconds, peakLevel: 0.028 + 0.04 * darkness, reverbLevel: 0.55,
        });
      });
    });
    // The floor drops away.
    voice({ startTime: startTime, frequency: 64, endFrequency: 31, attackSeconds: 0.01, decaySeconds: 0.6 + lengthSeconds * 0.6, peakLevel: 0.25 + 0.3 * darkness, reverbLevel: 0.2 });
    noise({ startTime: startTime, filterType: "lowpass", filterFrequency: 140, attackSeconds: 0.04, decaySeconds: lengthSeconds, peakLevel: 0.2 + 0.25 * darkness, reverbLevel: 0.45 });
    // A metallic scrape in the darkest.
    if (darkness >= 0.75) noise({ startTime: startTime + 0.05, filterType: "bandpass", filterFrequency: 1900, attackSeconds: 0.25, decaySeconds: lengthSeconds * 0.7, peakLevel: 0.07 * darkness, reverbLevel: 0.7 });
  }

  function noise(settings) {
    var source = audioContext.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    var filter = audioContext.createBiquadFilter();
    filter.type = settings.filterType || "bandpass";
    filter.frequency.value = settings.filterFrequency;
    var envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(0.0001, settings.startTime);
    envelope.gain.linearRampToValueAtTime(settings.peakLevel, settings.startTime + settings.attackSeconds);
    envelope.gain.exponentialRampToValueAtTime(0.0001, settings.startTime + settings.attackSeconds + settings.decaySeconds);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(masterGain);
    var sendLevel = audioContext.createGain();
    sendLevel.gain.value = settings.reverbLevel === undefined ? 0.3 : settings.reverbLevel;
    envelope.connect(sendLevel);
    sendLevel.connect(reverbSend);
    source.start(settings.startTime);
    source.stop(settings.startTime + settings.attackSeconds + settings.decaySeconds + 0.05);
  }

  // A technology: a small bell with inharmonic partials. A dark technology (options.darkness, 0 to 1) is a lower,
  // muffled bell from the ominous scale, with a tritone and a minor second inside it and a low hum under it.
  function technology(horizontalPosition, delaySeconds, options) {
    if (!ready()) return;
    var startTime = audioContext.currentTime + (delaySeconds || 0);
    var darkness = clampUnit(options && options.darkness || 0);
    // A good technology: its good chord, a little quieter than an event's, with the bell softened to its attack.
    var isGoodTechnology = options && options.impact <= -1;
    if (isGoodTechnology) goodChord(options.impact, horizontalPosition, startTime + 0.04, TECHNOLOGY_CHORD_LEVEL);
    if (darkness < 0.3) {
      var frequency = frequencyAt(horizontalPosition, 523.25, 2);
      voice({ startTime: startTime, frequency: frequency, attackSeconds: 0.004, decaySeconds: 1.7, peakLevel: isGoodTechnology ? 0.06 : 0.13, reverbLevel: 0.55 });
      voice({ startTime: startTime, frequency: frequency * 2.76, attackSeconds: 0.002, decaySeconds: 0.6, peakLevel: 0.045, reverbLevel: 0.5 });
      voice({ startTime: startTime, frequency: frequency * 5.4, attackSeconds: 0.002, decaySeconds: 0.22, peakLevel: 0.02, reverbLevel: 0.4 });
      return;
    }
    var darkFrequency = darkFrequencyAt(horizontalPosition, 261.63, 2) * Math.pow(2, -darkness);
    voice({ startTime: startTime, frequency: darkFrequency, waveform: "triangle", lowpassFrequency: 900 - 400 * darkness, attackSeconds: 0.006, decaySeconds: 2.2 + darkness, peakLevel: 0.07, reverbLevel: 0.65 });
    voice({ startTime: startTime, frequency: darkFrequency * Math.SQRT2, attackSeconds: 0.004, decaySeconds: 1.1, peakLevel: 0.04 * darkness + 0.02, reverbLevel: 0.6 });
    voice({ startTime: startTime + 0.02, frequency: darkFrequency * Math.pow(2, 1 / 12), attackSeconds: 0.01, decaySeconds: 0.9, peakLevel: 0.03 * darkness, reverbLevel: 0.6 });
    voice({ startTime: startTime, frequency: darkFrequency / 2, attackSeconds: 0.12, decaySeconds: 2.4 + darkness, peakLevel: 0.1 * darkness, reverbLevel: 0.5 });
    var technologyImpact = options && options.impact !== undefined ? options.impact : (darkness >= 0.95 ? 3 : darkness >= 0.7 ? 2 : 1);
    if (technologyImpact >= 1) darkChord(technologyImpact, horizontalPosition, startTime + 0.04, TECHNOLOGY_CHORD_LEVEL);
  }

  // A dark event's notes come from an ominous scale (semitones above the root) instead of the bright pentatonic.
  var DARK_STEPS = [0, 1, 3, 7, 8];
  var URGENT_PULSE_SECONDS = 0.095;
  // A technology's chord against an event's (events are the louder).
  var TECHNOLOGY_CHORD_LEVEL = 0.8;
  function darkFrequencyAt(horizontalPosition, baseFrequency, octaveCount) {
    var stepCount = DARK_STEPS.length * octaveCount;
    var stepIndex = Math.round(clampUnit(horizontalPosition) * (stepCount - 1));
    var semitones = Math.floor(stepIndex / DARK_STEPS.length) * 12 + DARK_STEPS[stepIndex % DARK_STEPS.length];
    return baseFrequency * Math.pow(2, semitones / 12);
  }

  // An event: a wooden knock. New events add a fifth; the point where a history diverges adds a tritone.
  // The darker the event (options.darkness, 0 to 1), the lower and rougher the knock: an ominous scale, a filtered
  // sawtooth, a low drone, a rumble, a minor second rubbing against it. A catastrophe is then mourned (below).
  function event(horizontalPosition, options, delaySeconds) {
    if (!ready()) return;
    var startTime = audioContext.currentTime + (delaySeconds || 0);
    var darkness = clampUnit(options && options.darkness || 0);
    // Harmful (impact 1 of 3) and worse sound dark.
    var isDark = darkness >= 0.3;
    // Up to an octave lower as the darkness grows.
    var frequency = (isDark ? darkFrequencyAt(horizontalPosition, 196, 2) : frequencyAt(horizontalPosition, 196, 2)) * Math.pow(2, -darkness);
    var impact = options && options.impact !== undefined ? options.impact : (darkness >= 0.95 ? 3 : darkness >= 0.7 ? 2 : darkness >= 0.3 ? 1 : 0);
    // A good or bad event is heard by its chord (its colour); the knock is then only a soft attack.
    var knockLevel = impact === 0 ? 0.24 : 0.09;
    voice({ startTime: startTime, frequency: frequency, waveform: "triangle", attackSeconds: 0.004, decaySeconds: 0.9 + 0.9 * darkness, peakLevel: knockLevel, reverbLevel: 0.35 + 0.25 * darkness });
    voice({ startTime: startTime, frequency: frequency * 4, attackSeconds: 0.002, decaySeconds: 0.1, peakLevel: 0.05 * (1 - darkness), reverbLevel: 0.2 });
    noise({ startTime: startTime, filterFrequency: 2200 - 1500 * darkness, attackSeconds: 0.002, decaySeconds: 0.035, peakLevel: 0.05, reverbLevel: 0.15 });
    if (impact >= 1) darkChord(impact, horizontalPosition, startTime, 1);
    if (impact <= -1) goodChord(impact, horizontalPosition, startTime + 0.05, 1);
    if (options && options.isNew) {
      // A fifth; on a dark event, a minor third.
      voice({ startTime: startTime + 0.09, frequency: frequency * (isDark ? Math.pow(2, 3 / 12) : 1.5), waveform: "triangle", attackSeconds: 0.004, decaySeconds: 0.8, peakLevel: 0.11, reverbLevel: 0.45 });
    }
    // An urgent event: quick staccato pulses on a rubbing semitone, like an alarm; the more urgent, the more pulses.
    var urgency = clampUnit(options && options.urgency || 0);
    if (urgency >= 0.4) {
      var pulseCount = 3 + Math.round(urgency * 4);
      var pulseFrequency = frequency;
      while (pulseFrequency < 600) pulseFrequency *= 2;
      for (var pulseIndex = 0; pulseIndex < pulseCount; pulseIndex++) {
        voice({
          startTime: startTime + 0.08 + pulseIndex * URGENT_PULSE_SECONDS, frequency: pulseFrequency * (pulseIndex % 2 ? Math.pow(2, 1 / 12) : 1),
          waveform: "square", lowpassFrequency: 2200, attackSeconds: 0.003, decaySeconds: 0.07, peakLevel: 0.045 + 0.03 * urgency, reverbLevel: 0.15,
        });
      }
      noise({ startTime: startTime, filterType: "highpass", filterFrequency: 3000, attackSeconds: 0.002, decaySeconds: 0.05, peakLevel: 0.05 * urgency, reverbLevel: 0.1 });
    }
    if (options && options.isCatastrophe) mourning(frequency, startTime + 0.35);
    if (options && options.isDivergence) {
      voice({ startTime: startTime + 0.02, frequency: frequency * Math.SQRT2, attackSeconds: 0.05, decaySeconds: 1.6, peakLevel: 0.1, reverbLevel: 0.6 });
      voice({ startTime: startTime, frequency: frequency / 2, attackSeconds: 0.02, decaySeconds: 1.4, peakLevel: 0.14, reverbLevel: 0.4 });
    }
  }

  // Mourning, for a catastrophe, with no melody: a deep bell tolls three times on one pitch, while a low, unresolved
  // cloud (a root, a minor second, a tritone, a minor ninth) swells slowly, sinks a little and fades over about seven
  // seconds, with a faint hollow wind under it. Nothing moves from note to note; it only grows and dies.
  var TOLL_INTERVAL_SECONDS = 1.7;
  var MOURNING_CLOUD_SEMITONES = [0, 1, 6, 13];
  var MOURNING_SWELL_SECONDS = 1.8;
  var MOURNING_FADE_SECONDS = 5.5;
  function mourning(rootFrequency, startTime) {
    var cloudRoot = rootFrequency;
    while (cloudRoot < 90) cloudRoot *= 2;
    while (cloudRoot > 180) cloudRoot /= 2;
    var bellFrequency = cloudRoot / 2;
    for (var tollIndex = 0; tollIndex < 3; tollIndex++) {
      var tollTime = startTime + tollIndex * TOLL_INTERVAL_SECONDS;
      voice({ startTime: tollTime, frequency: bellFrequency, attackSeconds: 0.006, decaySeconds: 4.2, peakLevel: 0.22, reverbLevel: 0.8 });
      voice({ startTime: tollTime, frequency: bellFrequency * 2.4, attackSeconds: 0.004, decaySeconds: 2.4, peakLevel: 0.05, reverbLevel: 0.75 });
      voice({ startTime: tollTime, frequency: bellFrequency * 5.95, attackSeconds: 0.003, decaySeconds: 1, peakLevel: 0.018, reverbLevel: 0.6 });
    }
    MOURNING_CLOUD_SEMITONES.forEach(function (semitones, noteIndex) {
      var cloudFrequency = cloudRoot * Math.pow(2, semitones / 12);
      [-7, 7].forEach(function (detuneCents) {
        voice({
          startTime: startTime + 0.2, frequency: cloudFrequency, endFrequency: cloudFrequency * 0.94, detuneCents: detuneCents, waveform: "triangle",
          lowpassFrequency: 700, attackSeconds: MOURNING_SWELL_SECONDS, decaySeconds: MOURNING_FADE_SECONDS, peakLevel: 0.045 - noteIndex * 0.006, reverbLevel: 0.85,
        });
      });
    });
    noise({ startTime: startTime + 0.3, filterType: "bandpass", filterFrequency: 380, attackSeconds: MOURNING_SWELL_SECONDS, decaySeconds: MOURNING_FADE_SECONDS, peakLevel: 0.06, reverbLevel: 0.8 });
  }

  // China's decision at the fork: a low drum with a faint gong.
  function decision(delaySeconds) {
    if (!ready()) return;
    var startTime = audioContext.currentTime + (delaySeconds || 0);
    voice({ startTime: startTime, frequency: 140, endFrequency: 52, attackSeconds: 0.005, decaySeconds: 0.9, peakLevel: 0.5, reverbLevel: 0.3 });
    noise({ startTime: startTime, filterType: "lowpass", filterFrequency: 420, attackSeconds: 0.003, decaySeconds: 0.22, peakLevel: 0.12 });
    voice({ startTime: startTime, frequency: 235, attackSeconds: 0.08, decaySeconds: 2.4, peakLevel: 0.04, reverbLevel: 0.7 });
  }

  var ENDING_CHORDS = {
    silicon_ascendancy: { frequencies: [523.25, 783.99, 1174.66, 1567.98], waveform: "sine", attackSeconds: 0.6, decaySeconds: 4.2, peakLevel: 0.07 },
    corporate_dominion: { frequencies: [261.63, 329.63, 392.0, 493.88], waveform: "sawtooth", lowpassFrequency: 1400, attackSeconds: 0.35, decaySeconds: 3.4, peakLevel: 0.05 },
    time: { frequencies: [261.63, 349.23, 392.0, 523.25], waveform: "triangle", attackSeconds: 0.8, decaySeconds: 4.0, peakLevel: 0.07 },
    panopticon_peace: { frequencies: [130.81, 185.0, 261.63, 370.0], waveform: "sine", attackSeconds: 0.9, decaySeconds: 4.4, peakLevel: 0.08 },
    butlerian_accord: { frequencies: [196.0, 246.94, 293.66, 392.0], waveform: "triangle", attackSeconds: 0.5, decaySeconds: 4.0, peakLevel: 0.08 },
    great_collapse: { frequencies: [65.41, 69.3, 98.0, 103.83], waveform: "sawtooth", lowpassFrequency: 500, attackSeconds: 0.25, decaySeconds: 4.6, peakLevel: 0.09, rumble: true },
    ousted: { frequencies: [220.0, 261.63, 329.63], waveform: "triangle", attackSeconds: 0.3, decaySeconds: 3.0, peakLevel: 0.08, falling: true },
  };

  // An ending: a chord of its own, swelling and dying away.
  function ending(endingKey, delaySeconds) {
    if (!ready()) return;
    var chord = ENDING_CHORDS[endingKey] || ENDING_CHORDS.time;
    var startTime = audioContext.currentTime + (delaySeconds || 0);
    chord.frequencies.forEach(function (frequency, noteIndex) {
      voice({
        startTime: startTime + noteIndex * 0.05, frequency: frequency, endFrequency: chord.falling ? frequency * 0.75 : undefined,
        waveform: chord.waveform, lowpassFrequency: chord.lowpassFrequency,
        attackSeconds: chord.attackSeconds, decaySeconds: chord.decaySeconds, peakLevel: chord.peakLevel, reverbLevel: 0.7,
      });
    });
    if (chord.rumble) noise({ startTime: startTime, filterType: "lowpass", filterFrequency: 160, attackSeconds: 0.6, decaySeconds: 4.0, peakLevel: 0.35, reverbLevel: 0.5 });
  }

  function setEnabled(isEnabled) {
    enabled = isEnabled;
    try { localStorage.setItem(STORAGE_KEY, isEnabled ? "on" : "off"); } catch (storageError) { /* the choice lasts this visit only */ }
    if (isEnabled) unlock();
    else if (audioContext && audioContext.state === "running") audioContext.suspend();
  }

  window.HistorySound = {
    unlock: unlock,
    isEnabled: function () { return enabled; },
    setEnabled: setEnabled,
    technology: technology,
    event: event,
    // The sound lab: one chord in one timbre, the timbre in use, and choosing it.
    previewChord: function (family, impact) { if (ready()) darkChord(impact, 0.5, audioContext.currentTime + 0.02, 1, family); },
    previewDread: function (darkness) { if (ready()) dread(110, audioContext.currentTime + 0.02, darkness, 1.4 + 2.2 * darkness); },
    chordFamilies: Object.keys(CHORD_FAMILIES),
    previewGood: function (family, impact) { if (ready()) goodChord(impact, 0.5, audioContext.currentTime + 0.02, 1, family); },
    goodFamily: function () { return goodFamily; },
    setGoodFamily: function (family) {
      if (!GOOD_FAMILIES[family]) return;
      goodFamily = family;
      try { localStorage.setItem(GOOD_FAMILY_STORAGE_KEY, family); } catch (storageError) { /* kept for this visit only */ }
    },
    chordFamily: function () { return chordFamily; },
    setChordFamily: function (family) {
      if (!CHORD_FAMILIES[family]) return;
      chordFamily = family;
      try { localStorage.setItem(CHORD_FAMILY_STORAGE_KEY, family); } catch (storageError) { /* kept for this visit only */ }
    },
    mourning: function (rootFrequency, delaySeconds) { if (ready()) mourning(rootFrequency, audioContext.currentTime + (delaySeconds || 0)); },
    decision: decision,
    ending: ending,
  };
})();
