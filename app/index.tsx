import React, { useState, useRef, useEffect } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView, Dimensions, SafeAreaView, StatusBar, Platform } from 'react-native';
import { AudioEngine, AudioEngineRef } from '@/components/AudioEngine';
import { MaterialIcons, MaterialCommunityIcons, FontAwesome5, Feather, Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FREQS = [261.63, 277.18, 293.66, 311.13, 329.63, 349.23, 369.99, 392.00, 415.30, 440.00, 466.16, 493.88];

const LESSON_NOTES_DATA = {
  'Sarali Varusai': [
    ['s','r','g','m','p','d','n','sa','sa','n','d','p','m','g','r','s'],
    ['s','r','s','r','s','r','g','m','s','r','g','m','p','d','n','sa','sa','n','sa','n','sa','n','d','p','sa','n','d','p','m','g','r','s'],
    ['s','r','g','s','r','g','s','r','s','r','g','m','p','d','n','sa','sa','n','d','sa','n','d','sa','n','sa','n','d','p','m','g','r','s'],
    ['s','r','g','m','s','r','g','m','s','r','g','m','p','d','n','sa','sa','n','d','p','sa','n','d','p','sa','n','d','p','m','g','r','s'],
    ['s','r','g','m','p_2','s','r','s','r','g','m','p','d','n','sa','sa','n','d','p','m_2','sa','n','sa','n','d','p','m','g','r','s'],
    ['s','r','g','m','p','d','s','r','s','r','g','m','p','d','n','sa','sa','n','d','p','m','g','sa','n','sa','n','d','p','m','g','r','s'],
    ['s','r','g','m','p','d','n_2','s','r','g','m','p','d','n','sa','sa','n','d','p','m','g','r_2','sa','n','d','p','m','g','r','s']
  ],
  'Jandai Varusai': [
    ['s','s','r','r','g','g','m','m','p','p','d','d','n','n','sa','sa','sa','sa','n','n','d','d','p','p','m','m','g','g','r','r','s','s'],
    ['s','s','r_2','s','s','r_2','s','r','s','s','r','r','g','g','m','m','r','r','g_2','r','r','g_2','r','g','r','r','g','g','m','m','p','p'],
    ['s','r','g','m','p','d','n','sa','s','r','g','m','p','d','n','sa']
  ],
  'Sarali Malai': [
    ['s','r','s','r','s','r','g','m','s','r','g','s','r','g','s','r','s','r','g','m','s','r','g','m','s','r','g','m','p_2','s','r','s','r','g','m','p','d','s','r','s','r','g','m','p','d','n_2','s','r','g','m','p','m','g','r','s']
  ],
  'new Varusai': [['s','n']]
};

export default function TuneMateDashboard() {
  const audioRef = useRef<AudioEngineRef>(null);

  // Layout State
  const [activeTab, setActiveTab] = useState('Sruthi/Metronome');
  const [bottomTab, setBottomTab] = useState('Home');
  const { width } = Dimensions.get('window');
  const isDesktop = width >= 768;

  // Shruti & Metro State
  const [shrutiPlaying, setShrutiPlaying] = useState(false);
  const [metroPlaying, setMetroPlaying] = useState(false);
  const [rootIndex, setRootIndex] = useState(1); // C#
  const [bpm, setBpm] = useState(140);

  // Lesson Practice State
  const [progress, setProgress] = useState<Record<string, boolean>>({});
  const [history, setHistory] = useState<{name: string, ts: string}[]>([]);
  const [expandedCategory, setExpandedCategory] = useState<string | null>('Sarali Varusai');
  const [currentLesson, setCurrentLesson] = useState<{cat: string, idx: number, notes: string[]}|null>(null);
  
  const [lessonPlaying, setLessonPlaying] = useState(false);
  const [playingNoteIndex, setPlayingNoteIndex] = useState(0);
  const [lessonBpm, setLessonBpm] = useState(60);
  const [proMode, setProMode] = useState(false);
  
  const playbackRef = useRef<any>(null);
  const proModeStateRef = useRef<{cat: string, lessonIdx: number, speedIdx: number, repeatCount: number} | null>(null);

  useEffect(() => {
    loadUserData();
  }, []);

  useEffect(() => {
    // Keep Shruti perfectly synced when root changes
    const rootFreq = FREQS[rootIndex];
    audioRef.current?.updateRootFreq(rootFreq);
    if (shrutiPlaying) {
      audioRef.current?.startShruti(rootFreq, 'medium', {Pa: true}, 0.5, 'tanpura');
    }
  }, [rootIndex, shrutiPlaying]);

  const loadUserData = async () => {
    try {
      const p = await AsyncStorage.getItem('swar_progress');
      if (p) setProgress(JSON.parse(p));
      const h = await AsyncStorage.getItem('swar_history');
      if (h) setHistory(JSON.parse(h));
    } catch(e) {}
  };

  const saveProgress = async (newP: any) => {
    setProgress(newP);
    await AsyncStorage.setItem('swar_progress', JSON.stringify(newP));
  };
  
  const addHistory = async (lessonName: string) => {
    const newH = [{name: lessonName, ts: new Date().toISOString()}, ...history].slice(0, 300);
    setHistory(newH);
    await AsyncStorage.setItem('swar_history', JSON.stringify(newH));
  };

  const toggleShruti = () => {
    if (shrutiPlaying) audioRef.current?.stopShruti();
    else setShrutiPlaying(true);
    setShrutiPlaying(!shrutiPlaying);
  };

  const toggleMetronome = () => {
    if (metroPlaying) audioRef.current?.stopMetronome();
    else audioRef.current?.startMetronome(bpm, 4, 1, 'wood');
    setMetroPlaying(!metroPlaying);
  };

  const handleBpmChange = (delta: number) => {
    const newBpm = Math.max(30, Math.min(300, bpm + delta));
    setBpm(newBpm);
    if (metroPlaying) audioRef.current?.updateMetronome(newBpm);
  };

  // --- Lesson Playback Engine ---
  const parseNote = (n: string) => {
    const parts = n.split('_');
    return { note: parts[0], mult: parts.length > 1 ? parseFloat(parts[1]) || 1 : 1 };
  };

  const playLessonSequence = (startIndex: number, currentBpm: number, isProSequence = false) => {
    if (!currentLesson) return;
    if (startIndex >= currentLesson.notes.length) {
      if (isProSequence) handleProModeNext();
      else {
        setLessonPlaying(false);
        setPlayingNoteIndex(0);
        audioRef.current?.stopLesson();
      }
      return;
    }
    
    setPlayingNoteIndex(startIndex);
    const { note, mult } = parseNote(currentLesson.notes[startIndex]);
    const durMs = (60000 / currentBpm) * mult;
    const isLast = startIndex === currentLesson.notes.length - 1;
    
    audioRef.current?.playLessonNote(note, durMs / 1000, 'sine', isLast);
    
    playbackRef.current = setTimeout(() => {
      playLessonSequence(startIndex + 1, currentBpm, isProSequence);
    }, durMs);
  };

  const stopLessonPlayback = () => {
    if (playbackRef.current) clearTimeout(playbackRef.current);
    audioRef.current?.stopLesson();
    setLessonPlaying(false);
    setProMode(false);
    proModeStateRef.current = null;
    setPlayingNoteIndex(0);
  };

  const startLessonPlayback = () => {
    if (!currentLesson) return;
    stopLessonPlayback();
    setLessonPlaying(true);
    playLessonSequence(playingNoteIndex, lessonBpm, false);
  };

  const selectLesson = (cat: string, idx: number) => {
    stopLessonPlayback();
    setCurrentLesson({ cat, idx, notes: (LESSON_NOTES_DATA as any)[cat][idx] });
    addHistory(`${cat} L${idx+1}`);
  };

  const PRO_SPEEDS = [{bpm: 60, repeats: 1}, {bpm: 120, repeats: 2}, {bpm: 240, repeats: 4}];
  
  const startProMode = () => {
    if (!currentLesson) return;
    stopLessonPlayback();
    setProMode(true);
    setLessonPlaying(true);
    proModeStateRef.current = { cat: currentLesson.cat, lessonIdx: currentLesson.idx, speedIdx: 0, repeatCount: 0 };
    playLessonSequence(0, PRO_SPEEDS[0].bpm, true);
  };

  const handleProModeNext = () => {
    const state = proModeStateRef.current;
    if (!state) return;
    let { cat, lessonIdx, speedIdx, repeatCount } = state;
    repeatCount++;
    if (repeatCount >= PRO_SPEEDS[speedIdx].repeats) { repeatCount = 0; speedIdx++; }
    if (speedIdx >= PRO_SPEEDS.length) {
      speedIdx = 0; repeatCount = 0; lessonIdx++;
      if (lessonIdx >= (LESSON_NOTES_DATA as any)[cat].length) { stopLessonPlayback(); return; }
      setCurrentLesson({ cat, idx: lessonIdx, notes: (LESSON_NOTES_DATA as any)[cat][lessonIdx] });
      addHistory(`${cat} L${lessonIdx+1}`);
    }
    proModeStateRef.current = { cat, lessonIdx, speedIdx, repeatCount };
    setLessonBpm(PRO_SPEEDS[speedIdx].bpm);
    setTimeout(() => { if (proMode) playLessonSequence(0, PRO_SPEEDS[speedIdx].bpm, true); }, 500);
  };

  // Switch views cleanly based on user intent
  const isPracticeView = activeTab === 'Practice' || bottomTab === 'Practice';

  const renderDashboard = () => (
    <>
      <ScrollView horizontal={!isDesktop} showsHorizontalScrollIndicator={false} contentContainerStyle={isDesktop ? styles.cardsRowDesktop : styles.cardsRowMobile} style={styles.horizontalScroll}>
        
        {/* Sruthi Box Card */}
        <View style={[styles.card, isDesktop && { flex: 1 }]}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="waveform" size={20} color="#88D4B8" />
            <Text style={styles.cardTitle}>Sruthi Box</Text>
          </View>
          <View style={styles.pitchContainer}>
            <Text style={styles.pitchText}>{NOTES[rootIndex]}</Text>
            <Text style={styles.pitchSubText}>4</Text>
            <Text style={styles.pitchLabel}>Pitch</Text>
          </View>
          
          <View style={styles.volumeRow}>
            <Text style={styles.volText}>Volume</Text>
            <View style={styles.sliderTrack}>
              <View style={styles.sliderFill} />
              <View style={styles.sliderThumb} />
            </View>
            <Feather name="volume-2" size={16} color="#666" />
          </View>

          <TouchableOpacity style={styles.playBtnMint} onPress={toggleShruti}>
            <MaterialIcons name={shrutiPlaying ? "pause" : "play-arrow"} size={40} color="#FFF" />
          </TouchableOpacity>

          <Text style={styles.favTitle}>Favorite Sruthis</Text>
          <View style={styles.favPills}>
            {['C', 'C#', 'D', 'D#', 'E'].map((n) => (
              <TouchableOpacity key={n} style={[styles.pill, NOTES[rootIndex] === n && styles.pillActiveMint]} onPress={() => setRootIndex(NOTES.indexOf(n))}>
                <Text style={[styles.pillText, NOTES[rootIndex] === n && styles.pillTextActive]}>{n}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Metronome Card */}
        <View style={[styles.card, isDesktop && { flex: 1 }]}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="metronome" size={20} color="#4A78A8" />
            <Text style={styles.cardTitle}>Metronome</Text>
          </View>
          <View style={styles.bpmContainer}>
            <Text style={styles.bpmText}>{bpm}</Text>
            <Text style={styles.bpmLabel}>BPM</Text>
          </View>

          <View style={styles.metroControls}>
            <TouchableOpacity style={styles.roundBtn} onPress={() => handleBpmChange(-1)}><Text style={styles.roundBtnText}>-</Text></TouchableOpacity>
            <View style={styles.timeSigBox}>
              <Text style={styles.timeSigText}>4/4</Text>
              <Feather name="chevron-down" size={14} color="#333" />
            </View>
            <TouchableOpacity style={styles.roundBtn} onPress={() => handleBpmChange(1)}><Text style={styles.roundBtnText}>+</Text></TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.playBtnBlue} onPress={toggleMetronome}>
            <MaterialIcons name={metroPlaying ? "pause" : "play-arrow"} size={40} color="#FFF" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.tapTempoBtn}>
            <MaterialCommunityIcons name="gesture-tap" size={18} color="#666" />
            <Text style={styles.tapTempoText}>Tap Tempo</Text>
          </TouchableOpacity>
        </View>

        {/* Practice Stats Card */}
        <View style={[styles.card, isDesktop && { flex: 1 }]}>
          <View style={styles.cardHeader}>
            <Feather name="target" size={20} color="#4A78A8" />
            <Text style={styles.cardTitle}>Practice</Text>
          </View>

          <View style={styles.circleProgressContainer}>
            <View style={styles.circleOuter}>
              <View style={styles.circleInner}>
                <Text style={styles.circleText}>45</Text>
                <Text style={styles.circleLabel}>min</Text>
              </View>
            </View>
          </View>
          <Text style={styles.todayText}>Today's Practice</Text>

          <View style={styles.statsRow}>
            <View style={styles.statMiniBox}>
              <View style={styles.statIconRow}>
                <FontAwesome5 name="fire" size={12} color="#4A78A8" />
                <Text style={styles.statMiniVal}>7</Text>
              </View>
              <Text style={styles.statMiniLbl}>Day Streak</Text>
            </View>
            <View style={styles.statMiniBox}>
              <View style={styles.statIconRow}>
                <Feather name="clock" size={12} color="#4A78A8" />
                <Text style={styles.statMiniVal}>12h</Text>
              </View>
              <Text style={styles.statMiniLbl}>This Week</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.viewHistoryBtn} onPress={() => { setActiveTab('Practice'); setBottomTab('Practice'); }}>
            <Text style={styles.viewHistoryText}>Go To Practice</Text>
            <Feather name="chevron-right" size={16} color="#333" />
          </TouchableOpacity>
        </View>

      </ScrollView>

      {/* Pagination dots (mobile only) */}
      {!isDesktop && (
        <View style={styles.pagination}>
          <View style={styles.dotActive} />
          <Text style={styles.pageText}>Page 1 of 3</Text>
          <View style={styles.dotInactive} />
          <View style={styles.dotInactive} />
        </View>
      )}

      {/* Practice Modes Section */}
      <View style={styles.sectionHeader}>
        <FontAwesome5 name="star-of-life" size={10} color="#C4B79A" />
        <Text style={styles.sectionTitle}>Practice Modes</Text>
        <FontAwesome5 name="star-of-life" size={10} color="#C4B79A" />
      </View>

      <View style={isDesktop ? styles.modesRowDesktop : styles.modesRowMobile}>
        {/* Online Mode */}
        <View style={[styles.modeCard, styles.modeOnline, isDesktop && {flex: 1}]}>
          <View style={styles.modeCardHeader}>
            <Feather name="globe" size={24} color="#4A7E68" />
            <Text style={styles.modeTitleOnline}>Practice Online</Text>
          </View>
          <Text style={styles.modeSubtitleOnline}>Practice together.{'\n'}Learn together.</Text>
          <View style={styles.featureList}>
            <View style={styles.featureItem}><Feather name="check-circle" size={14} color="#4A7E68"/><Text style={styles.featureTextOnline}>Join live sessions</Text></View>
            <View style={styles.featureItem}><Feather name="check-circle" size={14} color="#4A7E68"/><Text style={styles.featureTextOnline}>Teacher guidance</Text></View>
            <View style={styles.featureItem}><Feather name="check-circle" size={14} color="#4A7E68"/><Text style={styles.featureTextOnline}>Community practice</Text></View>
          </View>
          <TouchableOpacity style={styles.exploreBtn}>
            <Text style={styles.exploreBtnText}>Explore Online</Text>
            <Feather name="chevrons-right" size={16} color="#4A7E68" />
          </TouchableOpacity>
        </View>

        {/* Offline Mode */}
        <View style={[styles.modeCard, styles.modeOffline, isDesktop && {flex: 1}]}>
          <View style={styles.modeCardHeader}>
            <Feather name="headphones" size={24} color="#E0B880" />
            <Text style={styles.modeTitleOffline}>Practice Offline</Text>
          </View>
          <Text style={styles.modeSubtitleOffline}>Your practice,{'\n'}Your space.</Text>
          <View style={styles.featureList}>
            <View style={styles.featureItem}><Feather name="check-circle" size={14} color="#E0B880"/><Text style={styles.featureTextOffline}>Personal practice</Text></View>
            <View style={styles.featureItem}><Feather name="check-circle" size={14} color="#E0B880"/><Text style={styles.featureTextOffline}>Saved routines</Text></View>
            <View style={styles.featureItem}><Feather name="check-circle" size={14} color="#E0B880"/><Text style={styles.featureTextOffline}>No internet required</Text></View>
          </View>
          <TouchableOpacity style={styles.startBtn} onPress={() => { setActiveTab('Practice'); setBottomTab('Practice'); }}>
            <Text style={styles.startBtnText}>Start Offline Player</Text>
            <Feather name="chevron-right" size={16} color="#E0B880" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Quick Tools Section */}
      <View style={styles.sectionHeader}>
        <FontAwesome5 name="star-of-life" size={10} color="#C4B79A" />
        <Text style={styles.sectionTitle}>Quick Tools</Text>
        <FontAwesome5 name="star-of-life" size={10} color="#C4B79A" />
      </View>

      <View style={styles.toolsGrid}>
        <TouchableOpacity style={styles.toolCard}><MaterialCommunityIcons name="guitar-acoustic" size={32} color="#88D4B8" /><Text style={styles.toolText}>Sruthi</Text></TouchableOpacity>
        <TouchableOpacity style={styles.toolCard}><MaterialCommunityIcons name="metronome" size={32} color="#A39683" /><Text style={styles.toolText}>Metronome</Text></TouchableOpacity>
        <TouchableOpacity style={styles.toolCard}><Ionicons name="speedometer-outline" size={32} color="#4A78A8" /><Text style={styles.toolText}>BPM Trainer</Text></TouchableOpacity>
        <TouchableOpacity style={styles.toolCard}><MaterialCommunityIcons name="circle-slice-8" size={32} color="#A39683" /><Text style={styles.toolText}>Tala Counter</Text></TouchableOpacity>
        <TouchableOpacity style={styles.toolCard}><Feather name="mic" size={32} color="#A39683" /><Text style={styles.toolText}>Recording</Text></TouchableOpacity>
        <TouchableOpacity style={styles.toolCard}><Feather name="music" size={32} color="#A39683" /><Text style={styles.toolText}>Notes</Text></TouchableOpacity>
        <TouchableOpacity style={styles.toolCard}><Feather name="calendar" size={32} color="#4A78A8" /><Text style={styles.toolText}>Practice Log</Text></TouchableOpacity>
        <TouchableOpacity style={styles.toolCard}><Feather name="settings" size={32} color="#A39683" /><Text style={styles.toolText}>Settings</Text></TouchableOpacity>
      </View>
    </>
  );

  const renderPracticeScreen = () => (
    <View style={styles.practiceContainer}>
      <Text style={styles.practiceScreenTitle}>Classical Music Practice</Text>
      
      {/* Active Lesson Player */}
      <View style={styles.playerCard}>
        <Text style={styles.playerTitle}>{currentLesson ? `${currentLesson.cat} - Lesson ${currentLesson.idx + 1}` : 'Select a lesson below to start'}</Text>
        
        <View style={styles.sequenceBox}>
          {currentLesson ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{alignItems:'center'}}>
              {currentLesson.notes.map((n, i) => {
                const { note, mult } = parseNote(n);
                const isCur = i === playingNoteIndex;
                return (
                  <View key={i} style={[styles.notePill, mult===2 && {minWidth:44}, mult===3 && {minWidth:64}, mult===0.5 && {minWidth:24, paddingVertical:4}, isCur && styles.notePillActive]}>
                    <Text style={[styles.noteText, isCur && styles.noteTextActive]}>{note}</Text>
                  </View>
                );
              })}
            </ScrollView>
          ) : <Text style={styles.emptyText}>No lesson selected</Text>}
        </View>

        <View style={styles.playerControls}>
          <TouchableOpacity style={[styles.ctrlBtn, lessonPlaying && !proMode && styles.ctrlBtnActive]} onPress={lessonPlaying ? stopLessonPlayback : startLessonPlayback} disabled={!currentLesson}>
            <Feather name={lessonPlaying && !proMode ? "pause" : "play"} size={20} color={lessonPlaying && !proMode ? "#FFF" : "#4A78A8"} />
            <Text style={[styles.ctrlBtnText, lessonPlaying && !proMode && {color: '#FFF'}]}>{lessonPlaying && !proMode ? 'Pause' : 'Play'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ctrlBtnStop} onPress={stopLessonPlayback} disabled={!currentLesson}>
            <Feather name="square" size={20} color="#FF3B30" />
            <Text style={styles.ctrlBtnTextStop}>Stop</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.ctrlBtnPro, proMode && styles.ctrlBtnProActive]} onPress={proMode ? stopLessonPlayback : startProMode} disabled={!currentLesson}>
            <MaterialIcons name="auto-awesome" size={20} color={proMode ? "#FFF" : "#E0B880"} />
            <Text style={[styles.ctrlBtnTextPro, proMode && {color: '#FFF'}]}>Pro Mode</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Lesson Library */}
      <Text style={styles.libraryTitle}>Lesson Library</Text>
      <View style={styles.libraryCard}>
        {Object.keys(LESSON_NOTES_DATA).map(cat => {
          const lessons = (LESSON_NOTES_DATA as any)[cat];
          const isExp = expandedCategory === cat;
          return (
            <View key={cat} style={styles.catContainer}>
              <TouchableOpacity style={styles.catHeader} onPress={() => setExpandedCategory(isExp ? null : cat)}>
                <Text style={styles.catTitle}>{cat}</Text>
                <Feather name={isExp ? "chevron-up" : "chevron-down"} size={20} color="#666" />
              </TouchableOpacity>
              {isExp && (
                <View style={styles.catBody}>
                  {lessons.map((_:any, i:number) => {
                    const isDone = !!progress[`${cat}|${i}`];
                    return (
                      <TouchableOpacity key={i} style={[styles.lessonRow, isDone && {opacity: 0.7}]} onPress={() => selectLesson(cat, i)}>
                        <TouchableOpacity onPress={(e) => { e.stopPropagation(); saveProgress({...progress, [`${cat}|${i}`]: !isDone}); }}>
                          <MaterialIcons name={isDone ? "check-circle" : "radio-button-unchecked"} size={24} color={isDone ? "#88D4B8" : "#CCC"} />
                        </TouchableOpacity>
                        <Text style={styles.lessonText}>Lesson {i+1}</Text>
                        {isDone && <View style={styles.doneChip}><Text style={styles.doneChipText}>Completed</Text></View>}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          );
        })}
      </View>

    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FAFAFA" />
      <AudioEngine ref={audioRef} />

      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity><Feather name="menu" size={28} color="#333" /></TouchableOpacity>
        <Text style={styles.headerTitle}>TuneMate</Text>
        <TouchableOpacity>
          <Feather name="bell" size={24} color="#333" />
          <View style={styles.bellDot} />
        </TouchableOpacity>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={isDesktop ? styles.desktopScroll : styles.mobileScroll} showsVerticalScrollIndicator={false}>
        
        {/* Segmented Control */}
        <View style={styles.segmentedControl}>
          {['Sruthi/Metronome', 'Practice', 'Connect'].map((tab) => (
            <TouchableOpacity key={tab} style={[styles.segmentBtn, activeTab === tab && styles.segmentBtnActive]} onPress={() => { setActiveTab(tab); setBottomTab(tab === 'Practice' ? 'Practice' : 'Home'); }}>
              <Text style={[styles.segmentText, activeTab === tab && styles.segmentTextActive]}>{tab}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Dynamic View Logic */}
        {isPracticeView ? renderPracticeScreen() : renderDashboard()}

      </ScrollView>

      {/* Bottom Tab Bar */}
      <View style={styles.bottomBar}>
        {[
          {name: 'Home', icon: 'home', lib: Feather},
          {name: 'Practice', icon: 'music', lib: Feather},
          {name: 'Tools', icon: 'grid', lib: Feather},
          {name: 'Progress', icon: 'bar-chart-2', lib: Feather},
          {name: 'Profile', icon: 'user', lib: Feather}
        ].map((tab) => {
          const IconComp = tab.lib;
          const isActive = bottomTab === tab.name || (tab.name === 'Home' && !isPracticeView) || (tab.name === 'Practice' && isPracticeView);
          return (
            <TouchableOpacity key={tab.name} style={styles.bottomTabBtn} onPress={() => { setBottomTab(tab.name); setActiveTab(tab.name === 'Practice' ? 'Practice' : 'Sruthi/Metronome'); }}>
              <IconComp name={tab.icon} size={24} color={isActive ? '#88D4B8' : '#A39683'} />
              <Text style={[styles.bottomTabText, isActive && styles.bottomTabTextActive]}>{tab.name}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  
  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
  headerTitle: { fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', fontSize: 24, fontWeight: '600', color: '#1A1A1A' },
  bellDot: { position: 'absolute', top: 0, right: 0, width: 8, height: 8, borderRadius: 4, backgroundColor: '#88D4B8' },
  
  // Layout
  mobileScroll: { paddingBottom: 100 },
  desktopScroll: { paddingBottom: 100, maxWidth: 1200, alignSelf: 'center', width: '100%', paddingHorizontal: 24 },
  
  // Segmented Control
  segmentedControl: { flexDirection: 'row', backgroundColor: '#F0F0F0', borderRadius: 24, marginHorizontal: 20, padding: 4, marginBottom: 24 },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 20, alignItems: 'center' },
  segmentBtnActive: { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  segmentText: { color: '#666', fontSize: 14, fontWeight: '500' },
  segmentTextActive: { color: '#1A1A1A', fontWeight: '600' },

  // Practice Screen Styles
  practiceContainer: { paddingHorizontal: 20, paddingBottom: 40 },
  practiceScreenTitle: { fontSize: 22, fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', color: '#1A1A1A', marginBottom: 20 },
  playerCard: { backgroundColor: '#FFF', borderRadius: 20, padding: 20, shadowColor: '#000', shadowOffset: {width:0, height:4}, shadowOpacity: 0.05, shadowRadius: 10, elevation: 3, marginBottom: 30 },
  playerTitle: { fontSize: 16, fontWeight: '600', color: '#333', marginBottom: 16 },
  sequenceBox: { backgroundColor: '#F8F9FA', borderRadius: 12, padding: 16, minHeight: 80, justifyContent: 'center', borderWidth: 1, borderColor: '#F0F0F0', marginBottom: 20 },
  emptyText: { color: '#999', fontStyle: 'italic', textAlign: 'center' },
  notePill: { backgroundColor: '#FFF', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, marginRight: 8, shadowColor: '#000', shadowOffset: {width:0,height:1}, shadowOpacity: 0.05, shadowRadius: 2, elevation: 1 },
  notePillActive: { backgroundColor: '#4A78A8' },
  noteText: { fontSize: 16, fontWeight: '600', color: '#1A1A1A' },
  noteTextActive: { color: '#FFF' },
  playerControls: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  ctrlBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0F4F8', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, gap: 6 },
  ctrlBtnActive: { backgroundColor: '#4A78A8' },
  ctrlBtnText: { color: '#4A78A8', fontWeight: '600' },
  ctrlBtnStop: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF0F0', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, gap: 6 },
  ctrlBtnTextStop: { color: '#FF3B30', fontWeight: '600' },
  ctrlBtnPro: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FCF8F2', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, gap: 6 },
  ctrlBtnProActive: { backgroundColor: '#E0B880' },
  ctrlBtnTextPro: { color: '#E0B880', fontWeight: '600' },

  libraryTitle: { fontSize: 20, fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', color: '#1A1A1A', marginBottom: 16 },
  libraryCard: { backgroundColor: '#FFF', borderRadius: 20, shadowColor: '#000', shadowOffset: {width:0, height:4}, shadowOpacity: 0.05, shadowRadius: 10, elevation: 3, overflow: 'hidden' },
  catContainer: { borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  catHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 20, alignItems: 'center', backgroundColor: '#FFF' },
  catTitle: { fontSize: 16, fontWeight: '600', color: '#1A1A1A' },
  catBody: { backgroundColor: '#F8F9FA', paddingBottom: 10 },
  lessonRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  lessonText: { fontSize: 15, color: '#333', marginLeft: 12, flex: 1, fontWeight: '500' },
  doneChip: { backgroundColor: '#E6F5EE', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  doneChipText: { color: '#4A7E68', fontSize: 12, fontWeight: '600' },

  // Top Cards (Dashboard)
  horizontalScroll: { paddingLeft: 20, marginBottom: 16 },
  cardsRowMobile: { paddingRight: 40, gap: 16 },
  cardsRowDesktop: { paddingRight: 20, gap: 20, flexWrap: 'wrap', flexDirection: 'row', width: '100%' },
  
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, width: 280, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 4, borderWidth: 1, borderColor: '#F0F0F0' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 20, alignSelf: 'flex-start' },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#1A1A1A' },
  
  // Sruthi Box Specifics
  pitchContainer: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 16 },
  pitchText: { fontSize: 56, fontWeight: '300', color: '#1A1A1A', letterSpacing: -2 },
  pitchSubText: { fontSize: 24, fontWeight: '400', color: '#1A1A1A', marginLeft: 4 },
  pitchLabel: { fontSize: 14, color: '#666', marginLeft: 12 },
  volumeRow: { flexDirection: 'row', alignItems: 'center', width: '100%', marginBottom: 24, paddingHorizontal: 10 },
  volText: { fontSize: 12, color: '#666', position: 'absolute', top: -18, left: 10 },
  sliderTrack: { flex: 1, height: 4, backgroundColor: '#E0E0E0', borderRadius: 2, marginHorizontal: 12, justifyContent: 'center' },
  sliderFill: { width: '60%', height: '100%', backgroundColor: '#88D4B8', borderRadius: 2 },
  sliderThumb: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#88D4B8', position: 'absolute', left: '60%', marginLeft: -8 },
  playBtnMint: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#88D4B8', justifyContent: 'center', alignItems: 'center', marginBottom: 24, shadowColor: '#88D4B8', shadowOffset: {width:0, height:8}, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  favTitle: { fontSize: 12, color: '#666', marginBottom: 12, alignSelf: 'flex-start' },
  favPills: { flexDirection: 'row', gap: 8 },
  pill: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: '#E0E0E0', justifyContent: 'center', alignItems: 'center' },
  pillActiveMint: { backgroundColor: '#E6F5EE', borderColor: '#88D4B8' },
  pillText: { fontSize: 14, color: '#666' },
  pillTextActive: { color: '#4A7E68', fontWeight: '600' },

  // Metronome Specifics
  bpmContainer: { alignItems: 'center', marginBottom: 20 },
  bpmText: { fontSize: 64, fontWeight: '300', color: '#1A1A1A', letterSpacing: -2 },
  bpmLabel: { fontSize: 14, color: '#666', marginTop: -8 },
  metroControls: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 24 },
  roundBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#F5F5F7', justifyContent: 'center', alignItems: 'center' },
  roundBtnText: { fontSize: 18, color: '#333' },
  timeSigBox: { backgroundColor: '#F5F5F7', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 4 },
  timeSigText: { fontSize: 16, fontWeight: '500', color: '#333' },
  playBtnBlue: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#4A78A8', justifyContent: 'center', alignItems: 'center', marginBottom: 24, shadowColor: '#4A78A8', shadowOffset: {width:0, height:8}, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8 },
  tapTempoBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F5F5F7', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, gap: 8 },
  tapTempoText: { fontSize: 14, color: '#333', fontWeight: '500' },

  // Practice Card Specifics
  circleProgressContainer: { alignItems: 'center', marginVertical: 10 },
  circleOuter: { width: 120, height: 120, borderRadius: 60, borderWidth: 4, borderColor: '#4A78A8', borderLeftColor: '#E0E0E0', justifyContent: 'center', alignItems: 'center' },
  circleInner: { alignItems: 'center' },
  circleText: { fontSize: 36, fontWeight: '300', color: '#1A1A1A' },
  circleLabel: { fontSize: 14, color: '#666' },
  todayText: { fontSize: 14, color: '#666', marginBottom: 20 },
  statsRow: { flexDirection: 'row', gap: 12, width: '100%', marginBottom: 16 },
  statMiniBox: { flex: 1, backgroundColor: '#F8F9FA', padding: 12, borderRadius: 12 },
  statIconRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  statMiniVal: { fontSize: 16, fontWeight: '600', color: '#1A1A1A' },
  statMiniLbl: { fontSize: 12, color: '#666' },
  viewHistoryBtn: { flexDirection: 'row', width: '100%', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F8F9FA', padding: 14, borderRadius: 12 },
  viewHistoryText: { fontSize: 14, fontWeight: '500', color: '#333' },

  // Pagination
  pagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 24 },
  dotActive: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#666' },
  dotInactive: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#CCC' },
  pageText: { fontSize: 14, color: '#666', marginHorizontal: 4 },

  // Section Headers
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 16, marginTop: 16 },
  sectionTitle: { fontSize: 18, fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', color: '#1A1A1A' },

  // Practice Modes
  modesRowMobile: { paddingHorizontal: 20, gap: 16, marginBottom: 24 },
  modesRowDesktop: { flexDirection: 'row', paddingHorizontal: 20, gap: 20, marginBottom: 24 },
  modeCard: { borderRadius: 20, padding: 24, minHeight: 220 },
  modeOnline: { backgroundColor: '#D9F2E6' }, // Mint tint
  modeOffline: { backgroundColor: '#2C2519' }, // Dark gold tint
  modeCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  modeTitleOnline: { fontSize: 18, color: '#1A1A1A', fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif' },
  modeSubtitleOnline: { fontSize: 14, color: '#333', marginBottom: 16, lineHeight: 20 },
  featureList: { gap: 8, marginBottom: 20 },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  featureTextOnline: { fontSize: 13, color: '#333' },
  exploreBtn: { backgroundColor: '#AEE2C8', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8 },
  exploreBtnText: { color: '#1A1A1A', fontSize: 14, fontWeight: '500' },

  modeTitleOffline: { fontSize: 18, color: '#F0E6D2', fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif' },
  modeSubtitleOffline: { fontSize: 14, color: '#D0C6B2', marginBottom: 16, lineHeight: 20 },
  featureTextOffline: { fontSize: 13, color: '#D0C6B2' },
  startBtn: { borderWidth: 1, borderColor: '#E0B880', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8 },
  startBtnText: { color: '#E0B880', fontSize: 14, fontWeight: '500' },

  // Quick Tools Grid
  toolsGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 15, gap: 10, marginBottom: 40 },
  toolCard: { width: '22%', minWidth: 80, backgroundColor: '#FFFFFF', paddingVertical: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: {width:0, height:2}, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2, marginBottom: 10 },
  toolText: { fontSize: 11, color: '#333', marginTop: 12, textAlign: 'center', fontWeight: '500' },

  // Bottom Bar
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#FFFFFF', flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#F0F0F0', paddingBottom: Platform.OS === 'ios' ? 24 : 12 },
  bottomTabBtn: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  bottomTabText: { fontSize: 11, color: '#A39683' },
  bottomTabTextActive: { color: '#88D4B8', fontWeight: '600' }
});
