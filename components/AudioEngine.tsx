import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

const audioHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <script>
    let audioCtx = null;
    
    // --- Shruti State ---
    let shrutiOscillators = [];
    let shrutiGains = [];
    let shrutiMasterGain = null;
    let isShrutiPlaying = false;
    let currentRootFreq = 293.66; // Default to D
    
    // --- Metronome State ---
    let metroNextNoteTime = 0;
    let metroCurrentBeat = 0;
    let metroLookahead = 25.0; 
    let metroScheduleAheadTime = 0.1; 
    let metroBpm = 60;
    let metroCycles = 0;
    let metroTalaBeats = 8;
    let metroSubdivisions = 1;
    let metroIsPlaying = false;
    let metroTimerID = null;
    let metroSound = 'tick';
    
    // --- Lesson State ---
    const NOTE_RATIOS = {
      's': 1.0, 'r': 1.1225, 'g': 1.2599, 'm': 1.3348, 
      'p': 1.4983, 'd': 1.6818, 'n': 1.8877, 'sa': 2.0
    };
    let lessonMasterGain = null;
    let keyboardOsc = null;
    let keyboardGain = null;

    function initAudio() {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        
        shrutiMasterGain = audioCtx.createGain();
        shrutiMasterGain.gain.value = 0;
        shrutiMasterGain.connect(audioCtx.destination);
        
        lessonMasterGain = audioCtx.createGain();
        lessonMasterGain.gain.value = 0.8;
        lessonMasterGain.connect(audioCtx.destination);
      }
    }

    // ===== Shruti Engine =====
    const SHRUTI_RATIOS = {
      'Sa': 1.0, 'Pa': 1.4983, 'Ma': 1.3348, 'n2': 1.8877, 'g2': 1.2599
    };

    function startShruti(rootFreq, octave, companionNotes, volume, style) {
      initAudio();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      
      stopShrutiCore();
      
      currentRootFreq = rootFreq;
      isShrutiPlaying = true;
      shrutiMasterGain.gain.setValueAtTime(0, audioCtx.currentTime);
      shrutiMasterGain.gain.linearRampToValueAtTime(volume, audioCtx.currentTime + 1.5);

      let baseFreq = rootFreq;
      if (octave === 'low') baseFreq /= 2;
      if (octave === 'high') baseFreq *= 2;

      let notesToPlay = ['Sa'];
      if (companionNotes.Pa) notesToPlay.push('Pa');
      if (companionNotes.Ma) notesToPlay.push('Ma');
      if (companionNotes.Ni) notesToPlay.push('n2');
      if (companionNotes.Ga) notesToPlay.push('g2');

      notesToPlay.forEach((note, index) => {
        let freq = baseFreq * SHRUTI_RATIOS[note];
        
        let osc = audioCtx.createOscillator();
        let oscGain = audioCtx.createGain();
        
        if (style === 'harmonium') osc.type = 'sawtooth';
        else if (style === 'flute') osc.type = 'sine';
        else if (style === 'tanpura') osc.type = 'triangle';
        else osc.type = 'sine';
        
        osc.frequency.value = freq;
        
        if (style === 'tanpura' || style === 'harmonium') {
          let osc2 = audioCtx.createOscillator();
          osc2.type = osc.type;
          osc2.frequency.value = freq * 1.002;
          osc2.connect(oscGain);
          osc2.start();
          shrutiOscillators.push(osc2);
        }

        let lfo = audioCtx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.2 + (index * 0.05);
        let lfoGain = audioCtx.createGain();
        lfoGain.gain.value = 0.2;
        lfo.connect(lfoGain);
        lfoGain.connect(oscGain.gain);
        lfo.start();
        shrutiOscillators.push(lfo);

        oscGain.gain.value = 0.6 / notesToPlay.length;
        osc.connect(oscGain);
        oscGain.connect(shrutiMasterGain);
        osc.start();
        
        shrutiOscillators.push(osc);
        shrutiGains.push(oscGain);
      });
    }

    function stopShrutiCore() {
      shrutiOscillators.forEach(o => o.stop());
      shrutiOscillators = [];
      shrutiGains.forEach(g => g.disconnect());
      shrutiGains = [];
    }

    function stopShruti() {
      if (!isShrutiPlaying) return;
      isShrutiPlaying = false;
      if (shrutiMasterGain) {
        shrutiMasterGain.gain.setValueAtTime(shrutiMasterGain.gain.value, audioCtx.currentTime);
        shrutiMasterGain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 1.5);
        setTimeout(() => stopShrutiCore(), 1600);
      }
    }
    
    function setShrutiVolume(volume) {
      if (shrutiMasterGain && isShrutiPlaying) {
        shrutiMasterGain.gain.linearRampToValueAtTime(volume, audioCtx.currentTime + 0.1);
      }
    }

    // ===== Lesson Engine =====
    function ensureKeyboardOsc() {
      if (keyboardOsc) return;
      const now = audioCtx.currentTime;
      keyboardOsc = audioCtx.createOscillator();
      keyboardGain = audioCtx.createGain();
      keyboardOsc.type = 'sine';
      keyboardGain.gain.setValueAtTime(0.5, now);
      keyboardOsc.connect(keyboardGain);
      keyboardGain.connect(lessonMasterGain);
      keyboardOsc.start(now);
    }
    
    function stopKeyboardOsc() {
      if (keyboardOsc) {
        const now = audioCtx.currentTime;
        keyboardGain.gain.linearRampToValueAtTime(0.0001, now + 0.05);
        keyboardOsc.stop(now + 0.06);
        keyboardOsc = null;
        keyboardGain = null;
      }
    }

    function playLessonNote(noteName, durationSec, instrument, isLast) {
      initAudio();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      
      let ratio = NOTE_RATIOS[noteName];
      if (!ratio) return;
      let freq = currentRootFreq * ratio;
      let now = audioCtx.currentTime;

      if (instrument === 'keyboard') {
        ensureKeyboardOsc();
        keyboardOsc.frequency.cancelScheduledValues(now);
        keyboardOsc.frequency.setValueAtTime(freq, now);
        if (isLast) {
          setTimeout(() => stopKeyboardOsc(), durationSec * 1000);
        }
        return;
      } else {
        stopKeyboardOsc();
      }

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = (instrument === 'piano') ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.6, now + 0.01);
      gain.gain.linearRampToValueAtTime(0.4, now + durationSec * 0.7);
      gain.gain.linearRampToValueAtTime(0.0001, now + durationSec);
      
      osc.connect(gain);
      gain.connect(lessonMasterGain);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    }

    // ===== Metronome Engine =====
    function nextNote() {
      const secondsPerBeat = 60.0 / metroBpm;
      metroNextNoteTime += secondsPerBeat / metroSubdivisions;
      metroCurrentBeat++;
      if (metroCurrentBeat >= metroTalaBeats * metroSubdivisions) {
        metroCurrentBeat = 0;
        metroCycles++;
      }
    }

    function playClick(time, isAccent, isSubdivision) {
      let osc = audioCtx.createOscillator();
      let gain = audioCtx.createGain();
      
      if (metroSound === 'tick') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(isAccent ? 1200 : (isSubdivision ? 600 : 800), time);
        gain.gain.setValueAtTime(1, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
      } else if (metroSound === 'wood') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(isAccent ? 800 : (isSubdivision ? 300 : 400), time);
        gain.gain.setValueAtTime(1, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
      } else if (metroSound === 'bell') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(isAccent ? 2000 : (isSubdivision ? 1000 : 1500), time);
        gain.gain.setValueAtTime(0.5, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);
      } else {
        osc.type = 'square';
        osc.frequency.setValueAtTime(isAccent ? 300 : (isSubdivision ? 150 : 200), time);
        gain.gain.setValueAtTime(0.5, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
      }

      if (metroSound !== 'silence') {
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(time);
        osc.stop(time + 0.5);
      }
    }

    function scheduler() {
      while (metroNextNoteTime < audioCtx.currentTime + metroScheduleAheadTime) {
        let isSub = (metroCurrentBeat % metroSubdivisions) !== 0;
        let isAccent = (metroCurrentBeat === 0);
        
        playClick(metroNextNoteTime, isAccent, isSub);
        
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'metro_beat',
          beat: Math.floor(metroCurrentBeat / metroSubdivisions),
          isSubdivision: isSub,
          cycles: metroCycles
        }));

        nextNote();
      }
      metroTimerID = setTimeout(scheduler, metroLookahead);
    }

    function startMetronome(bpm, beats, subdivisions, sound) {
      initAudio();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      
      metroBpm = bpm;
      metroTalaBeats = beats;
      metroSubdivisions = subdivisions;
      metroSound = sound;
      
      if (!metroIsPlaying) {
        metroIsPlaying = true;
        metroCurrentBeat = 0;
        metroCycles = 0;
        metroNextNoteTime = audioCtx.currentTime + 0.05;
        scheduler();
      }
    }

    function stopMetronome() {
      metroIsPlaying = false;
      clearTimeout(metroTimerID);
    }

    function updateMetronome(bpm) {
      metroBpm = bpm;
    }

    // ===== Message Handler =====
    document.addEventListener("message", function(event) {
      try {
        const msg = JSON.parse(event.data);
        if (msg.cmd === 'shruti_start') startShruti(msg.rootFreq, msg.octave, msg.companionNotes, msg.volume, msg.style);
        else if (msg.cmd === 'shruti_stop') stopShruti();
        else if (msg.cmd === 'shruti_volume') setShrutiVolume(msg.volume);
        else if (msg.cmd === 'shruti_update_root') currentRootFreq = msg.rootFreq;
        else if (msg.cmd === 'metro_start') startMetronome(msg.bpm, msg.beats, msg.subdivisions, msg.sound);
        else if (msg.cmd === 'metro_stop') stopMetronome();
        else if (msg.cmd === 'metro_update') updateMetronome(msg.bpm);
        else if (msg.cmd === 'lesson_play_note') playLessonNote(msg.note, msg.duration, msg.instrument, msg.isLast);
        else if (msg.cmd === 'lesson_stop') stopKeyboardOsc();
      } catch(e) {}
    });
    window.addEventListener("message", function(event) {
      try {
        const msg = JSON.parse(event.data);
        if (msg.cmd === 'shruti_start') startShruti(msg.rootFreq, msg.octave, msg.companionNotes, msg.volume, msg.style);
        else if (msg.cmd === 'shruti_stop') stopShruti();
        else if (msg.cmd === 'shruti_volume') setShrutiVolume(msg.volume);
        else if (msg.cmd === 'shruti_update_root') currentRootFreq = msg.rootFreq;
        else if (msg.cmd === 'metro_start') startMetronome(msg.bpm, msg.beats, msg.subdivisions, msg.sound);
        else if (msg.cmd === 'metro_stop') stopMetronome();
        else if (msg.cmd === 'metro_update') updateMetronome(msg.bpm);
        else if (msg.cmd === 'lesson_play_note') playLessonNote(msg.note, msg.duration, msg.instrument, msg.isLast);
        else if (msg.cmd === 'lesson_stop') stopKeyboardOsc();
      } catch(e) {}
    });
  </script>
</head>
<body></body>
</html>
`;

export interface AudioEngineRef {
  startShruti: (rootFreq: number, octave: string, companionNotes: any, volume: number, style: string) => void;
  stopShruti: () => void;
  setShrutiVolume: (volume: number) => void;
  updateRootFreq: (freq: number) => void;
  startMetronome: (bpm: number, beats: number, subdivisions: number, sound: string) => void;
  stopMetronome: () => void;
  updateMetronome: (bpm: number) => void;
  playLessonNote: (note: string, durationSec: number, instrument: string, isLast: boolean) => void;
  stopLesson: () => void;
}

interface Props {
  onMetroBeat?: (beat: number, isSubdivision: boolean, cycles: number) => void;
}

export const AudioEngine = forwardRef<AudioEngineRef, Props>((props, ref) => {
  const webViewRef = useRef<WebView>(null);

  useImperativeHandle(ref, () => ({
    startShruti: (rootFreq, octave, companionNotes, volume, style) => {
      webViewRef.current?.injectJavaScript(`
        window.postMessage(JSON.stringify({
          cmd: 'shruti_start', rootFreq: ${rootFreq}, octave: '${octave}', companionNotes: ${JSON.stringify(companionNotes)}, volume: ${volume}, style: '${style}'
        }), '*'); true;
      `);
    },
    stopShruti: () => {
      webViewRef.current?.injectJavaScript(`window.postMessage(JSON.stringify({ cmd: 'shruti_stop' }), '*'); true;`);
    },
    setShrutiVolume: (volume) => {
      webViewRef.current?.injectJavaScript(`window.postMessage(JSON.stringify({ cmd: 'shruti_volume', volume: ${volume} }), '*'); true;`);
    },
    updateRootFreq: (freq) => {
      webViewRef.current?.injectJavaScript(`window.postMessage(JSON.stringify({ cmd: 'shruti_update_root', rootFreq: ${freq} }), '*'); true;`);
    },
    startMetronome: (bpm, beats, subdivisions, sound) => {
      webViewRef.current?.injectJavaScript(`
        window.postMessage(JSON.stringify({
          cmd: 'metro_start', bpm: ${bpm}, beats: ${beats}, subdivisions: ${subdivisions}, sound: '${sound}'
        }), '*'); true;
      `);
    },
    stopMetronome: () => {
      webViewRef.current?.injectJavaScript(`window.postMessage(JSON.stringify({ cmd: 'metro_stop' }), '*'); true;`);
    },
    updateMetronome: (bpm) => {
      webViewRef.current?.injectJavaScript(`window.postMessage(JSON.stringify({ cmd: 'metro_update', bpm: ${bpm} }), '*'); true;`);
    },
    playLessonNote: (note, durationSec, instrument, isLast) => {
      webViewRef.current?.injectJavaScript(`
        window.postMessage(JSON.stringify({
          cmd: 'lesson_play_note', note: '${note}', duration: ${durationSec}, instrument: '${instrument}', isLast: ${isLast}
        }), '*'); true;
      `);
    },
    stopLesson: () => {
      webViewRef.current?.injectJavaScript(`window.postMessage(JSON.stringify({ cmd: 'lesson_stop' }), '*'); true;`);
    }
  }));

  const handleMessage = (event: any) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'metro_beat') {
        props.onMetroBeat?.(msg.beat, msg.isSubdivision, msg.cycles);
      }
    } catch (e) {}
  };

  return (
    <View style={styles.hidden}>
      <WebView
        ref={webViewRef}
        source={{ html: audioHTML }}
        originWhitelist={['*']}
        onMessage={handleMessage}
        javaScriptEnabled={true}
        mediaPlaybackRequiresUserAction={false}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  hidden: { height: 0, width: 0, opacity: 0, position: 'absolute' }
});
