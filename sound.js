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
    if (settings.endFrequency) oscillator.frequency.exponentialRampToValueAtTime(settings.endFrequency, startTime + settings.attackSeconds + settings.decaySeconds * 0.6);
    var envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.linearRampToValueAtTime(settings.peakLevel, startTime + settings.attackSeconds);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + settings.attackSeconds + settings.decaySeconds);
    var lastNode = oscillator;
    if (settings.lowpassFrequency) {
      var filter = audioContext.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = settings.lowpassFrequency;
      oscillator.connect(filter);
      lastNode = filter;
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
    if (darkness < 0.35) {
      var frequency = frequencyAt(horizontalPosition, 523.25, 2);
      voice({ startTime: startTime, frequency: frequency, attackSeconds: 0.004, decaySeconds: 1.7, peakLevel: 0.13, reverbLevel: 0.55 });
      voice({ startTime: startTime, frequency: frequency * 2.76, attackSeconds: 0.002, decaySeconds: 0.6, peakLevel: 0.045, reverbLevel: 0.5 });
      voice({ startTime: startTime, frequency: frequency * 5.4, attackSeconds: 0.002, decaySeconds: 0.22, peakLevel: 0.02, reverbLevel: 0.4 });
      return;
    }
    var darkFrequency = darkFrequencyAt(horizontalPosition, 261.63, 2) * Math.pow(2, -darkness);
    voice({ startTime: startTime, frequency: darkFrequency, waveform: "triangle", lowpassFrequency: 900 - 400 * darkness, attackSeconds: 0.006, decaySeconds: 2.2 + darkness, peakLevel: 0.15, reverbLevel: 0.65 });
    voice({ startTime: startTime, frequency: darkFrequency * Math.SQRT2, attackSeconds: 0.004, decaySeconds: 1.1, peakLevel: 0.04 * darkness + 0.02, reverbLevel: 0.6 });
    voice({ startTime: startTime + 0.02, frequency: darkFrequency * Math.pow(2, 1 / 12), attackSeconds: 0.01, decaySeconds: 0.9, peakLevel: 0.03 * darkness, reverbLevel: 0.6 });
    voice({ startTime: startTime, frequency: darkFrequency / 2, attackSeconds: 0.12, decaySeconds: 2.4 + darkness, peakLevel: 0.1 * darkness, reverbLevel: 0.5 });
  }

  // A dark event's notes come from an ominous scale (semitones above the root) instead of the bright pentatonic.
  var DARK_STEPS = [0, 1, 3, 7, 8];
  var URGENT_PULSE_SECONDS = 0.095;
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
    var isDark = darkness >= 0.35;
    // Up to an octave lower as the darkness grows.
    var frequency = (isDark ? darkFrequencyAt(horizontalPosition, 196, 2) : frequencyAt(horizontalPosition, 196, 2)) * Math.pow(2, -darkness);
    voice({ startTime: startTime, frequency: frequency, waveform: "triangle", attackSeconds: 0.004, decaySeconds: 0.9 + 0.9 * darkness, peakLevel: 0.24, reverbLevel: 0.35 + 0.25 * darkness });
    voice({ startTime: startTime, frequency: frequency * 4, attackSeconds: 0.002, decaySeconds: 0.1, peakLevel: 0.05 * (1 - darkness), reverbLevel: 0.2 });
    noise({ startTime: startTime, filterFrequency: 2200 - 1500 * darkness, attackSeconds: 0.002, decaySeconds: 0.035, peakLevel: 0.05, reverbLevel: 0.15 });
    if (isDark) {
      voice({ startTime: startTime, frequency: frequency, waveform: "sawtooth", lowpassFrequency: 260 + 300 * (1 - darkness), attackSeconds: 0.02, decaySeconds: 1.2 + 1.4 * darkness, peakLevel: 0.08 * darkness, reverbLevel: 0.5 });
      voice({ startTime: startTime + 0.03, frequency: frequency / 2, attackSeconds: 0.08, decaySeconds: 1.6 + 1.6 * darkness, peakLevel: 0.16 * darkness, reverbLevel: 0.55 });
      noise({ startTime: startTime, filterType: "lowpass", filterFrequency: 170, attackSeconds: 0.05, decaySeconds: 0.8 + 1.0 * darkness, peakLevel: 0.22 * darkness, reverbLevel: 0.4 });
    }
    if (darkness >= 0.6) {
      voice({ startTime: startTime + 0.06, frequency: frequency * Math.pow(2, 1 / 12), waveform: "triangle", attackSeconds: 0.03, decaySeconds: 1.3, peakLevel: 0.05 * darkness, reverbLevel: 0.6 });
    }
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

  // Mourning, for a catastrophe: a slow bell tolls three times, low, while a lament falls step by step in minor
  // (the descending tetrachord of the old laments), long and soft, held in a long reverb. About seven seconds.
  var LAMENT_SEMITONES = [0, -2, -4, -5, -7];
  var TOLL_INTERVAL_SECONDS = 1.6;
  var LAMENT_NOTE_SECONDS = 0.9;
  function mourning(rootFrequency, startTime) {
    // Keep the lament in a singing register whatever the event's own pitch.
    var lamentRoot = rootFrequency;
    while (lamentRoot < 220) lamentRoot *= 2;
    while (lamentRoot > 440) lamentRoot /= 2;
    var bellFrequency = lamentRoot / 4;
    for (var tollIndex = 0; tollIndex < 3; tollIndex++) {
      var tollTime = startTime + tollIndex * TOLL_INTERVAL_SECONDS;
      voice({ startTime: tollTime, frequency: bellFrequency, attackSeconds: 0.006, decaySeconds: 3.8, peakLevel: 0.2, reverbLevel: 0.75 });
      voice({ startTime: tollTime, frequency: bellFrequency * 2.4, attackSeconds: 0.004, decaySeconds: 2.2, peakLevel: 0.05, reverbLevel: 0.7 });
      voice({ startTime: tollTime, frequency: bellFrequency * 5.95, attackSeconds: 0.003, decaySeconds: 0.9, peakLevel: 0.018, reverbLevel: 0.6 });
    }
    LAMENT_SEMITONES.forEach(function (semitones, noteIndex) {
      var noteTime = startTime + 0.5 + noteIndex * LAMENT_NOTE_SECONDS;
      var noteFrequency = lamentRoot * Math.pow(2, semitones / 12);
      voice({ startTime: noteTime, frequency: noteFrequency, waveform: "triangle", lowpassFrequency: 1200, attackSeconds: 0.25, decaySeconds: 2.6, peakLevel: 0.07, reverbLevel: 0.85 });
      voice({ startTime: noteTime, frequency: noteFrequency / 2, attackSeconds: 0.3, decaySeconds: 2.4, peakLevel: 0.04, reverbLevel: 0.8 });
    });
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
    mourning: function (rootFrequency, delaySeconds) { if (ready()) mourning(rootFrequency, audioContext.currentTime + (delaySeconds || 0)); },
    decision: decision,
    ending: ending,
  };
})();
