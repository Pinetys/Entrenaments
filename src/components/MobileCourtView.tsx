import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  ChevronLeft, 
  ChevronRight, 
  Clipboard, 
  Zap, 
  Users, 
  NotebookText, 
  AlertOctagon,
  Volume2,
  Megaphone,
  Expand,
  Minimize,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  BookOpen,
  Calendar,
  Smartphone,
  Star,
  Clock,
  Filter,
  Moon,
  Activity,
  Gauge,
  Save,
  RefreshCw,
  Cloud,
  CalendarDays,
  Sun,
  Lock,
  Unlock,
  FileText
} from 'lucide-react';
import { Drill, TrainingSession, BoardState, SessionCompletion } from '../types';
import TacticalBoard from './TacticalBoard';
import { getEnhancedSessionDrills } from './SessionPlanner';
import PerformanceSummaryModal from './PerformanceSummaryModal';
import SimplifiedSessionPdfModal from './SimplifiedSessionPdfModal';
import NoSleep from 'nosleep.js';

let sharedAudioCtx: AudioContext | null = null;
function getSharedAudioContext(): AudioContext | null {
  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtxClass) return null;
      sharedAudioCtx = new AudioCtxClass();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch (e) {
    return null;
  }
}
const NOOP_CHANGE = () => {};
const EMPTY_BOARD_STATE: BoardState = { paths: [], pins: [] };

interface TacticalBoardContainerProps {
  currentBS: BoardState;
  isFullscreenBoard: boolean;
  activeBoardStates: BoardState[];
  activeBoardIndex: number;
  setActiveBoardIndex: (idx: number) => void;
  setIsFullscreenBoard: (val: boolean) => void;
  isUltraLightMode?: boolean;
}

const TacticalBoardContainer = React.memo(
  function TacticalBoardContainer({
    currentBS,
    isFullscreenBoard,
    activeBoardStates,
    activeBoardIndex,
    setActiveBoardIndex,
    setIsFullscreenBoard,
    isUltraLightMode
  }: TacticalBoardContainerProps) {
    return (
      <div
        className={`transition-all duration-300 ${
          isFullscreenBoard
            ? 'fixed inset-0 bg-slate-950 z-50 p-4 flex flex-col justify-center'
            : 'w-full'
        }`}
      >
        {isFullscreenBoard && activeBoardStates.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-4 self-center select-none no-scrollbar">
            {activeBoardStates.map((_, bIdx) => (
              <button
                key={bIdx}
                type="button"
                onClick={() => setActiveBoardIndex(bIdx)}
                className={`px-4 py-1.5 rounded text-xs font-black uppercase tracking-wider transition shrink-0 ${
                  activeBoardIndex === bIdx
                    ? 'bg-orange-500 text-white shadow'
                    : 'bg-slate-900 border border-slate-800 text-slate-350'
                }`}
              >
                Grafisme {bIdx + 1}
              </button>
            ))}
          </div>
        )}

        <TacticalBoard boardState={currentBS} onChange={NOOP_CHANGE} readOnly={!isFullscreenBoard} hideAnimation={isUltraLightMode} />

        {isFullscreenBoard && (
          <button
            id="btn-close-fullscreen-board"
            type="button"
            onClick={() => setIsFullscreenBoard(false)}
            className="mt-4 w-full py-2 bg-orange-600 text-white font-bold rounded-xl text-xs uppercase tracking-wider cursor-pointer active:scale-95 transition shrink-0"
          >
            Cerrar Pantalla Completa
          </button>
        )}
      </div>
    );
  },
  (prev, next) => {
    return (
      prev.isFullscreenBoard === next.isFullscreenBoard &&
      prev.activeBoardIndex === next.activeBoardIndex &&
      prev.currentBS === next.currentBS &&
      prev.activeBoardStates.length === next.activeBoardStates.length &&
      prev.isUltraLightMode === next.isUltraLightMode
    );
  }
);

interface MobileCourtViewProps {
  session: TrainingSession;
  allSessions?: Record<string, TrainingSession>;
  selectedSessionId?: string;
  drills: Drill[];
  onBackToPlanner: () => void;
  onPreviewDrill?: (drill: Drill) => void;
  isSharedMobile?: boolean;
  onUpdateSession?: (updatedSession: TrainingSession) => void;
  onSelectSessionId?: (sessionId: string) => void;
  onAddDrill?: (drill: Drill) => void;
  onAddDrillToSession?: (drillId: string, targetSessionId?: string, customNotes?: string) => void;
  onNavigateView?: (view: string) => void;
  favoriteDrillIds?: string[];
  onToggleFavorite?: (drillId: string) => void;
  completions?: SessionCompletion[];
  onToggleCompleteSession?: (sessionId: string) => void;
  activePlanId?: string;
  syncCode?: string;
  isLinked?: boolean;
  onOpenSync?: () => void;
  isSyncing?: boolean;
  lastSynced?: Date | null;
  onForceSaveSession?: () => void;
  selectedTeam?: 'junior_a' | 'senior';
  onSelectTeam?: (team: 'junior_a' | 'senior') => void;
}

export default function MobileCourtView({ 
  session, 
  allSessions,
  selectedSessionId,
  drills, 
  onBackToPlanner, 
  onPreviewDrill,
  isSharedMobile = false,
  onUpdateSession,
  onSelectSessionId,
  onAddDrill,
  onAddDrillToSession,
  onNavigateView,
  favoriteDrillIds = [],
  onToggleFavorite,
  completions = [],
  onToggleCompleteSession,
  activePlanId = 'plan-default',
  syncCode = '',
  isLinked = false,
  onOpenSync,
  isSyncing = false,
  lastSynced = null,
  onForceSaveSession,
  selectedTeam = 'junior_a',
  onSelectTeam
}: MobileCourtViewProps) {
  const [activeDrillIndex, setActiveDrillIndex] = useState(0);
  const [isFullscreenBoard, setIsFullscreenBoard] = useState(false);
  const [showSessionEditor, setShowSessionEditor] = useState(false);
  const [isMotionMode, setIsMotionMode] = useState(false);
  const [isUltraLightMode, setIsUltraLightMode] = useState(true);
  const [editorSearchText, setEditorSearchText] = useState('');
  const [addCategoryFilter, setAddCategoryFilter] = useState<'Tots' | 'Escalfament' | 'Atac' | 'Defensa'>('Tots');
  const [showSyncCallout, setShowSyncCallout] = useState(false);
  const [isIntensityExpanded, setIsIntensityExpanded] = useState(false);

  // Mobile Exercise Library Modal state
  const [showLibraryModal, setShowLibraryModal] = useState(false);
  const [librarySearchText, setLibrarySearchText] = useState('');
  const [libraryCatFilter, setLibraryCatFilter] = useState<string>('Tots');
  const [libraryNotes, setLibraryNotes] = useState<Record<string, string>>({});

  // Resumen de Rendimiento (Post-Entrenament) Modal state
  const [showPerformanceSummary, setShowPerformanceSummary] = useState(false);
  const [showSimplifiedPdfModal, setShowSimplifiedPdfModal] = useState(false);

  // Network connection status for completely offline Modo Pista support
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Timer states with background timestamp resilience
  const [timeLeft, setTimeLeft] = useState(0);
  const [sessionTimeLeft, setSessionTimeLeft] = useState(75 * 60); // 75 minutes of training remaining
  const [timerRunning, setTimerRunning] = useState(false);
  const [sessionTimerRunning, setSessionTimerRunning] = useState(false);
  const [showFinishedToast, setShowFinishedToast] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Screen Wake Lock API state to prevent mobile phone from locking / turning off screen during training
  const [keepScreenAwake, setKeepScreenAwake] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('basket_planner_keep_screen_awake');
      return saved !== null ? JSON.parse(saved) : true;
    } catch (e) {
      return true;
    }
  });
  const [isWakeLockActive, setIsWakeLockActive] = useState<boolean>(false);
  const [wakeLockSupported, setWakeLockSupported] = useState<boolean>(true);
  const wakeLockSentinelRef = useRef<any>(null);
  const noSleepRef = useRef<NoSleep | null>(null);

  // Universal NoSleep instance to prevent screen sleep across all mobile browsers (iOS & Android)
  useEffect(() => {
    try {
      noSleepRef.current = new NoSleep();
    } catch (e) {
      console.warn('NoSleep init:', e);
    }
    return () => {
      try {
        noSleepRef.current?.disable();
      } catch (e) {}
    };
  }, []);

  // Screen touch lock state to prevent accidental touches in pocket / on court
  const [isScreenLocked, setIsScreenLocked] = useState<boolean>(false);
  const [autoLockOnTimer, setAutoLockOnTimer] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('basket_planner_auto_lock_timer');
      return saved !== null ? JSON.parse(saved) : true;
    } catch (e) {
      return true;
    }
  });

  // Automatically lock screen when active exercise timer or 75' timer is running in court mode
  useEffect(() => {
    if ((timerRunning || sessionTimerRunning) && autoLockOnTimer) {
      setIsScreenLocked(true);
    }
  }, [timerRunning, sessionTimerRunning, autoLockOnTimer]);

  // Background screen lock resilient timestamp references
  const targetEndTimeRef = useRef<number | null>(null);
  const sessionTargetEndTimeRef = useRef<number | null>(null);
  const restTargetEndTimeRef = useRef<number | null>(null);
  const intensityStartTimeRef = useRef<number | null>(null);

  // Completed drills state in current session
  const [completedDrillIndices, setCompletedDrillIndices] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(`basket_planner_completed_drills_${session.id}`);
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // Save completed drills to local storage when changed
  useEffect(() => {
    try {
      localStorage.setItem(`basket_planner_completed_drills_${session.id}`, JSON.stringify(completedDrillIndices));
    } catch (e) {}
  }, [completedDrillIndices, session.id]);

  const toggleDrillCompleted = (index: number) => {
    setCompletedDrillIndices((prev) => {
      const exists = prev.includes(index);
      const updated = exists ? prev.filter(i => i !== index) : [...prev, index];
      if (!exists) {
        playNbaSneakerSqueak();
        triggerLocalToast(`✅ Exercici ${index + 1} completat!`);
      }
      return updated;
    });
  };

  // Rest timer states
  const [configuredRestTime, setConfiguredRestTime] = useState(60);
  const [restTimeLeft, setRestTimeLeft] = useState(60);
  const [restTimerRunning, setRestTimerRunning] = useState(false);
  const [showRestFinishedToast, setShowRestFinishedToast] = useState(false);

  // Active diagram navigation inside exercises
  const [activeBoardIndex, setActiveBoardIndex] = useState(0);

  // Intensity stopwatch and effort peak tracking states
  const [intensityElapsed, setIntensityElapsed] = useState(0);
  const [intensityTimerRunning, setIntensityTimerRunning] = useState(false);
  const [selectedIntensityLevel, setSelectedIntensityLevel] = useState<number>(3);
  const [intensityPeaks, setIntensityPeaks] = useState<Record<string, { peakTime: string; intensityLabel: string; level: number }>>({});
  const [toast, setToast] = useState<string | null>(null);

  const triggerLocalToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => prev === msg ? null : prev);
    }, 2500);
  };

  // Load registered intensity peaks on session change
  useEffect(() => {
    try {
      const stored = localStorage.getItem(`basket_planner_intensity_peaks_${session.id}`);
      if (stored) {
        setIntensityPeaks(JSON.parse(stored));
      } else {
        setIntensityPeaks({});
      }
    } catch (e) {
      console.warn("Failed to load intensity peaks from localStorage", e);
    }
    setIntensityElapsed(0);
    setIntensityTimerRunning(false);
  }, [session.id]);

  // Propagate main timer execution to intensity stopwatch automatically
  useEffect(() => {
    setIntensityTimerRunning(timerRunning);
  }, [timerRunning]);

  const handleMarkPeakEffort = () => {
    const peakTimeStr = formatTime(intensityElapsed);
    const labelMap: Record<number, string> = {
      1: 'Baix 🍃',
      2: 'Moderat 🟡',
      3: 'Alta Intensitat 🟠',
      4: 'Molt Alta (Llàctic) 🔴',
      5: 'Màxim Esforç (Pic) 💀'
    };
    
    const newPeak = {
      peakTime: peakTimeStr,
      intensityLabel: labelMap[selectedIntensityLevel] || 'Alta',
      level: selectedIntensityLevel
    };

    const updated = {
      ...intensityPeaks,
      [activeDrill.id]: newPeak
    };

    setIntensityPeaks(updated);
    localStorage.setItem(`basket_planner_intensity_peaks_${session.id}`, JSON.stringify(updated));
    triggerLocalToast(`🔥 Pic d'esforç registrat a les ${peakTimeStr}!`);
    playSynthesizedWhistle();
  };

  // Active training drill resolving with physical water breaks and active shooting loops
  const drillsInSession = useMemo(
    () => getEnhancedSessionDrills(session.drills, drills),
    [session.drills, drills]
  );

  // Safely clamp activeDrillIndex to ensure no index out of bounds crashes
  const safeActiveIndex = Math.min(Math.max(0, activeDrillIndex), Math.max(0, drillsInSession.length - 1));
  const activeDrill = drillsInSession[safeActiveIndex];

  // Sync intensity timers when transitioning between active drills
  useEffect(() => {
    setIntensityElapsed(0);
    setIntensityTimerRunning(timerRunning);
  }, [safeActiveIndex]);

  // Extract all available diagrams/phases for the active drill
  const activeDrillAny = activeDrill as any;
  const activeBoardStates: BoardState[] = useMemo(() => {
    if (!activeDrillAny) return [EMPTY_BOARD_STATE];
    return activeDrillAny.boardStates && activeDrillAny.boardStates.length > 0
      ? activeDrillAny.boardStates 
      : [activeDrillAny.boardState || EMPTY_BOARD_STATE];
  }, [activeDrillAny?.boardStates, activeDrillAny?.boardState]);

  // Safely clamp activeBoardIndex to activeBoardStates length
  const safeBoardIndex = Math.min(Math.max(0, activeBoardIndex), activeBoardStates.length - 1);
  const currentBS = useMemo(
    () => activeBoardStates[safeBoardIndex] || activeBoardStates[0] || EMPTY_BOARD_STATE,
    [activeBoardStates, safeBoardIndex]
  );

  // Reset phase slide view indicator whenever a new exercise layout loads
  useEffect(() => {
    setActiveBoardIndex(0);
  }, [safeActiveIndex]);

  // Sync index if length of active drills decreases
  useEffect(() => {
    if (activeDrillIndex >= drillsInSession.length && drillsInSession.length > 0) {
      setActiveDrillIndex(drillsInSession.length - 1);
    }
  }, [drillsInSession.length, activeDrillIndex]);

  // Clear stale target refs whenever a timer is paused or stopped so resuming computes accurately
  useEffect(() => {
    if (!sessionTimerRunning) {
      sessionTargetEndTimeRef.current = null;
    }
  }, [sessionTimerRunning]);

  useEffect(() => {
    if (!timerRunning) {
      targetEndTimeRef.current = null;
    }
  }, [timerRunning]);

  useEffect(() => {
    if (!restTimerRunning) {
      restTargetEndTimeRef.current = null;
    }
  }, [restTimerRunning]);

  // Reset session timer to clean 75 minutes when switching sessions
  useEffect(() => {
    setSessionTimerRunning(false);
    setTimerRunning(false);
    setRestTimerRunning(false);
    sessionTargetEndTimeRef.current = null;
    targetEndTimeRef.current = null;
    restTargetEndTimeRef.current = null;
    setSessionTimeLeft(75 * 60);
  }, [session.id]);

  // Sync Timer when active drill or active session changes (unless restored from localStorage)
  const prevSessionIdRef = useRef<string | null>(null);
  const prevActiveIndexRef = useRef<number | null>(null);

  useEffect(() => {
    const isSessionSwitch = prevSessionIdRef.current !== session.id;
    if (isSessionSwitch) {
      prevSessionIdRef.current = session.id;
      try {
        const saved = localStorage.getItem(`basket_planner_court_state_${session.id}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed.activeDrillIndex === 'number') {
            const clampedIdx = Math.min(Math.max(0, parsed.activeDrillIndex), Math.max(0, drillsInSession.length - 1));
            prevActiveIndexRef.current = clampedIdx;
            setActiveDrillIndex(clampedIdx);
            const restoredDrill = drillsInSession[clampedIdx];
            if (typeof parsed.timeLeft === 'number' && parsed.timeLeft > 0) {
              setTimeLeft(parsed.timeLeft);
            } else if (restoredDrill) {
              setTimeLeft(restoredDrill.duration * 60);
            } else {
              setTimeLeft(0);
            }
            const isRecent = parsed.updatedAt && (Date.now() - parsed.updatedAt < 30 * 60 * 1000);
            if (parsed.timerRunning && isRecent && typeof parsed.sessionTimeLeft === 'number' && parsed.sessionTimeLeft > 0 && parsed.sessionTimeLeft <= 75 * 60) {
              setSessionTimeLeft(parsed.sessionTimeLeft);
            } else {
              setSessionTimeLeft(75 * 60);
            }
            setShowFinishedToast(false);
            return;
          }
        }
      } catch (e) {}

      prevActiveIndexRef.current = 0;
      setActiveDrillIndex(0);
      const firstDrill = drillsInSession[0];
      setTimeLeft(firstDrill ? firstDrill.duration * 60 : 0);
      setShowFinishedToast(false);
      return;
    }

    if (prevActiveIndexRef.current !== safeActiveIndex) {
      prevActiveIndexRef.current = safeActiveIndex;
      // Requirement 1: Do NOT stop or pause running timer when navigating exercises!
      if (!timerRunning) {
        if (activeDrill) {
          setTimeLeft(activeDrill.duration * 60);
          setShowFinishedToast(false);
        }
      }
    }
  }, [session.id, safeActiveIndex, activeDrill?.id, drillsInSession.length]);

  // Persist court view progress to localStorage for offline keep-alive resilience
  const lastSavedRef = useRef<number>(0);
  const latestCourtStateRef = useRef({
    activeDrillIndex: 0,
    timeLeft: 0,
    sessionTimeLeft: 75 * 60,
    timerRunning: false
  });
  latestCourtStateRef.current = {
    activeDrillIndex: safeActiveIndex,
    timeLeft,
    sessionTimeLeft,
    timerRunning
  };

  useEffect(() => {
    if (!session?.id) return;
    const now = Date.now();
    // Throttle writes: only save when drill/running state changes, or throttled to max once every 10s
    if (timerRunning && now - lastSavedRef.current < 10000) {
      return;
    }
    lastSavedRef.current = now;
    try {
      const stateToPersist = {
        ...latestCourtStateRef.current,
        updatedAt: now
      };
      localStorage.setItem(`basket_planner_court_state_${session.id}`, JSON.stringify(stateToPersist));
    } catch (e) {}
  }, [session?.id, safeActiveIndex, timerRunning, timeLeft]);

  // 1. NBA Referee Whistle (Fox 40 Classic Pealess Whistle - Authentic NBA referee pitch & acoustic beat)
  const playSynthesizedWhistle = () => {
    try {
      const ctx = getSharedAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      
      // Dual high frequencies for acoustic trill (2850Hz & 3120Hz -> 270Hz beat frequency)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      
      // Amplitude modulation LFO for 30Hz air turbulence vibrato
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      
      const masterGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2980, now);
      filter.Q.setValueAtTime(3.5, now);
      
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(2850, now);
      osc2.frequency.setValueAtTime(3120, now);
      
      // Air pressure envelope & micro pitch bend
      osc1.frequency.exponentialRampToValueAtTime(2880, now + 0.05);
      osc2.frequency.exponentialRampToValueAtTime(3150, now + 0.05);
      
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(30, now); // 30Hz air trill
      lfoGain.gain.setValueAtTime(0.25, now);
      
      lfo.connect(masterGain.gain);
      
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(masterGain);
      masterGain.connect(ctx.destination);
      
      // Sharp explosive blast envelope
      masterGain.gain.setValueAtTime(0, now);
      masterGain.gain.linearRampToValueAtTime(0.55, now + 0.02);
      masterGain.gain.setValueAtTime(0.55, now + 0.45);
      masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      
      osc1.start(now);
      osc2.start(now);
      lfo.start(now);
      
      osc1.stop(now + 0.55);
      osc2.stop(now + 0.55);
      lfo.stop(now + 0.55);
    } catch (e) {
      console.warn("Audio Context blocked or not supported on this browser frame", e);
    }
  };

  // 2. NBA Arena Horn / Shot Clock Buzzer (Powerful stadium brass horn with sub-bass punch)
  const playSynthesizedBuzzer = () => {
    try {
      const ctx = getSharedAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const duration = 1.6; // Authentic NBA Arena horn length
      
      const masterGain = ctx.createGain();
      const lowpass = ctx.createBiquadFilter();
      
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(1450, now);
      lowpass.Q.setValueAtTime(1.8, now);
      
      // Detuned brass harmonics simulating dual electro-pneumatic stadium horns
      const freqs = [
        { f: 110, type: 'sawtooth' as OscillatorType, gain: 0.35 },  // Low A fundamental
        { f: 112, type: 'sawtooth' as OscillatorType, gain: 0.35 },  // Detuned thick double
        { f: 165, type: 'sawtooth' as OscillatorType, gain: 0.25 },  // Perfect 5th (E3)
        { f: 220, type: 'sawtooth' as OscillatorType, gain: 0.20 },  // Octave (A3)
        { f: 330, type: 'square' as OscillatorType,   gain: 0.15 },  // High brass (E4)
        { f: 440, type: 'square' as OscillatorType,   gain: 0.10 },  // High bite (A4)
        { f: 55,  type: 'sine' as OscillatorType,     gain: 0.45 }   // Sub-bass arena punch (A1)
      ];
      
      freqs.forEach(item => {
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        
        osc.type = item.type;
        osc.frequency.setValueAtTime(item.f, now);
        osc.frequency.exponentialRampToValueAtTime(item.f * 0.97, now + duration);
        
        oscGain.gain.setValueAtTime(item.gain, now);
        
        osc.connect(oscGain);
        oscGain.connect(lowpass);
        osc.start(now);
        osc.stop(now + duration);
      });
      
      lowpass.connect(masterGain);
      masterGain.connect(ctx.destination);
      
      // Arena Horn Envelope: Instant blast, sustained roar, clean acoustic decay
      masterGain.gain.setValueAtTime(0, now);
      masterGain.gain.linearRampToValueAtTime(0.6, now + 0.03);
      masterGain.gain.setValueAtTime(0.6, now + duration - 0.25);
      masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    } catch (e) {
      console.warn("Audio Context blocked or not supported on this browser frame", e);
    }
  };

  // 3. NBA Swish Sound ("Chof - Nothing but Net")
  const playNbaSwish = () => {
    try {
      const ctx = getSharedAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      
      // White noise buffer for nylon net whip
      const bufferSize = ctx.sampleRate * 0.3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(3200, now);
      bandpass.frequency.exponentialRampToValueAtTime(700, now + 0.22);
      bandpass.Q.setValueAtTime(2.2, now);
      
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0, now);
      noiseGain.gain.linearRampToValueAtTime(0.7, now + 0.04);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      
      // Low frequency ball thump through net cord tension
      const thump = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(110, now);
      thump.frequency.exponentialRampToValueAtTime(50, now + 0.12);
      
      thumpGain.gain.setValueAtTime(0.5, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      
      noise.connect(bandpass);
      bandpass.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      
      thump.connect(thumpGain);
      thumpGain.connect(ctx.destination);
      
      noise.start(now);
      thump.start(now);
      noise.stop(now + 0.3);
      thump.stop(now + 0.2);
    } catch (e) {
      console.warn("Swish audio failed", e);
    }
  };

  // 4. NBA Hardwood Sneaker Squeak
  const playNbaSneakerSqueak = () => {
    try {
      const ctx = getSharedAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2200, now);
      osc.frequency.exponentialRampToValueAtTime(3400, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(2600, now + 0.12);
      
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.4, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.15);
    } catch (e) {
      console.warn("Sneaker squeak audio failed", e);
    }
  };

  // Requirement 2: Background screen lock resilient timer tick & visibility listener
  useEffect(() => {
    const isAnyTimerActive = timerRunning || sessionTimerRunning || restTimerRunning || intensityTimerRunning;
    if (!isAnyTimerActive) {
      targetEndTimeRef.current = null;
      sessionTargetEndTimeRef.current = null;
      restTargetEndTimeRef.current = null;
      intensityStartTimeRef.current = null;
      return;
    }

    // Synchronize target timestamps when timers become active
    const now = Date.now();
    if (timerRunning) {
      if (!targetEndTimeRef.current) {
        targetEndTimeRef.current = now + (timeLeft > 0 ? timeLeft : (activeDrill ? activeDrill.duration * 60 : 60)) * 1000;
      }
    } else {
      targetEndTimeRef.current = null;
    }

    if (sessionTimerRunning) {
      if (!sessionTargetEndTimeRef.current) {
        const curSess = (sessionTimeLeft <= 0 || sessionTimeLeft > 75 * 60) ? 75 * 60 : sessionTimeLeft;
        sessionTargetEndTimeRef.current = now + curSess * 1000;
      }
    } else {
      sessionTargetEndTimeRef.current = null;
    }

    if (restTimerRunning) {
      if (!restTargetEndTimeRef.current) {
        restTargetEndTimeRef.current = now + (restTimeLeft > 0 ? restTimeLeft : 60) * 1000;
      }
    } else {
      restTargetEndTimeRef.current = null;
    }

    if (intensityTimerRunning) {
      if (!intensityStartTimeRef.current) {
        intensityStartTimeRef.current = now - intensityElapsed * 1000;
      }
    } else {
      intensityStartTimeRef.current = null;
    }

    const interval = setInterval(() => {
      const currentNow = Date.now();

      if (sessionTimerRunning && sessionTargetEndTimeRef.current) {
        const remainingSess = Math.max(0, Math.round((sessionTargetEndTimeRef.current - currentNow) / 1000));
        setSessionTimeLeft(remainingSess);
        if (remainingSess <= 0) {
          setSessionTimerRunning(false);
          sessionTargetEndTimeRef.current = null;
        }
      }

      if (restTimerRunning && restTargetEndTimeRef.current) {
        const remainingRest = Math.max(0, Math.round((restTargetEndTimeRef.current - currentNow) / 1000));
        setRestTimeLeft(remainingRest);
        if (remainingRest <= 0) {
          setRestTimerRunning(false);
          restTargetEndTimeRef.current = null;
          playSynthesizedWhistle();
          setShowRestFinishedToast(true);
        }
      }

      if (timerRunning && targetEndTimeRef.current) {
        const remaining = Math.max(0, Math.round((targetEndTimeRef.current - currentNow) / 1000));
        setTimeLeft(remaining);
        if (remaining <= 0) {
          setTimerRunning(false);
          targetEndTimeRef.current = null;
          playSynthesizedBuzzer();
          setShowFinishedToast(true);
          // Requirement 4: Automatically mark exercise completed when timer finishes!
          setCompletedDrillIndices((prev) => prev.includes(safeActiveIndex) ? prev : [...prev, safeActiveIndex]);
        }
      }

      if (intensityTimerRunning && intensityStartTimeRef.current) {
        const elapsed = Math.max(0, Math.round((currentNow - intensityStartTimeRef.current) / 1000));
        setIntensityElapsed(elapsed);
      }
    }, 500);

    return () => clearInterval(interval);
  }, [timerRunning, sessionTimerRunning, restTimerRunning, intensityTimerRunning, safeActiveIndex]);

  // Screen lock unlock & visibilitychange event listener to update timers instantly upon waking device
  useEffect(() => {
    const handleScreenWake = () => {
      const currentNow = Date.now();
      if (timerRunning && targetEndTimeRef.current) {
        const remaining = Math.max(0, Math.round((targetEndTimeRef.current - currentNow) / 1000));
        setTimeLeft(remaining);
        if (remaining <= 0) {
          setTimerRunning(false);
          targetEndTimeRef.current = null;
          playSynthesizedBuzzer();
          setShowFinishedToast(true);
          setCompletedDrillIndices((prev) => prev.includes(safeActiveIndex) ? prev : [...prev, safeActiveIndex]);
        }
      }
      if (sessionTimerRunning && sessionTargetEndTimeRef.current) {
        const remainingSess = Math.max(0, Math.round((sessionTargetEndTimeRef.current - currentNow) / 1000));
        setSessionTimeLeft(remainingSess);
        if (remainingSess <= 0) {
          setSessionTimerRunning(false);
          sessionTargetEndTimeRef.current = null;
        }
      }
      if (restTimerRunning && restTargetEndTimeRef.current) {
        const remainingRest = Math.max(0, Math.round((restTargetEndTimeRef.current - currentNow) / 1000));
        setRestTimeLeft(remainingRest);
        if (remainingRest <= 0) {
          setRestTimerRunning(false);
          restTargetEndTimeRef.current = null;
          playSynthesizedWhistle();
          setShowRestFinishedToast(true);
        }
      }
      if (intensityTimerRunning && intensityStartTimeRef.current) {
        const elapsed = Math.max(0, Math.round((currentNow - intensityStartTimeRef.current) / 1000));
        setIntensityElapsed(elapsed);
      }
    };

    document.addEventListener('visibilitychange', handleScreenWake);
    window.addEventListener('focus', handleScreenWake);
    return () => {
      document.removeEventListener('visibilitychange', handleScreenWake);
      window.removeEventListener('focus', handleScreenWake);
    };
  }, [timerRunning, sessionTimerRunning, restTimerRunning, intensityTimerRunning, safeActiveIndex]);

  // Screen Stay-Awake Engine (Native Screen Wake Lock API + NoSleep video-loop fallback for iOS/Android)
  const acquireScreenWakeLock = async () => {
    // 1. NoSleep fallback: Keeps screen on across iOS Safari, WebViews, and Android browsers
    try {
      if (noSleepRef.current && !noSleepRef.current.isEnabled) {
        await noSleepRef.current.enable();
      }
    } catch (e) {
      // Ignored if user interaction token is handled on click
    }

    // 2. Native Screen Wake Lock API
    if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
      setWakeLockSupported(true);
      try {
        if (!wakeLockSentinelRef.current || wakeLockSentinelRef.current.released) {
          const sentinel = await (navigator as any).wakeLock.request('screen');
          wakeLockSentinelRef.current = sentinel;
          setIsWakeLockActive(true);

          sentinel.addEventListener('release', () => {
            setIsWakeLockActive(false);
          });
        } else {
          setIsWakeLockActive(true);
        }
      } catch (err) {
        console.warn('Native screen wake lock request failed or pending gesture:', err);
        // If native wake lock fails, NoSleep keeps the screen awake
        if (noSleepRef.current?.isEnabled) {
          setIsWakeLockActive(true);
        }
      }
    } else {
      setWakeLockSupported(false);
      // Supported through NoSleep
      if (noSleepRef.current?.isEnabled) {
        setIsWakeLockActive(true);
      }
    }
  };

  const releaseScreenWakeLock = async () => {
    try {
      if (noSleepRef.current && noSleepRef.current.isEnabled) {
        noSleepRef.current.disable();
      }
    } catch (e) {}

    if (wakeLockSentinelRef.current && !wakeLockSentinelRef.current.released) {
      try {
        await wakeLockSentinelRef.current.release();
      } catch (e) {}
      wakeLockSentinelRef.current = null;
    }
    setIsWakeLockActive(false);
  };

  // Requirement: Screen must stay awake continuously during the 75-minute countdown (sessionTimerRunning)
  useEffect(() => {
    // 75-minute countdown unconditionally enforces screen staying awake
    const shouldKeepAwake = sessionTimerRunning || (keepScreenAwake && (timerRunning || isScreenLocked));

    if (shouldKeepAwake) {
      acquireScreenWakeLock();
    } else {
      releaseScreenWakeLock();
    }

    // Re-acquire lock when switching back to tab/browser or phone is focused
    const handleReacquire = () => {
      const activeShouldKeepAwake = sessionTimerRunning || (keepScreenAwake && (timerRunning || isScreenLocked));
      if (document.visibilityState === 'visible' && activeShouldKeepAwake) {
        acquireScreenWakeLock();
      }
    };

    // Re-acquire lock on any touch/interaction during active 75' session
    const handleTouchGesture = () => {
      const activeShouldKeepAwake = sessionTimerRunning || (keepScreenAwake && (timerRunning || isScreenLocked));
      if (activeShouldKeepAwake && (!isWakeLockActive || !noSleepRef.current?.isEnabled)) {
        acquireScreenWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleReacquire);
    window.addEventListener('focus', handleReacquire);
    window.addEventListener('touchstart', handleTouchGesture, { passive: true });

    // Periodic heartbeat check every 15 seconds during active 75' session to prevent any timeout
    let heartbeatInterval: any = null;
    if (sessionTimerRunning) {
      heartbeatInterval = setInterval(() => {
        if (document.visibilityState === 'visible') {
          acquireScreenWakeLock();
        }
      }, 15000);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleReacquire);
      window.removeEventListener('focus', handleReacquire);
      window.removeEventListener('touchstart', handleTouchGesture);
      if (heartbeatInterval) clearInterval(heartbeatInterval);
      if (!sessionTimerRunning && wakeLockSentinelRef.current && !wakeLockSentinelRef.current.released) {
        try {
          wakeLockSentinelRef.current.release();
        } catch (e) {}
        wakeLockSentinelRef.current = null;
      }
    };
  }, [keepScreenAwake, sessionTimerRunning, timerRunning, isScreenLocked, isWakeLockActive]);

  // Format seconds to MM:SS
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remaining = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remaining.toString().padStart(2, '0')}`;
  };

  const nextDrill = () => {
    if (safeActiveIndex < drillsInSession.length - 1) {
      setActiveDrillIndex(safeActiveIndex + 1);
    }
  };

  const prevDrill = () => {
    if (safeActiveIndex > 0) {
      setActiveDrillIndex(safeActiveIndex - 1);
    }
  };

  const handleStart75Session = () => {
    // 1. Immediately engage screen wake lock on user touch gesture
    acquireScreenWakeLock();
    setKeepScreenAwake(true);
    try {
      localStorage.setItem('basket_planner_keep_screen_awake', JSON.stringify(true));
    } catch (e) {}

    // If timer is finished, at 0, or corrupted/stale, reset cleanly to 75 minutes (4500 seconds)
    const validSecs = (sessionTimeLeft <= 0 || sessionTimeLeft > 75 * 60) ? 75 * 60 : sessionTimeLeft;
    if (sessionTimeLeft <= 0 || sessionTimeLeft > 75 * 60) {
      setSessionTimeLeft(75 * 60);
    }
    sessionTargetEndTimeRef.current = Date.now() + validSecs * 1000;
    setSessionTimerRunning(true);
    setIsMotionMode(true);
    playSynthesizedWhistle();
    triggerLocalToast('🏀 Cronòmetre 75′ en marxa! Pantalla mòbil mantinguda encesa.');
  };

  const isSessionCompleted = completions.some(c => c.planId === activePlanId && c.sessionId === session.id);

  return (
    <div id="mobile-court-view-layout" className="w-full max-w-md mx-auto bg-slate-950 text-white min-h-screen md:min-h-[750px] flex flex-col md:rounded-3xl md:border md:border-slate-800 md:shadow-2xl relative overflow-hidden select-none">
      
      {/* Network & Completion Control Center for fully supported offline session tracking (Hidden during 75' Session) */}
      {!sessionTimerRunning && (
        <div className="px-4 py-2 bg-slate-900 border-b border-slate-800/80 flex items-center justify-between text-xs font-sans shrink-0 gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse shadow-xs shadow-emerald-400' : 'bg-amber-500 shadow-xs shadow-amber-400 animate-ping'}`}></span>
            <span className="text-[9px] font-bold font-mono tracking-wide text-slate-300">
              {isOnline ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              id="btn-mobile-sync-active"
              onClick={onOpenSync}
              className="px-2 py-1 rounded bg-slate-900 border border-emerald-500/80 hover:bg-slate-800 text-[9px] font-extrabold text-emerald-400 tracking-wide flex items-center gap-1.5 active:scale-95 transition cursor-pointer shadow-md shadow-emerald-500/10"
              title="Sincronització automàtica activa amb l'ordinador. Prem per veure opcions."
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isSyncing ? 'bg-amber-400 animate-spin' : 'bg-emerald-500 animate-pulse'}`}></span>
              <span className="font-mono">{isSyncing ? 'SINCRONITZANT...' : (syncCode || 'AUTO-SYNC')}</span>
            </button>

            {onForceSaveSession && (
              <button
                type="button"
                id="btn-mobile-force-save"
                onClick={onForceSaveSession}
                disabled={isSyncing}
                className="px-2 py-1 rounded bg-amber-600/90 hover:bg-amber-600 text-white text-[9px] font-black uppercase tracking-wider flex items-center gap-1 transition active:scale-95 cursor-pointer disabled:opacity-50"
                title="Forçar actualització i desar amb el núvol immediatament"
              >
                <RefreshCw size={10} className={isSyncing ? "animate-spin" : ""} />
                <span>{isSyncing ? "Actualitzant..." : "Actualitzar"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowPerformanceSummary(true)}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-orange-400 border border-orange-500/30 text-[9px] font-black uppercase tracking-wider flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-xs"
              title="Obrir Resum de Rendiment post-entrenament i registrar escala RPE"
            >
              <Activity size={10} strokeWidth={3} />
              <span>Resum</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowPerformanceSummary(true);
                if (onToggleCompleteSession && !isSessionCompleted) {
                  onToggleCompleteSession(session.id);
                }
              }}
              className={`px-2 py-1 rounded text-[9px] font-black uppercase tracking-wider flex items-center gap-1 transition active:scale-95 cursor-pointer border ${
                isSessionCompleted 
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-450 hover:bg-emerald-500/20' 
                  : 'bg-orange-600 hover:bg-orange-700 text-white border-orange-700/50 shadow-xs'
              }`}
            >
              {isSessionCompleted ? (
                <>
                  <Check size={10} strokeWidth={3.5} />
                  <span>Feta ✓</span>
                </>
              ) : (
                <span>Finalitzar</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* DISMISSIBLE SYNC REMINDER CALLOUT (Hidden during 75' Session) */}
      {!isLinked && showSyncCallout && !sessionTimerRunning && (
        <div className="bg-gradient-to-r from-amber-600/25 to-orange-600/25 border-b border-amber-500/20 px-4 py-2.5 text-[10px] leading-relaxed flex items-start gap-2 relative animate-in slide-in-from-top duration-300 select-none">
          <span className="text-xs select-none">💡</span>
          <div className="flex-1 space-y-0.5">
            <p className="font-bold text-amber-300">Vols veure els teus exercicis de l'ordinador?</p>
            <p className="text-slate-300 font-sans">
              El mòbil està en mode local. Prem <strong className="text-amber-300">"VINCULAR MÒBIL"</strong> a dalt o escaneja el codi QR del planificador de l'ordinador per enllaçar-los a l'instant!
            </p>
          </div>
          <button 
            onClick={() => setShowSyncCallout(false)}
            className="p-1 -mr-1 text-slate-400 hover:text-white rounded-full transition cursor-pointer"
            title="Tancar avís"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* SCREEN LOCKED TOP BANNER (Shown when screen is locked in court mode) */}
      {isScreenLocked && (
        <div
          id="screen-locked-bar"
          className="bg-gradient-to-r from-amber-950 via-slate-900 to-amber-950 border-b border-amber-500/40 px-3.5 py-2 flex items-center justify-between shrink-0 z-30 shadow-md backdrop-blur-md"
        >
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-amber-500/25 border border-amber-500/40 flex items-center justify-center text-amber-300 shadow-xs">
              <Lock size={13} className="animate-pulse" />
            </div>
            <div>
              <div className="text-[11px] font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5 leading-tight">
                <span>Pantalla Bloquejada (Mode Pista)</span>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
              </div>
              <p className="text-[9px] text-amber-200/80 font-medium">
                Tocs protegits mentre el temporitzador està actiu
              </p>
            </div>
          </div>
          
          <button
            type="button"
            id="btn-unlock-screen-header"
            onClick={() => {
              setIsScreenLocked(false);
              triggerLocalToast('🔓 Pantalla desbloquejada');
            }}
            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black text-xs rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer transition select-none"
            title="Desbloquejar la pantalla per interactuar amb els botons"
          >
            <Unlock size={14} strokeWidth={2.5} />
            <span>Desbloquejar</span>
          </button>
        </div>
      )}

      {/* HEADER BAR FOR MOBILE (Hidden during 75' Session) */}
      {!sessionTimerRunning && (
        <div id="mobile-header" className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between z-10 shrink-0 gap-2">
          {!isSharedMobile ? (
            <button
              id="btn-mobile-back"
              onClick={() => {
                if (isScreenLocked) {
                  triggerLocalToast('🔒 Pantalla bloquejada. Desbloqueja primer per sortir de pista.');
                  return;
                }
                onBackToPlanner();
              }}
              className="text-xs px-2 py-1.5 font-bold rounded-lg bg-slate-800 text-slate-300 hover:text-white transition flex items-center gap-1 cursor-pointer shrink-0"
            >
              <ChevronLeft size={16} /> Planificador
            </button>
          ) : (
            <div className="w-[85px] shrink-0" />
          )}
          
          {/* Team switcher directly in Mobile Court View */}
          {onSelectTeam && (
            <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5 shrink-0">
              <button
                type="button"
                id="btn-mobile-team-junior"
                onClick={() => onSelectTeam('junior_a')}
                className={`px-2 py-1 rounded text-[9px] font-black uppercase tracking-wider transition ${
                  selectedTeam === 'junior_a'
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Júnior A
              </button>
              <button
                type="button"
                id="btn-mobile-team-senior"
                onClick={() => onSelectTeam('senior')}
                className={`px-2 py-1 rounded text-[9px] font-black uppercase tracking-wider transition ${
                  selectedTeam === 'senior'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sènior
              </button>
            </div>
          )}

          <div className="text-right min-w-0 flex-1">
            <span className="text-[9px] font-bold text-orange-400 uppercase tracking-widest block font-mono truncate">
              Modo Pista ({selectedTeam === 'senior' ? 'Sènior' : 'Júnior A'})
            </span>
            <span className="text-xs font-semibold text-slate-200 truncate block">{session.name}</span>
          </div>
          
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="btn-mobile-pdf-a4"
              onClick={() => setShowSimplifiedPdfModal(true)}
              className="text-[10px] px-2 py-1 font-bold rounded-lg bg-blue-900/50 hover:bg-blue-800 text-blue-200 hover:text-white transition flex items-center gap-1 cursor-pointer border border-blue-500/40"
              title="Generar fitxa PDF A4 simplificada de la sessió"
            >
              <FileText size={12} className="text-blue-400" />
              <span>PDF A4</span>
            </button>

            {onNavigateView && (
              <button
                id="btn-mobile-open-library"
                onClick={() => onNavigateView('database')}
                className="text-[10px] px-2 py-1 font-bold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition flex items-center gap-1 cursor-pointer"
                title="Obrir Biblioteca d'Exercicis"
              >
                <BookOpen size={13} className="text-orange-400" />
                <span>Biblioteca</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* HORIZONTAL SESSION SELECTOR STRIP (Hidden during 75' Session) */}
      {allSessions && !sessionTimerRunning && (
        <div id="mobile-sessions-strip" className="px-3 py-2 bg-slate-950 border-b border-slate-800/90 shrink-0">
          <div className="flex items-center justify-between mb-1 px-0.5">
            <span className="text-[9px] font-extrabold text-orange-400 uppercase tracking-widest flex items-center gap-1">
              <CalendarDays size={11} className="text-orange-400" />
              Sessions Planificades ({Object.keys(allSessions).length})
            </span>
            <div className="flex items-center gap-1.5 text-[9px] font-mono text-slate-400">
              <span className="text-slate-400 font-sans">Toca per canviar:</span>
            </div>
          </div>
          
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-slate-800">
            {Object.values(allSessions)
              .sort((a, b) => {
                const numA = parseInt(a.id.replace('dia', ''), 10) || 0;
                const numB = parseInt(b.id.replace('dia', ''), 10) || 0;
                if (numA !== numB) return numA - numB;
                return (a.scheduledTime || '').localeCompare(b.scheduledTime || '');
              })
              .map(s => {
                const isDia = s.id.startsWith('dia');
                const num = isDia ? s.id.replace('dia', '') : s.id;
                const label = isDia ? `S${num}` : (s.id.startsWith('sess-post-match') ? 'POST' : 'EXT');
                const timePart = s.scheduledTime ? s.scheduledTime.split('T')[0].slice(5) : '';
                return { id: s.id, label, defaultTitle: timePart || (isDia ? `S${num}` : s.name) };
              }).map(s => {
              const currentSess = allSessions[s.id];
              const drillCount = currentSess?.drills?.length || 0;
              const isSelected = (selectedSessionId || session.id) === s.id;
              const isDone = completions.some(c => c.planId === activePlanId && c.sessionId === s.id);

              return (
                <button
                  key={s.id}
                  id={`btn-mobile-select-sess-${s.id}`}
                  type="button"
                  onClick={() => {
                    if (isScreenLocked) {
                      triggerLocalToast('🔒 Pantalla bloquejada. Desbloqueja per canviar de sessió.');
                      return;
                    }
                    onSelectSessionId?.(s.id);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-left shrink-0 transition-all flex flex-col justify-between min-w-[70px] cursor-pointer border ${
                    isSelected
                      ? 'bg-gradient-to-br from-orange-600 to-amber-700 text-white border-orange-400 shadow-md shadow-orange-900/40 ring-1 ring-orange-400/50'
                      : drillCount > 0
                        ? 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border-slate-700/80'
                        : 'bg-slate-950/60 hover:bg-slate-900 text-slate-500 border-slate-850 opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span className={`text-[11px] font-black font-mono ${isSelected ? 'text-white' : 'text-slate-200'}`}>
                      {s.label}
                    </span>
                    {isDone ? (
                      <span className="text-[8px] text-emerald-400 font-bold bg-emerald-950/80 px-1 rounded border border-emerald-500/40">✓</span>
                    ) : drillCount > 0 ? (
                      <span className={`text-[8px] font-bold px-1 rounded ${isSelected ? 'bg-orange-950/60 text-orange-200' : 'bg-slate-800 text-slate-400'}`}>
                        {drillCount} ex.
                      </span>
                    ) : (
                      <span className="text-[8px] text-slate-600 font-mono">0 ex.</span>
                    )}
                  </div>
                  <span className={`text-[9px] font-medium truncate max-w-[66px] mt-0.5 ${isSelected ? 'text-orange-100 font-bold' : 'text-slate-400'}`}>
                    {currentSess?.name || s.defaultTitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {drillsInSession.length === 0 || !activeDrill ? (
        <div id="empty-court-view" className="flex-1 flex flex-col items-center justify-center text-center py-16 px-6 space-y-4">
          <AlertOctagon size={44} className="text-orange-500 mx-auto animate-pulse" />
          <h3 className="text-lg font-bold">Sense Entrenaments Programats</h3>
          <p className="text-xs text-slate-400 max-w-xs">
            Aquesta sessió encara no té exercicis. Pots seleccionar una altra sessió a la barra superior o tornar al planificador per afegir-ne.
          </p>
          {!isSharedMobile && (
            <button
              id="btn-empty-back"
              onClick={onBackToPlanner}
              className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-xs font-bold uppercase rounded-xl transition cursor-pointer"
            >
              Tornar al Planificador
            </button>
          )}
        </div>
      ) : (
        <>
      {/* COMPACT ACTIVE 75' SESSION BAR (Shows when 75 min timer is running) */}
      {sessionTimerRunning && (
        <div className="px-4 py-2 bg-gradient-to-r from-orange-950 via-slate-900 to-orange-950 border-b border-orange-500/30 flex items-center justify-between shrink-0 z-20">
          <div className="flex items-center gap-2">
            <span className="text-orange-400 font-black font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-orange-500 animate-ping" />
              Sessió 75′ Activa ({selectedTeam === 'senior' ? 'Sènior' : 'Júnior A'})
            </span>
            <span className="text-slate-300 text-xs font-bold truncate max-w-[130px]">{session.name}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[8.5px] font-black uppercase tracking-wider">
              <Sun size={9} className="text-emerald-400 animate-pulse" />
              <span>Pantalla Encesa</span>
            </span>
            <button
              type="button"
              onClick={() => setIsMotionMode(!isMotionMode)}
              className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition cursor-pointer flex items-center gap-1 active:scale-95 ${
                isMotionMode
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-slate-800 text-amber-400 border border-slate-700'
              }`}
              title="Activar o desactivar lletra gran"
            >
              {isMotionMode ? '🏃‍♂️ Lletra Gran ✓' : 'Lletra Gran'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSessionTimerRunning(false);
                sessionTargetEndTimeRef.current = null;
                if (!keepScreenAwake) {
                  releaseScreenWakeLock();
                }
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[10px] font-bold border border-slate-700 transition cursor-pointer flex items-center gap-1 active:scale-95"
              title="Pausar cronòmetre de 75′ i veure capçalera completa"
            >
              <Pause size={11} />
              <span>Pausar 75′</span>
            </button>
          </div>
        </div>
      )}

      {/* TIMING DOUBLE STOPWATCH UNIT (Both timers visible and legible in large font when running) */}
      <div id="mobile-stopwatch-unit" className={`bg-slate-900 border-b border-slate-800 shrink-0 flex flex-col gap-2 ${sessionTimerRunning ? 'px-3 py-2' : 'px-4 py-3'}`}>
        <div className="grid grid-cols-2 gap-3">
          
          {/* CARD 1: ACTIVE EXERCISE COOLDOWN */}
          <div className="bg-slate-950/80 border border-slate-800/80 p-2.5 rounded-xl flex flex-col justify-between relative overflow-hidden">
            <div className="flex items-center justify-between gap-1">
              <span className={`text-[9px] font-bold uppercase tracking-wider block text-left ${isMotionMode ? 'text-green-400 font-black' : 'text-slate-400'}`}>
                Crono Exercici Actiu
              </span>
              <button
                type="button"
                id="btn-toggle-screen-lock-card1"
                onClick={() => {
                  const next = !isScreenLocked;
                  setIsScreenLocked(next);
                  triggerLocalToast(next ? '🔒 Pantalla bloquejada contra tocs' : '🔓 Pantalla desbloquejada');
                }}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono text-[8px] font-bold border transition cursor-pointer shrink-0 ${
                  isScreenLocked
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-xs'
                    : 'bg-slate-900 text-slate-400 border-slate-750 hover:text-slate-300'
                }`}
                title={isScreenLocked ? "Desbloquejar pantalla" : "Bloquejar pantalla contra tocs accidentals a pista"}
              >
                {isScreenLocked ? <Lock size={8} className="text-amber-400" /> : <Unlock size={8} className="text-slate-400" />}
                <span>{isScreenLocked ? 'Bloquejada' : 'Bloqueig'}</span>
              </button>
            </div>
            <div className="flex items-center justify-between mt-1">
              <span className={`font-extrabold font-mono tracking-tighter ${isMotionMode ? 'text-3xl' : 'text-2xl'} ${timerRunning ? 'text-green-400 animate-pulse' : 'text-slate-350'}`}>
                {formatTime(timeLeft)}
              </span>
              <div className="flex items-center gap-1">
                <button
                  id="btn-toggle-timer"
                  type="button"
                  onClick={() => {
                    const nextRunning = !timerRunning;
                    if (!nextRunning) {
                      targetEndTimeRef.current = null;
                    }
                    setTimerRunning(nextRunning);
                    if (nextRunning && autoLockOnTimer) {
                      setIsScreenLocked(true);
                      triggerLocalToast('🔒 Temporitzador iniciat: Pantalla bloquejada');
                    }
                  }}
                  title={timerRunning ? "Pausar exercici" : "Iniciar exercici"}
                  className="p-2 rounded-full font-bold shadow transition active:scale-95 cursor-pointer flex items-center justify-center"
                  style={{ minWidth: '34px', minHeight: '34px', backgroundColor: timerRunning ? '#e11d48' : '#10b981', color: '#ffffff' }}
                >
                  {timerRunning ? <Pause size={13} strokeWidth={3} /> : <Play size={13} strokeWidth={3} />}
                </button>
                <button
                  id="btn-reset-timer"
                  type="button"
                  onClick={() => {
                    if (isScreenLocked) {
                      triggerLocalToast('🔒 Pantalla bloquejada. Desbloqueja per reiniciar el crono.');
                      return;
                    }
                    targetEndTimeRef.current = null;
                    setTimeLeft(activeDrill.duration * 60);
                    setTimerRunning(false);
                  }}
                  title="Reiniciar crono exercici"
                  className={`p-2 rounded-full transition active:scale-95 cursor-pointer flex items-center justify-center ${
                    isScreenLocked 
                      ? 'bg-slate-900 text-slate-600 border border-slate-800' 
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                  }`}
                  style={{ minWidth: '34px', minHeight: '34px' }}
                >
                  <RotateCcw size={12} />
                </button>
              </div>
            </div>
            {/* Tiny background progress bar for active exercise */}
            <div className="w-full bg-slate-850 h-1 rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-green-500 transition-all duration-300" style={{ width: `${Math.max(0, Math.min(100, (timeLeft / (activeDrill.duration * 60 || 1)) * 100))}%` }}></div>
            </div>
          </div>

          {/* CARD 2: TOTAL SESSION STOPWATCH (75') */}
          <div className="bg-slate-950/80 border border-slate-800/80 p-2.5 rounded-xl flex flex-col justify-between relative overflow-hidden">
            <div className="flex items-center justify-between gap-1">
              <span className={`text-[9px] text-orange-400 font-bold uppercase tracking-wider block text-left truncate ${isMotionMode ? 'font-black text-orange-300' : ''}`}>
                Temps 75′
              </span>
              <button
                type="button"
                id="btn-toggle-screen-awake"
                onClick={() => {
                  const nextVal = !keepScreenAwake;
                  setKeepScreenAwake(nextVal);
                  try {
                    localStorage.setItem('basket_planner_keep_screen_awake', JSON.stringify(nextVal));
                  } catch (e) {}
                  if (nextVal || sessionTimerRunning) {
                    acquireScreenWakeLock();
                  } else {
                    releaseScreenWakeLock();
                  }
                  triggerLocalToast(
                    sessionTimerRunning
                      ? '🔆 Pantalla sempre encesa activa durant la sessió de 75′'
                      : nextVal
                        ? '🔆 Pantalla sempre activa: El mòbil no es bloquejarà'
                        : '🔒 Bloqueig automàtic de pantalla permès'
                  );
                }}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono text-[8px] font-bold border transition cursor-pointer shrink-0 ${
                  (sessionTimerRunning || isWakeLockActive)
                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-xs'
                    : keepScreenAwake
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                      : 'bg-slate-900 text-slate-400 border-slate-750 hover:text-slate-300'
                }`}
                title="Mantenir pantalla encesa durant els 75' per evitar bloqueig mòbil"
              >
                {(sessionTimerRunning || isWakeLockActive) ? (
                  <>
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                    </span>
                    <span className="text-[7.5px] uppercase font-black">Pantalla Encesa (75′)</span>
                  </>
                ) : keepScreenAwake ? (
                  <>
                    <Sun size={8} className="text-orange-400" />
                    <span>Sense Apagar</span>
                  </>
                ) : (
                  <>
                    <Lock size={8} className="text-slate-400" />
                    <span>Auto-Apagar</span>
                  </>
                )}
              </button>
            </div>
            <div className="flex items-center justify-between mt-1">
              <span className={`font-extrabold font-mono tracking-tighter ${isMotionMode ? 'text-3xl' : 'text-2xl'} ${sessionTimerRunning ? 'text-orange-450 animate-pulse' : 'text-slate-350'}`}>
                {formatTime(sessionTimeLeft)}
              </span>
              <div className="flex items-center gap-1">
                <button
                  id="btn-toggle-session-timer"
                  type="button"
                  onClick={() => {
                    if (!sessionTimerRunning) {
                      acquireScreenWakeLock();
                      handleStart75Session();
                      if (autoLockOnTimer) {
                        setIsScreenLocked(true);
                        triggerLocalToast('🔒 Crono 75′ iniciat: Pantalla bloquejada (Encesa)');
                      }
                    } else {
                      setSessionTimerRunning(false);
                      sessionTargetEndTimeRef.current = null;
                      if (!keepScreenAwake) {
                        releaseScreenWakeLock();
                      }
                    }
                  }}
                  title={sessionTimerRunning ? "Pausar temps general" : "Iniciar sessió de 75′"}
                  className="p-2 rounded-full font-bold shadow transition active:scale-95 cursor-pointer flex items-center justify-center"
                  style={{ minWidth: '34px', minHeight: '34px', backgroundColor: sessionTimerRunning ? '#f59e0b' : '#3d82f6', color: '#ffffff' }}
                >
                  {sessionTimerRunning ? <Pause size={13} strokeWidth={3} /> : <Play size={13} strokeWidth={3} />}
                </button>
                <button
                  id="btn-reset-session-timer"
                  type="button"
                  onClick={() => {
                    if (isScreenLocked) {
                      triggerLocalToast('🔒 Pantalla bloquejada. Desbloqueja per reiniciar la sessió.');
                      return;
                    }
                    sessionTargetEndTimeRef.current = null;
                    setSessionTimeLeft(75 * 60);
                    setSessionTimerRunning(false);
                    if (!keepScreenAwake) {
                      releaseScreenWakeLock();
                    }
                    try {
                      const saved = localStorage.getItem(`basket_planner_court_state_${session.id}`);
                      if (saved) {
                        const parsed = JSON.parse(saved);
                        parsed.sessionTimeLeft = 75 * 60;
                        parsed.timerRunning = false;
                        localStorage.setItem(`basket_planner_court_state_${session.id}`, JSON.stringify(parsed));
                      }
                    } catch (e) {}
                    triggerLocalToast('🔄 Temps general reiniciat a 75′');
                  }}
                  title="Reiniciar a 75′ d'entrenament"
                  className={`p-2 rounded-full transition active:scale-95 cursor-pointer flex items-center justify-center ${
                    isScreenLocked
                      ? 'bg-slate-900 text-slate-600 border border-slate-800'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                  }`}
                  style={{ minWidth: '34px', minHeight: '34px' }}
                >
                  <RotateCcw size={12} />
                </button>
              </div>
            </div>
            {/* Visual colored remaining bar for the 75 minutes */}
            <div className="w-full bg-slate-850 h-1 rounded-full mt-2 overflow-hidden">
              <div className="h-full transition-all duration-300" style={{ width: `${(sessionTimeLeft / (75 * 60)) * 100}%`, backgroundColor: sessionTimeLeft < 15 * 60 ? '#f43f5e' : sessionTimeLeft < 30 * 60 ? '#f59e0b' : '#f97316' }}></div>
            </div>
          </div>

        </div>
      </div>

      {/* QUICK SESSION ACTIONS BAR (Hidden when 75' timer is running for streamlined court mode) */}
      {!sessionTimerRunning && (
        <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-end gap-2 shrink-0 overflow-x-auto no-scrollbar">

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Auto Lock Screen on Timer Toggle */}
            <button
              type="button"
              id="btn-quick-toggle-autolock"
              onClick={() => {
                const nextVal = !autoLockOnTimer;
                setAutoLockOnTimer(nextVal);
                try {
                  localStorage.setItem('basket_planner_auto_lock_timer', JSON.stringify(nextVal));
                } catch (e) {}
                triggerLocalToast(
                  nextVal
                    ? '🔒 Bloqueig automàtic de pantalla en temporitzador: ACTIVAT'
                    : '🔓 Bloqueig automàtic de pantalla en temporitzador: DESACTIVAT'
                );
              }}
              className={`px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition flex items-center gap-1 cursor-pointer active:scale-95 ${
                autoLockOnTimer
                  ? 'bg-amber-500/20 border border-amber-500/40 text-amber-300'
                  : 'bg-slate-800 border border-slate-700 text-slate-400'
              }`}
              title="Bloquejar automàticament la pantalla contra tocs quan s'inicia el temporitzador"
            >
              <Lock size={11} className={autoLockOnTimer ? "text-amber-400" : "text-slate-400"} />
              <span>{autoLockOnTimer ? 'Auto-Bloqueig: Sí' : 'Auto-Bloqueig: No'}</span>
            </button>

            <button
              type="button"
              id="btn-quick-toggle-screen-awake"
              onClick={() => {
                const nextVal = !keepScreenAwake;
                setKeepScreenAwake(nextVal);
                try {
                  localStorage.setItem('basket_planner_keep_screen_awake', JSON.stringify(nextVal));
                } catch (e) {}
                if (nextVal || sessionTimerRunning) {
                  acquireScreenWakeLock();
                } else {
                  releaseScreenWakeLock();
                }
                triggerLocalToast(
                  nextVal 
                    ? '🔆 Pantalla sempre activa activada' 
                    : '🔒 Bloqueig automàtic permès'
                );
              }}
              className={`px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition flex items-center gap-1 cursor-pointer active:scale-95 ${
                (sessionTimerRunning || isWakeLockActive)
                  ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                  : keepScreenAwake
                    ? 'bg-slate-800 border border-slate-700 text-orange-400'
                    : 'bg-slate-900 border border-slate-800 text-slate-400'
              }`}
              title="Mantenir pantalla encesa sense apagar durant l'entrenament a pista"
            >
              <Sun size={11} className={(sessionTimerRunning || isWakeLockActive) ? "text-emerald-400" : "text-slate-400"} />
              <span>{(sessionTimerRunning || isWakeLockActive) ? 'Sense Apagar' : 'Anti-Apagament'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsUltraLightMode(!isUltraLightMode);
              }}
              className={`px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition flex items-center gap-1 cursor-pointer active:scale-95 ${
                isUltraLightMode 
                  ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25' 
                  : 'bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
              title="Mode bàsic ultra-ràpid sense càrrega gràfica per evitar congelacions"
            >
              <span>{isUltraLightMode ? '⚡ Modo Bàsic' : '📊 Modo Pissarra'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMotionMode(!isMotionMode)}
              className={`px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition flex items-center gap-1 cursor-pointer active:scale-95 ${
                isMotionMode 
                  ? 'bg-amber-500 hover:bg-amber-450 text-slate-950 shadow-md animate-pulse border border-amber-600' 
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700'
              }`}
              title="S'amplia la mida dels textos de descripció per a una fons gran ideal en moviment"
            >
              {isMotionMode ? '🏃‍♂️ Normal' : '🏃‍♂️ Lletra Gran'}
            </button>
          </div>
        </div>
      )}

      {/* CORE DISPLAY SWIPE BODY */}
      <div id="mobile-swipe-body" className={`flex-1 overflow-y-auto ${sessionTimerRunning ? 'px-3.5 sm:px-5 py-2.5 space-y-2.5' : 'px-4 sm:px-5 py-4 space-y-3.5'}`}>
        
        {/* TIME COMPLETE CUSTOM TOAST ALARM BANNER (Non-blocking) */}
        {showFinishedToast && (
          <div className="bg-red-750 border-2 border-red-500 rounded-2xl p-4 text-white shadow-lg flex flex-col gap-3 animate-pulse">
            <div className="flex items-start gap-2.5">
              <span className="text-2xl mt-0.5">⏱️</span>
              <div>
                <h4 className="text-xs font-black uppercase tracking-widest text-red-105">TEMPS EXHAURIT!</h4>
                <p className="text-xs font-bold leading-normal mt-1">
                  S'ha completat el període planificat per a: <strong className="underline font-black">"{activeDrill.title}"</strong>.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 justify-end flex-wrap">
              <button
                type="button"
                onClick={() => setShowFinishedToast(false)}
                className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-[9px] font-black uppercase tracking-wider rounded-lg active:scale-95 transition"
              >
                Ignorar
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowFinishedToast(false);
                  setRestTimeLeft(configuredRestTime);
                  setRestTimerRunning(true);
                  setTimerRunning(false);
                }}
                className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 text-[9px] font-black uppercase tracking-wider rounded-lg active:scale-95 transition"
              >
                💤 Descans de {formatTime(configuredRestTime)}
              </button>
              {safeActiveIndex < drillsInSession.length - 1 && (
                <button
                  type="button"
                  onClick={() => {
                    nextDrill();
                    setShowFinishedToast(false);
                  }}
                  className="px-2.5 py-1.5 bg-red-600 hover:bg-red-750 text-white text-[9px] font-black uppercase tracking-wider rounded-lg active:scale-95 transition"
                >
                  Següent Exercici ➔
                </button>
              )}
            </div>
          </div>
        )}

        {/* REST TIMER FINISHED TOAST BANNER */}
        {showRestFinishedToast && (
          <div className="bg-amber-600 border border-amber-400 text-slate-950 rounded-2xl p-4 shadow-xl flex flex-col gap-3 animate-bounce">
            <div className="flex items-start gap-2.5">
              <span className="text-2xl mt-0.5">💤</span>
              <div>
                <h4 className="text-xs font-black uppercase tracking-widest text-slate-950">DESCANS FINALITZAT!</h4>
                <p className="text-xs font-bold leading-normal mt-1">
                  El descans d’1 minut s’ha completat. És hora de tornar a la pista per al següent bloc d’exercici!
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowRestFinishedToast(false)}
                className="px-3 py-1.5 bg-slate-950 text-white text-[9px] font-black uppercase tracking-wider rounded-lg active:scale-95 transition"
              >
                Tancar
              </button>
              {safeActiveIndex < drillsInSession.length - 1 && (
                <button
                  type="button"
                  onClick={() => {
                    nextDrill();
                    setShowRestFinishedToast(false);
                  }}
                  className="px-3 py-1.5 bg-slate-900 border border-slate-700 text-slate-100 text-[9px] font-black uppercase tracking-wider rounded-lg active:scale-95 transition hover:bg-slate-800"
                >
                  Començar següent exercici ➔
                </button>
              )}
            </div>
          </div>
        )}

        {/* Drill Title block navigation - Compact & Space-Efficient */}
        {(() => {
          const rawCat = activeDrill.category || 'Atac';
          const activeNormCat = ['Atac', 'Defensa', 'Transició', 'Físico', 'Competència', 'Escalfament'].includes(rawCat) ? rawCat : 'Atac';
          const orig = drills.find(d => d.id === activeDrill.drillId);

          return (
            <div className={`bg-slate-900 border rounded-xl px-3 py-2 shrink-0 shadow-md flex items-center justify-between gap-2 transition-colors duration-300 ${
              activeNormCat === 'Atac' ? 'border-orange-500/60' :
              activeNormCat === 'Defensa' ? 'border-rose-500/60' :
              activeNormCat === 'Transició' ? 'border-sky-500/60' :
              activeNormCat === 'Físico' ? 'border-amber-500/60' :
              activeNormCat === 'Competència' ? 'border-purple-500/60' : 'border-emerald-500/60'
            }`}>
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className={`text-[10px] px-2 py-0.5 rounded-md text-white font-extrabold font-mono uppercase shrink-0 ${
                  activeNormCat === 'Atac' ? 'bg-orange-600' :
                  activeNormCat === 'Defensa' ? 'bg-rose-600' :
                  activeNormCat === 'Transició' ? 'bg-sky-600' :
                  activeNormCat === 'Físico' ? 'bg-amber-600' :
                  activeNormCat === 'Competència' ? 'bg-purple-600' : 'bg-emerald-600'
                }`}>
                  Ex. {safeActiveIndex + 1}/{drillsInSession.length} ({activeDrill.duration}′)
                </span>
                <h3 className={`${isMotionMode ? 'text-sm xs:text-base font-black' : 'text-xs xs:text-sm font-bold'} text-white tracking-tight uppercase truncate`}>
                  {activeDrill.title}
                </h3>
                {orig?.isOver15 && (
                  <span className="text-rose-400 bg-rose-950/80 border border-rose-500/40 text-[8.5px] font-black px-1.5 py-0.5 rounded font-mono uppercase shrink-0">
                    +15
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleDrillCompleted(safeActiveIndex)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer flex items-center gap-1 active:scale-95 ${
                    completedDrillIndices.includes(safeActiveIndex)
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                  }`}
                  title="Marcar exercici com a completat"
                >
                  <Check size={12} strokeWidth={3} className={completedDrillIndices.includes(safeActiveIndex) ? 'text-emerald-400' : 'text-slate-400'} />
                  <span className="hidden xs:inline">{completedDrillIndices.includes(safeActiveIndex) ? 'Fet' : 'Completar'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const origDrill = drills.find(d => d.id === activeDrill.drillId) || activeDrill as any;
                    if (onPreviewDrill && origDrill) onPreviewDrill(origDrill);
                  }}
                  title="Veure manual complet"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-orange-300 bg-slate-800/80 border border-slate-700 transition cursor-pointer flex items-center justify-center active:scale-95"
                >
                  <BookOpen size={12} />
                </button>
              </div>
            </div>
          );
        })()}

        {/* 1. EXERCISE DESCRIPTION - Placed directly first so it is immediately visible */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
            <h4 className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1">
              <Clipboard size={12} className="text-orange-400" />
              Descripció de l'Exercici
            </h4>
            {activeDrill.notes && !isUltraLightMode && (
              <span className="text-[9px] font-bold text-amber-400 bg-amber-950/70 border border-amber-500/30 px-1.5 py-0.5 rounded font-mono flex items-center gap-0.5">
                <Zap size={9} className="text-amber-400 fill-amber-400" /> Nota activa
              </span>
            )}
          </div>
          <p className={`leading-relaxed font-sans transition-all duration-200 whitespace-pre-line ${
            isMotionMode ? 'text-base xs:text-lg text-white font-black' : 'text-xs text-slate-200 font-medium'
          }`}>
            {activeDrill.description || 'Sense descripció.'}
          </p>
          {activeDrill.notes && !isUltraLightMode && (
            <div className="pt-1.5 border-t border-slate-800/80 flex items-start gap-1.5 text-amber-300">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-amber-400 shrink-0 mt-0.5">Observació:</span>
              <span className={`leading-snug ${isMotionMode ? 'text-sm font-bold text-amber-200' : 'text-xs text-amber-200/90'}`}>{activeDrill.notes}</span>
            </div>
          )}
        </div>

        {/* 2. TACTICAL BOARD DISPLAY OR SPECIAL POSTER (GRAFISME - ORDERED IMMEDIATELY AFTER DESCRIPTION) */}
        {activeDrill.isVirtual ? (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-inner min-h-64 flex flex-col justify-center items-center">
            {activeDrill.virtualType === 'hydration' ? (
              <>
                <div className="w-20 h-20 bg-cyan-500/15 text-cyan-400 rounded-full flex items-center justify-center animate-bounce">
                  <span className="text-4xl">💧</span>
                </div>
                <h4 className="text-lg font-black text-cyan-300 uppercase tracking-wide">Descans d'Hidratació</h4>
                <p className="text-xs text-slate-300 max-w-xs leading-relaxed font-sans">
                  Beu aigua ràpid, recupera l’alè i escolta els ajustos táctics de l’entrenador per a la segona meitat!
                </p>
              </>
            ) : (
              <>
                <div className="w-20 h-20 bg-orange-500/15 text-orange-400 rounded-full flex items-center justify-center animate-pulse">
                  <span className="text-4xl">🏀</span>
                </div>
                <h4 className="text-lg font-black text-orange-300 uppercase tracking-wide font-sans">Ronda de Tirs Lliures</h4>
                <p className="text-xs text-slate-300 max-w-xs leading-relaxed font-sans font-medium">
                  Tir lliure de competició: 10 llançaments per parella. Concentració, relaxació i mecànica de llançament perfecte!
                </p>
              </>
            )}
          </div>
        ) : (
          <div id="mobile-tactical-container" className={`space-y-2 relative ${sessionTimerRunning ? '-mx-3.5 sm:mx-0' : '-mx-4 sm:mx-0'}`}>
            {/* Header label for Diagram */}
            <div className={`flex items-center justify-between ${sessionTimerRunning ? 'px-3.5 sm:px-0' : 'px-4 sm:px-0'}`}>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <span>Esquema de l'Exercici (Grafisme)</span>
                {activeBoardStates.length > 1 && (
                  <span className="text-[9px] bg-orange-650 text-white font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider font-mono">
                    Grafisme {activeBoardIndex + 1} de {activeBoardStates.length}
                  </span>
                )}
              </label>
              {!isUltraLightMode && (
                <button
                  id="btn-expand-board"
                  onClick={() => setIsFullscreenBoard(!isFullscreenBoard)}
                  className="text-xs text-orange-400 hover:text-orange-300 flex items-center gap-1 cursor-pointer py-0.5 font-sans"
                >
                  {isFullscreenBoard ? (
                    <>
                      <Minimize size={11} /> Reducir
                    </>
                  ) : (
                    <>
                      <Expand size={11} /> Pantalla Completa
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Quick Slide Navigation Tabs */}
            {activeBoardStates.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto py-1 px-5 sm:px-0 select-none no-scrollbar">
                {activeBoardStates.map((_, bIdx) => (
                  <button
                    key={bIdx}
                    onClick={() => setActiveBoardIndex(bIdx)}
                    className={`px-3 py-1 rounded text-[10px] font-black uppercase tracking-wider transition cursor-pointer shrink-0 ${
                      activeBoardIndex === bIdx
                        ? 'bg-orange-500 text-white shadow'
                        : 'bg-slate-900 border border-slate-800 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    Graf. {bIdx + 1}
                  </button>
                ))}
              </div>
            )}

            {/* Interactive tactile board wrapper (Grafismo) */}
            <TacticalBoardContainer
              currentBS={currentBS}
              isFullscreenBoard={isFullscreenBoard}
              activeBoardStates={activeBoardStates}
              activeBoardIndex={activeBoardIndex}
              setActiveBoardIndex={setActiveBoardIndex}
              setIsFullscreenBoard={setIsFullscreenBoard}
              isUltraLightMode={isUltraLightMode}
            />
          </div>
        )}

        {/* 3. SECONDARY DRILL DETAILS: FOCUS POINTS & COURT RULES (PLACED AFTER GRAFISME) */}
        {((!isUltraLightMode && activeDrill.objectives && activeDrill.objectives.length > 0) || (!isUltraLightMode && activeDrill.setupInstructions)) && (
          <div className="space-y-3 pt-1">
            {/* Objectives Bullet points checklists */}
            {activeDrill.objectives && activeDrill.objectives.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2.5 shadow-xs">
                <h4 className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1 border-b border-slate-800 pb-1.5 shrink-0">
                  <Users size={12} className="text-sky-400" />
                  Punts de Focus (Nivell A)
                </h4>
                <ul className="space-y-2">
                  {activeDrill.objectives.map((obj, i) => (
                    <li key={i} className="flex items-start gap-2 text-slate-100">
                      <span className={`rounded-md bg-slate-800 border border-slate-700 text-slate-300 font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                        isMotionMode ? 'w-5 h-5 text-[10px]' : 'w-4 h-4 text-[9px]'
                      }`}>
                        {i + 1}
                      </span>
                      <span className={`leading-relaxed transition-all duration-200 ${
                        isMotionMode ? 'text-sm text-sky-200 font-black' : 'text-xs text-slate-200 font-medium'
                      }`}>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Setup Instructions */}
            {activeDrill.setupInstructions && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-1.5 shadow-xs">
                <h4 className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1">
                  <NotebookText size={12} className="text-yellow-400" />
                  Normes o Restriccions de Pista
                </h4>
                <p className={`leading-relaxed font-sans italic transition-all duration-200 ${
                  isMotionMode ? 'text-sm font-bold text-yellow-300' : 'text-xs text-slate-300'
                }`}>
                  "{activeDrill.setupInstructions}"
                </p>
              </div>
            )}
          </div>
        )}

        {/* 4. INTENSITY MONITORING & PEAK EFFORT CONTROL (Hidden in Basic Mode & Hidden when 75' Session is active) */}
        {!activeDrill.isVirtual && !isUltraLightMode && !sessionTimerRunning && (
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-orange-500/20 rounded-xl p-3 shadow-md relative overflow-hidden transition-all">
            <div 
              className="flex items-center justify-between cursor-pointer select-none"
              onClick={() => setIsIntensityExpanded(!isIntensityExpanded)}
            >
              <div className="flex items-center gap-2">
                <span className="text-sm">🔥</span>
                <span className="text-[11px] uppercase font-bold text-orange-400 font-mono tracking-wide">
                  Control d'Intensitat
                </span>
                {intensityPeaks[activeDrill.id] ? (
                  <span className="px-2 py-0.5 bg-orange-500/20 text-orange-400 border border-orange-500/30 rounded-full text-[8px] font-bold font-mono tracking-wide">
                    ⚡ PIC ({intensityPeaks[activeDrill.id].intensityLabel})
                  </span>
                ) : (
                  <span className="px-2 py-0.5 bg-slate-800 text-slate-400 rounded-full text-[8px] font-bold font-mono tracking-wide">
                    SENSE MARCAR
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-slate-400 hover:text-white transition">
                <span className="text-[9px] uppercase font-bold text-slate-500 font-mono">
                  {isIntensityExpanded ? 'Plegar' : 'Configurar'}
                </span>
                {isIntensityExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </div>
            </div>

            {/* Collapsible Panel Content */}
            {isIntensityExpanded && (
              <div className="mt-3 pt-3 border-t border-slate-800 space-y-3 animate-in fade-in duration-200">
                <div className="flex items-center justify-between gap-4">
                  {/* Counting stopwatch */}
                  <div className="flex flex-col">
                    <span className="text-[8px] uppercase font-bold text-slate-400 tracking-wider font-mono">Temps de Treball Actiu</span>
                    <div className="flex items-baseline gap-1.5 mt-0.5">
                      <span className="text-2xl font-black font-mono tracking-tighter text-white">
                        {formatTime(intensityElapsed)}
                      </span>
                      <span className="text-[9px] text-slate-500 font-bold font-mono uppercase">Cronòmetre</span>
                    </div>
                  </div>

                  {/* Manual stopwatch override controls */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIntensityTimerRunning(!intensityTimerRunning);
                      }}
                      className={`p-2 rounded-xl transition active:scale-95 flex items-center justify-center cursor-pointer ${
                        intensityTimerRunning ? 'bg-orange-600 text-white shadow-lg shadow-orange-500/20' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                      title={intensityTimerRunning ? "Pausar cronòmetre d'intensitat" : "Iniciar cronòmetre d'intensitat"}
                    >
                      {intensityTimerRunning ? <Pause size={13} strokeWidth={3} /> : <Play size={13} strokeWidth={3} />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIntensityElapsed(0);
                        setIntensityTimerRunning(false);
                      }}
                      className="p-2 bg-slate-850 hover:bg-slate-800 text-slate-450 hover:text-slate-200 rounded-xl transition active:scale-95 cursor-pointer flex items-center justify-center"
                      title="Reiniciar cronòmetre d'intensitat"
                    >
                      <RotateCcw size={12} />
                    </button>
                  </div>
                </div>

                {/* Intensity Level selector */}
                <div className="space-y-1.5 bg-slate-950/40 p-2.5 rounded-xl border border-slate-850">
                  <div className="flex items-center justify-between text-[9px] font-sans font-bold uppercase tracking-wider">
                    <span className="text-slate-400">Nivell de pic previst:</span>
                    <span className="text-orange-400 font-extrabold font-mono">
                      {selectedIntensityLevel === 1 && '🟢 BAIX (Regeneratiu)'}
                      {selectedIntensityLevel === 2 && '🟡 MODERAT (Aeròbic)'}
                      {selectedIntensityLevel === 3 && '🟠 ALTA INTENSITAT'}
                      {selectedIntensityLevel === 4 && '🔴 MOLT ALTA (Llàctic)'}
                      {selectedIntensityLevel === 5 && '💀 MÀXIM ESFORÇ (Pic)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 justify-between">
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedIntensityLevel(lvl);
                        }}
                        className={`flex-1 py-1 text-[10px] font-black rounded-lg transition-all duration-150 border active:scale-95 cursor-pointer ${
                          selectedIntensityLevel === lvl
                            ? 'bg-orange-500 text-slate-950 border-orange-400 font-black scale-[1.03] shadow-md shadow-orange-500/10'
                            : 'bg-slate-900 border-slate-850 text-slate-400 hover:bg-slate-800 hover:text-slate-250'
                        }`}
                      >
                        {lvl} {lvl === 5 ? '🔥' : lvl === 1 ? '🍃' : ''}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mark Peak Effort Trigger Button */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMarkPeakEffort();
                    }}
                    className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 text-slate-950 font-black text-xs uppercase tracking-widest rounded-xl transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-orange-500/15 hover:shadow-orange-500/25"
                  >
                    <span>🔥 MARCAR PIC D'ESFORÇ EXERCICI</span>
                  </button>
                </div>

                {/* Recorded Peak details */}
                {intensityPeaks[activeDrill.id] && (
                  <div className="bg-orange-500/10 border border-orange-500/20 rounded-xl px-3.5 py-2 text-xs flex items-center justify-between text-orange-200 animate-in fade-in slide-in-from-top-1 duration-200">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">⏱️</span>
                      <div>
                        <span className="text-[9px] text-slate-400 block font-bold uppercase tracking-wider leading-none">Pic d'esforç registrat</span>
                        <span className="text-[11px] font-semibold mt-0.5 block">
                          Assolit al minut <strong className="font-black text-orange-400 font-mono text-xs">{intensityPeaks[activeDrill.id].peakTime}</strong> amb intensitat <strong className="font-extrabold text-white">{intensityPeaks[activeDrill.id].intensityLabel}</strong>.
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const updated = { ...intensityPeaks };
                        delete updated[activeDrill.id];
                        setIntensityPeaks(updated);
                        localStorage.setItem(`basket_planner_intensity_peaks_${session.id}`, JSON.stringify(updated));
                        triggerLocalToast("🗑️ Pic d'esforç esborrat.");
                      }}
                      className="text-slate-400 hover:text-rose-400 font-extrabold transition text-[11px] px-1.5 py-1 cursor-pointer"
                      title="Eliminar registre de pic"
                    >
                      Esborrar
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* STICKY QUICK NAVIGATION BAR WITH FAST RETURN TO PREVIOUS STEP */}
      <div id="mobile-sticky-step-nav" className="sticky bottom-0 left-0 right-0 p-2.5 sm:p-3 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 flex items-center justify-between gap-2.5 shadow-2xl z-30">
        {isScreenLocked ? (
          <div className="flex-1 flex items-center justify-between gap-3 bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-2">
            <div className="flex items-center gap-2">
              <Lock size={15} className="text-amber-400 animate-pulse" />
              <div className="text-left">
                <span className="text-xs font-black text-amber-300 uppercase tracking-wide block leading-tight">
                  Pantalla Bloquejada
                </span>
                <span className="text-[9px] text-amber-200/80 font-medium flex items-center gap-1">
                  <Sun size={9} className="text-emerald-400 inline shrink-0" />
                  <span>Pantalla encesa contínua ({sessionTimerRunning ? `75′: ${formatTime(sessionTimeLeft)}` : formatTime(timeLeft)})</span>
                </span>
              </div>
            </div>
            <button
              type="button"
              id="btn-unlock-screen-bottom"
              onClick={() => {
                setIsScreenLocked(false);
                triggerLocalToast('🔓 Pantalla desbloquejada');
              }}
              className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black text-xs uppercase tracking-wider rounded-lg shadow cursor-pointer transition flex items-center gap-1.5"
            >
              <Unlock size={14} strokeWidth={2.5} />
              <span>Desbloquejar</span>
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              id="btn-sticky-prev-drill"
              onClick={prevDrill}
              disabled={safeActiveIndex === 0}
              className="flex-1 py-2.5 px-3 bg-slate-800 hover:bg-slate-750 disabled:opacity-25 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer border-2 border-slate-700 shadow-md"
              title="Tornar al pas anterior ràpidament"
            >
              <ChevronLeft size={18} strokeWidth={3.5} className="text-orange-400" />
              <span>Pas anterior</span>
            </button>

            <button
              type="button"
              onClick={() => toggleDrillCompleted(safeActiveIndex)}
              className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer border shrink-0 ${
                completedDrillIndices.includes(safeActiveIndex)
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 hover:bg-emerald-500/30'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
              }`}
              title="Marcar exercici com a completat"
            >
              <Check size={16} strokeWidth={3.5} className={completedDrillIndices.includes(safeActiveIndex) ? 'text-emerald-400' : 'text-slate-400'} />
              <span className="hidden xs:inline">{completedDrillIndices.includes(safeActiveIndex) ? 'Fet' : 'Fet'}</span>
            </button>

            <button
              type="button"
              id="btn-sticky-next-drill"
              onClick={nextDrill}
              disabled={safeActiveIndex === drillsInSession.length - 1}
              className="flex-1 py-2.5 px-3 bg-orange-600 hover:bg-orange-500 disabled:opacity-25 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer border border-orange-500 shadow-lg shadow-orange-600/30"
              title="Passar al següent pas"
            >
              <span>{safeActiveIndex === drillsInSession.length - 1 ? 'Últim pas' : 'Següent pas'}</span>
              <ChevronRight size={18} strokeWidth={3.5} />
            </button>
          </>
        )}
      </div>

      {/* QUICK FOOTER DOTS TRACKER (Hidden in Motion-Pista Mode for clutter-free scrolling) */}
      {!isMotionMode && (
        <div id="mobile-dots-indicator" className="py-3 bg-slate-900 border-t border-slate-800 flex items-center justify-center gap-1.5 shrink-0">
          {drillsInSession.map((item, i) => {
            const rawCat = item.category || 'Atac';
            const itemNormCat = ['Atac', 'Defensa', 'Transició', 'Físico', 'Competència', 'Escalfament'].includes(rawCat) ? rawCat : 'Atac';
            const colorClass = itemNormCat === 'Atac' 
              ? (safeActiveIndex === i ? 'bg-orange-500 ring-2 ring-orange-500 scale-125' : 'bg-orange-500/40')
              : itemNormCat === 'Defensa'
                ? (safeActiveIndex === i ? 'bg-rose-500 ring-2 ring-rose-500 scale-125' : 'bg-rose-500/40')
                : itemNormCat === 'Transició'
                  ? (safeActiveIndex === i ? 'bg-sky-500 ring-2 ring-sky-500 scale-125' : 'bg-sky-500/40')
                  : itemNormCat === 'Físico'
                    ? (safeActiveIndex === i ? 'bg-amber-500 ring-2 ring-amber-500 scale-125' : 'bg-amber-500/40')
                    : itemNormCat === 'Competència'
                      ? (safeActiveIndex === i ? 'bg-purple-500 ring-2 ring-purple-500 scale-125' : 'bg-purple-500/40')
                      : (safeActiveIndex === i ? 'bg-emerald-500 ring-2 ring-emerald-500 scale-125' : 'bg-emerald-500/40');
            return (
              <button
                key={i}
                onClick={() => {
                  if (isScreenLocked) {
                    triggerLocalToast('🔒 Pantalla bloquejada. Desbloqueja per navegar.');
                    return;
                  }
                  setActiveDrillIndex(i);
                }}
                type="button"
                className={`w-2 h-2 rounded-full cursor-pointer transition-all duration-300 ${colorClass}`}
              />
            );
          })}
        </div>
      )}
        </>
      )}

      {/* SESSION EDITOR DRAWER IN MOBILE VIEW REMOVED FOR PISTA READ-ONLY MODE */}
      {toast && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 bg-slate-900/95 border border-orange-500/40 text-white font-sans font-extrabold px-5 py-3 rounded-full shadow-2xl flex items-center gap-2 z-[9999] animate-in fade-in slide-in-from-bottom-3 duration-200 backdrop-blur-md">
          <span className="text-orange-400 animate-bounce">🔥</span>
          <span className="text-[11px] uppercase tracking-wide">{toast}</span>
        </div>
      )}

      {/* Post-Training Performance Summary Modal */}
      {showPerformanceSummary && (
        <PerformanceSummaryModal
          session={session}
          drills={drills}
          completedDrillIndices={completedDrillIndices}
          onClose={() => setShowPerformanceSummary(false)}
          onToggleCompleteSession={onToggleCompleteSession}
          isCompleted={isSessionCompleted}
        />
      )}

      {/* Simplified A4 Session PDF Modal */}
      <SimplifiedSessionPdfModal
        isOpen={showSimplifiedPdfModal}
        onClose={() => setShowSimplifiedPdfModal(false)}
        session={session}
        drills={drills}
        teamLabel={selectedTeam === 'senior' ? 'Sènior Masculí • FCBQ' : 'Júnior A Masculí • Nivell A (FCBQ)'}
        triggerToast={triggerLocalToast}
      />

    </div>
  );
}
