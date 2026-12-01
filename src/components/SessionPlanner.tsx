import React, { useState, useEffect } from 'react';
import { 
  Clock, 
  Plus, 
  Trash2, 
  ChevronUp, 
  ChevronDown, 
  Sparkles, 
  NotebookPen, 
  Flame, 
  ShieldAlert, 
  Smartphone,
  CalendarDays,
  CalendarCheck2,
  CalendarClock,
  FileCheck2,
  ListRestart,
  GripVertical,
  X,
  Search,
  Filter,
  Printer,
  Star,
  BookOpen,
  Bookmark,
  Copy,
  Save,
  Activity,
  Gauge,
  FileText
} from 'lucide-react';
import { Drill, TrainingSession, DrillCategory, SessionCompletion, WeeklyPlan, SessionTemplate } from '../types';
import { getDrillColorProfile } from '../lib/drillColors';
import TacticalBoard from './TacticalBoard';
import SessionTemplatesModal from './SessionTemplatesModal';
import PerformanceSummaryModal from './PerformanceSummaryModal';
import SimplifiedSessionPdfModal from './SimplifiedSessionPdfModal';

const EMPTY_BOARD = { paths: [], pins: [] };
const NOOP_CHANGE = () => {};

const formatSessionBadge = (id: string) => {
  const match = id.match(/^dia(\d+)$/i);
  if (match) return `S${match[1]}`;
  if (id.startsWith('sess-post-match')) return 'POST';
  return 'EXT';
};

const FALLBACK_DRILL_METADATA: Record<string, { title: string; category: DrillCategory; description?: string; setupInstructions?: string }> = {
  'drill-rueda-11': {
    title: "Roda d'11 de Contraatac Continuat",
    category: 'Transició',
    description: "Roda clàssica d'11 jugadors per treballar la velocitat de transició, passada ràpida de sortida i finalització en safata.",
    setupInstructions: "Tres files a camp defensiu, sortida amb primer passe ràpid i transició veloç."
  },
  'drill-press-break': {
    title: "Sortida de Pressió 1-3-1",
    category: 'Atac',
    description: "Estructura tàctica per trencar línies de pressió a tota pista amb recepcions al centre i obertura.",
    setupInstructions: "Disposició 1-3-1 a tota pista contra defensa pressionant."
  },
  'drill-rueda-tiro-competitiva': {
    title: "Roda de Tir Competitiva",
    category: 'Atac',
    description: "Sèries de tir exterior sota pressió de temps i objectius d'encert."
  },
  'drill-junior-transicion-3x2': {
    title: "3x2 Continu amb Retorn en 2x1",
    category: 'Transició',
    description: "Treball de superioritat i inferioritat numèrica amb balanç defensiu ràpid."
  },
  'drill-spacing-junior-spacing': {
    title: "Espaiat de Joc Dinàmic (4 Oberts)",
    category: 'Atac',
    description: "Ocupació racional del perímetre i línies de passe."
  },
  'drill-defensa-shell': {
    title: "Roda de Defensa Shell 4x4",
    category: 'Defensa',
    description: "Posicionament defensiu en ajuda, costat fort i costat feble."
  },
  'drill-pnr-def': {
    title: "Defensa de Pick & Roll Central Drop",
    category: 'Defensa',
    description: "Normes defensives per al bloqueig directe central."
  },
  'drill-5v5-real': {
    title: "Joc Real 5v5 - Transició i Joc Continu",
    category: 'Atac',
    description: "Partit d'entrenament 5v5 amb focus en transició i balanç."
  }
};

export function getEnhancedSessionDrills(
  sessionDrills: { drillId: string; duration: number; notes?: string }[],
  allDrills: Drill[]
): any[] {
  if (!sessionDrills || sessionDrills.length === 0) return [];

  return sessionDrills.map((sd, index) => {
    const isHydration = sd.drillId === 'virtual-hydration' || sd.drillId.startsWith('virtual-hydration');
    const isFreeThrows = sd.drillId === 'virtual-freethrows' || sd.drillId.startsWith('virtual-freethrows');

    if (isHydration) {
      return {
        ...sd,
        id: `hydration-${index}`,
        title: 'Descans d’Hidratació',
        category: 'Físico' as DrillCategory,
        concept: 'HIDRATACIÓ',
        duration: sd.duration || 3,
        setupInstructions: 'Tot l’equip corre a banquetes. Hidratació ràpida (90 segons) i retorn ràpid.',
        description: 'Pausa de seguretat distribuïda per garantir la correcta hidratació durant la sessió.',
        boardState: { paths: [], pins: [] },
        objectives: ['Hidratació', 'Recuperació cardíaca'],
        isVirtual: true,
        virtualType: 'hydration' as const,
        realIndex: index
      };
    }

    if (isFreeThrows) {
      return {
        ...sd,
        id: `freethrows-${index}`,
        title: 'Tirs Lliures de Recuperació Activa',
        category: 'Tiro' as DrillCategory,
        concept: 'REC. ACTIVA',
        duration: sd.duration || 4,
        setupInstructions: 'Llançaments de lliures per l’equip (en parelles, 10 llançaments cadascun).',
        description: 'Llançament de tirs lliures en condicions de fatiga acumulada simulada.',
        boardState: { paths: [], pins: [] },
        objectives: ['Sota fatiga extrema', 'Tècnica de tir lliure'],
        isVirtual: true,
        virtualType: 'freethrows' as const,
        realIndex: index
      };
    }

    // Regular drill
    const originalDrill = allDrills.find(d => d.id === sd.drillId);
    const fallbackMeta = FALLBACK_DRILL_METADATA[sd.drillId];
    const drillDuration = sd.duration || originalDrill?.duration || 10;
    return {
      ...sd,
      id: `${sd.drillId}-${index}`,
      title: originalDrill?.title || fallbackMeta?.title || 'Exercici d’Entrenament',
      category: originalDrill?.category || fallbackMeta?.category || 'Atac',
      concept: originalDrill?.concept,
      setupInstructions: originalDrill?.setupInstructions || fallbackMeta?.setupInstructions || '',
      description: originalDrill?.description || fallbackMeta?.description || '',
      objectives: originalDrill?.objectives || [],
      materials: originalDrill?.materials || [],
      playersNeeded: originalDrill?.playersNeeded || 0,
      boardState: originalDrill?.boardState || { paths: [], pins: [] },
      boardStates: originalDrill?.boardStates,
      originalDuration: originalDrill?.duration || 10,
      duration: drillDuration,
      isVirtual: false,
      realIndex: index
    };
  });
}

interface SessionPlannerProps {
  session: TrainingSession;
  drills: Drill[];
  onChangeSession: (updatedSession: TrainingSession) => void;
  onNavigateToMobile: () => void;
  onPreviewDrill: (drill: Drill) => void;
  completions: SessionCompletion[];
  activePlan: WeeklyPlan;
  onToggleCompleteSession: (sessionId: string) => void;
  onAddRepetition: (sessionId: string) => void;
  onRemoveRepetition: (completionId: string) => void;
  onClearRepetitions: (sessionId: string) => void;
  onDuplicateSession: (sourceSessionId: string, targetSessionId: string) => void;
  allSessions?: Record<string, TrainingSession>;
  onDeleteDrill?: (drillId: string) => void;
  triggerToast?: (msg: string) => void;
  favoriteDrillIds?: string[];
  onToggleFavorite?: (drillId: string) => void;
  sessionTemplates?: SessionTemplate[];
  onApplyTemplateToSession?: (template: SessionTemplate, targetSessionId: string) => void;
  onSaveCurrentSessionAsTemplate?: (name: string, category: string, description?: string, customSession?: TrainingSession) => void;
  onCreateTemplateFromScratch?: (newTpl: Omit<SessionTemplate, 'id'>) => void;
  onDeleteTemplate?: (templateId: string) => void;
  onOpenMatchNotes?: (dateIndex?: number) => void;
  onForceSaveSession?: () => void;
}

export default function SessionPlanner({ 
  session, 
  drills, 
  onChangeSession, 
  onNavigateToMobile, 
  onPreviewDrill,
  completions,
  activePlan,
  onToggleCompleteSession,
  onAddRepetition,
  onRemoveRepetition,
  onClearRepetitions,
  onDuplicateSession,
  allSessions,
  onDeleteDrill,
  triggerToast,
  favoriteDrillIds = [],
  onToggleFavorite,
  sessionTemplates = [],
  onApplyTemplateToSession,
  onSaveCurrentSessionAsTemplate,
  onCreateTemplateFromScratch,
  onDeleteTemplate,
  onOpenMatchNotes,
  onForceSaveSession
}: SessionPlannerProps) {
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [templatesModalInitialTab, setTemplatesModalInitialTab] = useState<'library' | 'save_current' | 'create_new'>('library');
  const [sessionNotes, setSessionNotes] = useState<string>('');
  const [activeNoteEditId, setActiveNoteEditId] = useState<string | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [touchStartY, setTouchStartY] = useState<number | null>(null);
  const [plannerCategoryFilter, setPlannerCategoryFilter] = useState<string>('Tots');
  const [plannerSearchQuery, setPlannerSearchQuery] = useState<string>('');
  const [drillQuickNotes, setDrillQuickNotes] = useState<Record<string, string>>({});
  const [showDuplicateDropdown, setShowDuplicateDropdown] = useState(false);
  const [drillToDelete, setDrillToDelete] = useState<Drill | null>(null);
  const [showClearSessionConfirm, setShowClearSessionConfirm] = useState(false);
  const [duplicateTargetSession, setDuplicateTargetSession] = useState<{ sourceId: string; targetId: string; targetBadge: string; targetLabel: string; drillsCount: number } | null>(null);
  const [pendingPreset, setPendingPreset] = useState<'balanced' | 'defensive' | 'preMatch' | null>(null);
  const [showPdfTipBanner, setShowPdfTipBanner] = useState(false);

  // State for show print preview mode
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [showSimplifiedPdfModal, setShowSimplifiedPdfModal] = useState(false);

  // State for Performance Summary Modal (Post-Training RPE)
  const [showPerformanceSummary, setShowPerformanceSummary] = useState(false);

  // Discreet state to show category distribution graph (defaults to false for 100% "disimulado" look)
  const [showCategoryChart, setShowCategoryChart] = useState(false);

  // Completion calculation helpers
  const completedSessionIds = completions
    .filter(c => c.planId === activePlan.id)
    .map(c => c.sessionId);

  const getSessionCompletionsCount = (sessId: string) => {
    return completions.filter(c => c.planId === activePlan.id && c.sessionId === sessId).length;
  };

  const isCurrentSessionCompleted = completedSessionIds.includes(session.id);
  const currentSessionRepetitions = getSessionCompletionsCount(session.id);
  const cycleTotalPracticeCount = completions.filter(c => c.planId === activePlan.id).length;

  const activeDrillsInSession = session.drills.map(sd => {
    const originalDrill = drills.find(d => d.id === sd.drillId);
    return {
      ...sd,
      // Fallbacks if drill was deleted from db
      title: originalDrill?.title || 'Ejercicio No Encontrado',
      category: originalDrill?.category || 'Atac',
      setupInstructions: originalDrill?.setupInstructions || '',
      originalDuration: originalDrill?.duration || 10
    };
  });

  const enhancedDrillsInSession = getEnhancedSessionDrills(session.drills, drills);
  const totalTime = enhancedDrillsInSession.reduce((acc, curr) => acc + curr.duration, 0);
  const TIME_LIMIT = 75; // 1 hour 15 minutes = 75 minutes

  // Trigger a visual warning (toast) when exactly 5 minutes are remaining (i.e., totalTime is exactly 70 minutes)
  useEffect(() => {
    if (totalTime === 70) {
      if (triggerToast) {
        triggerToast("⏳ Alerta: Falten només 5 minuts per arribar al límit de 75 minuts de la sessió! (Temps actual: 70 minuts)");
      }
    }
  }, [totalTime, triggerToast]);

  // Handle adding drill to active session
  const handleAddDrillToSession = (drillId: string, customNotes?: string) => {
    const originalDrill = drills.find(d => d.id === drillId);
    if (!originalDrill) return;

    const newDrillRef = {
      drillId,
      duration: originalDrill.duration,
      notes: customNotes || ''
    };

    const updatedDrills = [...session.drills, newDrillRef];
    onChangeSession({
      ...session,
      drills: updatedDrills,
      totalDuration: updatedDrills.reduce((acc, curr) => acc + curr.duration, 0)
    });
  };

  // Helper to translate visible real drill index to its actual index in session.drills
  const getSessionDrillIndex = (realIdx: number): number => {
    return realIdx;
  };

  // Handle removing drill from session
  const handleRemoveDrill = (index: number) => {
    const updatedDrills = session.drills.filter((_, idx) => idx !== index);
    onChangeSession({
      ...session,
      drills: updatedDrills,
      totalDuration: updatedDrills.reduce((acc, curr) => acc + curr.duration, 0)
    });
  };

  // Adjust specific duration inside the session
  const handleDurationChange = (index: number, newDur: number) => {
    const updatedDrills = session.drills.map((d, idx) => 
      idx === index ? { ...d, duration: Math.max(1, newDur) } : d
    );
    onChangeSession({
      ...session,
      drills: updatedDrills,
      totalDuration: updatedDrills.reduce((acc, curr) => acc + curr.duration, 0)
    });
  };

  // Edit drill specific custom session note
  const handleNoteSave = (index: number, note: string) => {
    const updatedDrills = session.drills.map((d, idx) => 
      idx === index ? { ...d, notes: note } : d
    );
    onChangeSession({
      ...session,
      drills: updatedDrills,
      totalDuration: updatedDrills.reduce((acc, curr) => acc + curr.duration, 0)
    });
    setActiveNoteEditId(null);
  };

  // Reorder drills in session
  const moveDrill = (index: number, direction: 'up' | 'down') => {
    const numDrills = session.drills.length;

    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === numDrills - 1) return;

    const targetIdx = direction === 'up' ? index - 1 : index + 1;

    const updatedDrills = [...session.drills];
    
    // Swap
    const temp = updatedDrills[index];
    updatedDrills[index] = updatedDrills[targetIdx];
    updatedDrills[targetIdx] = temp;

    onChangeSession({
      ...session,
      drills: updatedDrills,
      totalDuration: updatedDrills.reduce((acc, d) => acc + d.duration, 0)
    });
  };

  // Drag and drop reordering
  const handleDragReorder = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;

    const updatedDrills = [...session.drills];
    const [draggedItem] = updatedDrills.splice(fromIndex, 1);
    updatedDrills.splice(toIndex, 0, draggedItem);

    onChangeSession({
      ...session,
      drills: updatedDrills,
      totalDuration: updatedDrills.reduce((acc, d) => acc + d.duration, 0)
    });
  };

  // Touch-drag support for mobile reordering
  const handleTouchStart = (e: React.TouchEvent, index: number) => {
    const target = e.target as HTMLElement;
    // Don't drag if touching interactive components
    if (
      target.closest('button') || 
      target.closest('input') || 
      target.closest('textarea') || 
      target.closest('select') ||
      target.closest('a')
    ) {
      return;
    }
    setDraggedIndex(index);
    setDragOverIndex(index);
    setTouchStartY(e.touches[0].clientY);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (draggedIndex === null) return;
    const touch = e.touches[0];
    
    // Determine the element under the user's finger
    const elem = document.elementFromPoint(touch.clientX, touch.clientY);
    const targetItem = elem?.closest('[data-index]');
    if (targetItem) {
      const targetIndex = parseInt(targetItem.getAttribute('data-index') || '', 10);
      if (!isNaN(targetIndex) && targetIndex !== dragOverIndex) {
        setDragOverIndex(targetIndex);
      }
    }
    
    // Prevent screen scroll only if dragging from the dedicated grip handle or when dragging is active
    if (touchStartY !== null) {
      const diffY = Math.abs(touch.clientY - touchStartY);
      if (diffY > 5) {
        if (e.cancelable) {
          e.preventDefault();
        }
      }
    }
  };

  const handleTouchEnd = () => {
    if (draggedIndex !== null && dragOverIndex !== null && draggedIndex !== dragOverIndex) {
      handleDragReorder(draggedIndex, dragOverIndex);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
    setTouchStartY(null);
  };

  // Execute presets tailored specifically for Junior A Catalan League
  const executeLoadPreset = (presetType: 'balanced' | 'defensive' | 'preMatch') => {
    let presetDrills: { drillId: string; duration: number; notes: string }[] = [];

    if (presetType === 'balanced') {
      const r11 = drills.find(d => d.id === 'drill-rueda-11')?.id || drills[0]?.id;
      const pnr = drills.find(d => d.id === 'drill-pnr-def')?.id || drills[1]?.id;
      const press = drills.find(d => d.id === 'drill-press-break')?.id || drills[2]?.id;
      const shot = drills.find(d => d.id === 'drill-rueda-tiro-competitiva')?.id || drills[3]?.id;

      if (r11) presetDrills.push({ drillId: r11, duration: 12, notes: 'Saca el balón con rabia. Comunicación vocal intensa de Nivel A.' });
      presetDrills.push({ drillId: 'virtual-hydration', duration: 3, notes: 'Descans ràpid, hidratació i explicació de conceptes de Pick and Roll Drop.' });
      if (pnr) presetDrills.push({ drillId: pnr, duration: 15, notes: 'Forzar siempre por la banda (ICE). Ayuda del pivot del fondo.' });
      presetDrills.push({ drillId: 'virtual-freethrows', duration: 4, notes: '10 tirs lliures per parella en condicions de fatiga moderada.' });
      if (press) presetDrills.push({ drillId: press, duration: 15, notes: 'Romper sin botar las esquinas traseras. Posesiones cortas.' });
      if (shot) presetDrills.push({ drillId: shot, duration: 11, notes: 'Tiros libres de castigo al equipo perdedor.' });
      
      const sys = drills.find(d => d.category === 'Atac')?.id;
      if (sys && sys !== press) {
        presetDrills.push({ drillId: sys, duration: 15, notes: 'Juego real 5v5 con arbitraje riguroso para meter presión de partido.' });
      } else if (drills[0]?.id) {
        presetDrills.push({ drillId: drills[0].id, duration: 15, notes: 'Juego real 5v5 libre pero anotando solo canastas en transición rápida.' });
      }
    } else if (presetType === 'defensive') {
      const press = drills.find(d => d.id === 'drill-press-break')?.id || drills[2]?.id;
      const pnr = drills.find(d => d.id === 'drill-pnr-def')?.id || drills[1]?.id;
      const r11 = drills.find(d => d.id === 'drill-rueda-11')?.id || drills[0]?.id;

      if (r11) presetDrills.push({ drillId: r11, duration: 10, notes: 'Calentar piernas, flexiones si se cae el balón.' });
      presetDrills.push({ drillId: 'virtual-hydration', duration: 3, notes: 'Hidratació ràpida a banquetes abans de treball de pnr.' });
      if (pnr) presetDrills.push({ drillId: pnr, duration: 20, notes: 'Insistir en contacto en los bloqueos directos.' });
      presetDrills.push({ drillId: 'virtual-freethrows', duration: 4, notes: 'Tirs de fatiga per baixar les pulsacions d’exigència.' });
      if (press) presetDrills.push({ drillId: press, duration: 20, notes: 'Presionar después de canasta. Dos contra uno agresivo.' });
      if (drills[3]?.id) presetDrills.push({ drillId: drills[3].id, duration: 10, notes: 'Tiro de perimetro bajo pulsaciones altas.' });
      if (drills[0]?.id) presetDrills.push({ drillId: drills[0].id, duration: 8, notes: 'Tancament de balanç defensiu a pista sencera.' });
    } else if (presetType === 'preMatch') {
      const shot = drills.find(d => d.id === 'drill-rueda-tiro-competitiva')?.id || drills[3]?.id;
      const press = drills.find(d => d.id === 'drill-press-break')?.id || drills[2]?.id;
      const r11 = drills.find(d => d.id === 'drill-rueda-11')?.id || drills[0]?.id;

      if (r11) presetDrills.push({ drillId: r11, duration: 10, notes: 'Estiramiento dinámico activo.' });
      presetDrills.push({ drillId: 'virtual-hydration', duration: 3, notes: 'Pausa tàctica per explicar directrius de partit.' });
      if (shot) presetDrills.push({ drillId: shot, duration: 15, notes: 'Series de 5 triples seguidos desde 5 posiciones distintas.' });
      presetDrills.push({ drillId: 'virtual-freethrows', duration: 4, notes: 'Rutina d’encert consecutiu de tirs lliures (75% mínim equip).' });
      if (press) presetDrills.push({ drillId: press, duration: 15, notes: 'Salida de línea de presión rápido.' });
      
      const pnr = drills.find(d => d.id === 'drill-pnr-def')?.id || drills[1]?.id;
      if (pnr) presetDrills.push({ drillId: pnr, duration: 15, notes: 'Repaso de defensas especiales pre-partido.' });
      if (drills[0]?.id) presetDrills.push({ drillId: drills[0].id, duration: 13, notes: 'Rueda táctica de tiros libres finales de tensión.' });
    }

    onChangeSession({
      ...session,
      drills: presetDrills,
      totalDuration: presetDrills.reduce((acc, curr) => acc + curr.duration, 0)
    });
  };

  const loadPreset = (presetType: 'balanced' | 'defensive' | 'preMatch') => {
    if (session.drills.length > 0) {
      setPendingPreset(presetType);
      return;
    }
    executeLoadPreset(presetType);
  };

  const clearSession = () => {
    setShowClearSessionConfirm(true);
  };

  const confirmClearSession = () => {
    onChangeSession({
      ...session,
      drills: [],
      totalDuration: 0
    });
    setShowClearSessionConfirm(false);
    if (triggerToast) {
      triggerToast('🧹 S\'ha buidat completament la sessió d\'entrenament.');
    }
  };

  // Get status color for 75 minutes gauge
  const getGuageColor = () => {
    if (totalTime === TIME_LIMIT) return 'from-emerald-500 to-green-600 bg-emerald-600';
    if (totalTime > TIME_LIMIT) return 'from-orange-500 to-red-600 bg-red-600';
    if (totalTime >= 60) return 'from-blue-500 to-sky-500 bg-blue-500';
    return 'from-amber-400 to-amber-500 bg-amber-500';
  };

  const formatScheduledDate = (isoStr?: string) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return isoStr;
      const day = d.getDate().toString().padStart(2, '0');
      const month = (d.getMonth() + 1).toString().padStart(2, '0');
      const year = d.getFullYear();
      const hours = d.getHours().toString().padStart(2, '0');
      const mins = d.getMinutes().toString().padStart(2, '0');
      
      const daysCatalan = ['Diumenge', 'Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte'];
      const dayName = daysCatalan[d.getDay()];
      
      return `${dayName} ${day}/${month}/${year} · ${hours}:${mins}h`;
    } catch {
      return isoStr;
    }
  };

  return (
    <div id="session-planner-view" className="grid grid-cols-1 xl:grid-cols-12 gap-8">
      
      {/* LEFT: Active Session Scheduler (8 columns) */}
      <div id="active-session-column" className="xl:col-span-8 space-y-6">
        
        {/* GEOMETRIC PALETTE TIMING CONTROL CARD (COMPACT & PROMINENT DATE) */}
        <div className="bg-white border border-slate-200 rounded-lg shadow-xs p-3 md:p-4 text-slate-950 relative overflow-hidden space-y-3">
          
          {/* Row 1: Session Badge, Title Input & Actions Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 border-b border-slate-150 pb-2.5">
            {/* Session title & ID badge */}
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className="px-2.5 py-1 bg-orange-500 text-white font-black text-xs rounded font-mono shrink-0 shadow-xs">
                {formatSessionBadge(session.id)}
              </span>
              <input
                id="session-name-editor-input"
                type="text"
                value={session.name}
                onChange={(e) => {
                  onChangeSession({
                    ...session,
                    name: e.target.value
                  });
                }}
                className="text-sm md:text-base font-black text-slate-900 uppercase italic tracking-tight bg-transparent hover:bg-slate-50 focus:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-orange-500 px-2 py-1 rounded transition flex-1 min-w-0 truncate"
                title="Fes clic per reanomenar la sessió"
              />
            </div>

            {/* Compact Action Toolbar */}
            <div className="flex flex-wrap items-center gap-1.5 shrink-0 select-none">
              <div className="relative">
                <button
                  id="btn-duplicate-session"
                  type="button"
                  onClick={() => setShowDuplicateDropdown(!showDuplicateDropdown)}
                  className={`px-2.5 py-1.5 border rounded-md text-[11px] font-black tracking-wider uppercase flex items-center gap-1 cursor-pointer transition ${
                    showDuplicateDropdown 
                      ? 'bg-orange-500 text-white border-orange-600' 
                      : 'bg-slate-50 text-slate-700 border-slate-250 hover:bg-slate-100'
                  }`}
                  title="Copiar tots els exercicis d'aquesta sessió"
                >
                  <Copy size={13} /> Duplicar
                </button>

                {showDuplicateDropdown && (
                  <div id="duplicate-session-dropdown" className="absolute right-0 top-full mt-2 w-72 bg-white border border-slate-200 rounded-md shadow-lg p-3 z-[100]">
                    <div className="flex items-center justify-between mb-2 pb-1 border-b border-slate-100">
                      <span className="text-[10px] uppercase font-black text-slate-400">Duplicar Sessió Activa</span>
                      <button onClick={() => setShowDuplicateDropdown(false)} className="text-slate-400 hover:text-slate-600">
                        <X size={12} />
                      </button>
                    </div>
                    <div className="space-y-1 max-h-48 overflow-y-auto no-scrollbar">
                      {(allSessions
                        ? Object.keys(allSessions).sort((a, b) => {
                            const ma = a.match(/^dia(\d+)$/i);
                            const mb = b.match(/^dia(\d+)$/i);
                            if (ma && mb) return parseInt(ma[1], 10) - parseInt(mb[1], 10);
                            if (ma) return -1;
                            if (mb) return 1;
                            return a.localeCompare(b);
                          })
                        : Array.from({ length: 15 }, (_, idx) => `dia${idx + 1}`)
                      )
                      .filter(id => id !== session.id)
                      .map(id => {
                        const destSession = allSessions ? allSessions[id] : (activePlan[id as keyof WeeklyPlan] as TrainingSession | undefined);
                        const drillsCount = destSession?.drills?.length || 0;
                        const badge = formatSessionBadge(id);
                        const label = destSession?.name || badge;
                        return (
                          <button
                            key={id}
                            onClick={() => {
                              if (drillsCount > 0) {
                                setDuplicateTargetSession({
                                  sourceId: session.id,
                                  targetId: id,
                                  targetBadge: badge,
                                  targetLabel: label,
                                  drillsCount
                                });
                              } else {
                                onDuplicateSession(session.id, id);
                                setShowDuplicateDropdown(false);
                              }
                            }}
                            className="w-full text-left px-2 py-1 bg-white hover:bg-orange-50 font-medium text-slate-700 border border-slate-100 flex items-center justify-between text-xs transition cursor-pointer rounded gap-1.5"
                          >
                            <span className="truncate"><strong className="font-mono text-orange-600">{badge}</strong> · {label}</span>
                            <span className="text-[9px] font-mono text-slate-400 shrink-0">{drillsCount > 0 ? `${drillsCount} ex.` : 'Buida'}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {onForceSaveSession && (
                <button
                  id="btn-force-save-session"
                  type="button"
                  onClick={onForceSaveSession}
                  className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-md text-[11px] tracking-wider uppercase flex items-center gap-1 cursor-pointer transition shadow-xs active:scale-95"
                  title="Grabar y guardar sesión inmediatamente en memoria y nube"
                >
                  <Save size={13} /> Desar Sessió
                </button>
              )}

              <button
                id="btn-open-session-templates-library"
                type="button"
                onClick={() => {
                  setTemplatesModalInitialTab('library');
                  setShowTemplatesModal(true);
                }}
                className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold rounded-md text-[11px] tracking-wider uppercase flex items-center gap-1 cursor-pointer transition border border-slate-250"
                title="Biblioteca de plantilles i presets"
              >
                <BookOpen size={13} /> Plantilles
              </button>

              <button
                id="btn-save-session-as-template"
                type="button"
                onClick={() => {
                  setTemplatesModalInitialTab('save_current');
                  setShowTemplatesModal(true);
                }}
                className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white font-black rounded-md text-[11px] tracking-wider uppercase flex items-center gap-1 cursor-pointer transition shadow-xs active:scale-95"
                title="Convertir una sessió creada en una plantilla reutilitzable"
              >
                <Bookmark size={13} /> Desar com a Plantilla
              </button>

              <button
                id="btn-pdf-simplified-a4"
                type="button"
                onClick={() => setShowSimplifiedPdfModal(true)}
                className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-md text-[11px] tracking-wider uppercase flex items-center gap-1 cursor-pointer transition shadow-xs active:scale-95"
                title="Generar document PDF simplificat en format A4 (noms, durada i anotacions)"
              >
                <FileText size={13} /> PDF A4 Simplificat
              </button>

              <button
                id="btn-pdf-session-active"
                type="button"
                onClick={() => setShowPrintPreview(true)}
                className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold rounded-md text-[11px] tracking-wider uppercase flex items-center gap-1 cursor-pointer transition border border-slate-250"
                title="Dossier tàctic complet amb pissarres"
              >
                <Printer size={13} /> Dossier PDF
              </button>

              {session.drills.length > 0 && (
                <button
                  id="btn-clear-session-drills-top"
                  type="button"
                  onClick={clearSession}
                  className="px-2 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-md text-[11px] tracking-wider uppercase flex items-center gap-1 cursor-pointer transition border border-rose-200"
                  title="Buidar exercicis"
                >
                  <Trash2 size={13} /> Buidar
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Prominent Scheduled Date & Planificada Status + Compact Time Progress */}
          <div className="bg-slate-50/90 border border-slate-200 rounded-lg p-2.5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            
            {/* Left: Prominent Scheduled Date Display with "PLANIFICADA" Icon Badge */}
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              {session.scheduledTime ? (
                <div className="flex flex-wrap items-center gap-2 bg-emerald-500/10 border border-emerald-300/80 px-2.5 py-1.5 rounded-md text-emerald-950 shadow-2xs">
                  <div className="flex items-center gap-1 bg-emerald-600 text-white font-black text-[10px] sm:text-xs px-2 py-0.5 rounded uppercase tracking-wider shrink-0 shadow-2xs">
                    <CalendarCheck2 size={14} className="stroke-[2.5]" />
                    <span>PLANIFICADA</span>
                  </div>
                  <span className="text-xs sm:text-sm font-black text-slate-900 font-mono tracking-tight">
                    {formatScheduledDate(session.scheduledTime)}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 bg-amber-500/10 border border-amber-300/70 text-amber-950 px-2.5 py-1.5 rounded-md shrink-0">
                  <CalendarClock size={15} className="text-amber-600 shrink-0" />
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
                    Pendent de Programar
                  </span>
                </div>
              )}

              {/* Date & Time Picker Control */}
              <div className="flex items-center gap-1.5 min-w-[210px] sm:w-auto flex-1 sm:flex-initial">
                <input
                  type="datetime-local"
                  value={session.scheduledTime || ''}
                  onChange={(e) => {
                    onChangeSession({
                      ...session,
                      scheduledTime: e.target.value
                    });
                  }}
                  className="bg-white border border-slate-300 hover:border-orange-400 focus:border-orange-500 px-2.5 py-1 rounded-md text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 cursor-pointer w-full shadow-2xs"
                  title="Fes clic per assignar o modificar la data i hora de la sessió"
                />
                {session.scheduledTime && (
                  <button
                    type="button"
                    onClick={() => onChangeSession({ ...session, scheduledTime: undefined })}
                    className="p-1 text-slate-400 hover:text-rose-600 transition"
                    title="Esborrar data"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Right: Ultra-Compact Time Gauge */}
            <div className="flex items-center justify-between lg:justify-end gap-2.5 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 pt-2 lg:pt-0 lg:pl-3">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500 font-extrabold uppercase tracking-widest shrink-0">Temps:</span>
                <span className={`text-xs font-black font-mono tracking-tight px-2 py-0.5 rounded ${
                  totalTime === TIME_LIMIT 
                    ? 'bg-emerald-100 text-emerald-700' 
                    : totalTime > TIME_LIMIT 
                      ? 'bg-red-100 text-red-700 animate-pulse' 
                      : 'bg-slate-200 text-slate-800'
                }`}>
                  {totalTime}′ / 75′
                </span>
              </div>

              <div className="w-20 sm:w-28 h-2 bg-slate-200 rounded-full overflow-hidden border border-slate-250 flex shrink-0">
                <div 
                  className={`h-full transition-all duration-300 rounded-full ${getGuageColor()}`}
                  style={{ width: `${Math.min(100, (totalTime / TIME_LIMIT) * 100)}%` }}
                />
              </div>

              <button
                type="button"
                onClick={() => setShowCategoryChart(!showCategoryChart)}
                className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider transition-colors cursor-pointer select-none shrink-0 ${
                  showCategoryChart
                    ? 'bg-slate-300 text-slate-800'
                    : 'bg-orange-100 hover:bg-orange-200 text-orange-850 border border-orange-200'
                }`}
                title="Fes clic per veure/ocultar el gràfic de distribució de continguts"
              >
                {showCategoryChart ? '✕' : '📊'}
              </button>
            </div>
          </div>

          {/* CATEGORY DISTRIBUTION STATS BAR (Sleek stacked minimalist row - 100% "disimulado") */}
          {showCategoryChart && (() => {
            const categoryMinutes: Record<string, number> = {};
            enhancedDrillsInSession.forEach(item => {
              if (!item.isVirtual) {
                const rawCat = item.category || 'Atac';
                const cat = ['Atac', 'Defensa', 'Transició', 'Físico', 'Competència', 'Escalfament'].includes(rawCat) ? rawCat : (['Técnica'].includes(rawCat) ? 'Escalfament' : 'Atac');
                categoryMinutes[cat] = (categoryMinutes[cat] || 0) + item.duration;
              }
            });
            const totalMinExercise = Object.values(categoryMinutes).reduce((acc, v) => acc + v, 0);
            
            if (totalMinExercise === 0) return null;

            const categories = ['Atac', 'Defensa', 'Transició', 'Físico', 'Competència', 'Escalfament'];
            const activeCategories = categories.filter(cat => (categoryMinutes[cat] || 0) > 0);

            return (
              <div className="mt-2 text-left pt-2 border-t border-slate-150 relative z-10 w-full animate-fadeIn select-none">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[9px] text-slate-400 font-extrabold uppercase tracking-widest block">Equilibri de Treball de la Sessió</span>
                  <span className="text-[8px] text-slate-400 font-mono font-medium">Distribució temporal</span>
                </div>
                
                {/* Single multi-colored stacked progress bar */}
                <div className="w-full bg-slate-150 h-1 rounded-full overflow-hidden flex border border-slate-200">
                  {activeCategories.map(cat => {
                    const mins = categoryMinutes[cat] || 0;
                    const pct = (mins / totalMinExercise) * 100;
                    const colorClass = cat === 'Atac' ? 'bg-orange-500' :
                                       cat === 'Defensa' ? 'bg-rose-500' :
                                       cat === 'Transició' ? 'bg-sky-500' :
                                       cat === 'Físico' ? 'bg-amber-500' :
                                       cat === 'Competència' ? 'bg-purple-500' : 'bg-emerald-500';

                    return (
                      <div 
                        key={cat} 
                        className={`${colorClass} h-full transition-all duration-300`} 
                        style={{ width: `${pct}%` }}
                        title={`${cat}: ${mins}′ (${Math.round(pct)}%)`}
                      />
                    );
                  })}
                </div>

                {/* Micro legend row */}
                <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-[8.5px] text-slate-500 font-semibold uppercase tracking-wider">
                  {activeCategories.map(cat => {
                    const mins = categoryMinutes[cat] || 0;
                    const labelCatalan = cat;
                    const colorDotClass = cat === 'Atac' ? 'bg-orange-500' :
                                          cat === 'Defensa' ? 'bg-rose-500' :
                                          cat === 'Transició' ? 'bg-sky-500' :
                                          cat === 'Físico' ? 'bg-amber-500' :
                                          cat === 'Competència' ? 'bg-purple-500' : 'bg-emerald-500';

                    return (
                      <span key={cat} className="flex items-center gap-1">
                        <span className={`w-1.5 h-1.5 rounded-full ${colorDotClass}`} />
                        <span className="text-slate-600">{labelCatalan}</span>
                        <strong className="text-slate-900 font-mono font-bold text-[9px]">{mins}′</strong>
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Exercises list selected in trainer session */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest flex items-center gap-1.5">
              <NotebookPen size={16} className="text-orange-500" />
              Seqüència d'Exercicis a Pista
            </h3>
            {activeDrillsInSession.length > 0 && (
              <button
                id="btn-clear-session-drills"
                onClick={clearSession}
                className="text-xs text-red-500 hover:text-red-700 font-semibold cursor-pointer py-1 px-2.5 rounded-lg hover:bg-red-50 transition flex items-center gap-1"
              >
                <ListRestart size={13} /> Netejar Tot
              </button>
            )}
          </div>

          {activeDrillsInSession.length === 0 ? (
            <div className="text-center py-16 bg-white border border-dashed border-slate-200 rounded-md p-6">
              <CalendarDays className="text-slate-300 mx-auto mb-3" size={40} />
              <p className="text-slate-700 font-bold uppercase text-sm">La planificació està buida</p>
              <p className="text-slate-400 text-xs mt-1 max-w-sm mx-auto leading-relaxed">
                Tria exercicis de la llista de la dreta prement **"+ Afegir"** per completar els 75 minuts d'entrenament en pista.
              </p>
            </div>
          ) : (
            <div id="session-drills-active-list" className="space-y-3 select-none">
              {enhancedDrillsInSession.map((sd, idx) => {
                if (sd.isVirtual) {
                  const isHydration = sd.virtualType === 'hydration';
                  const realIdx = sd.realIndex;
                  const isAuto = !!sd.isAutoHydration;
                  return (
                    <div
                      id={sd.id}
                      key={`${sd.drillId}-${realIdx}`}
                      data-index={realIdx}
                      draggable={!isAuto}
                      onTouchStart={isAuto ? undefined : (e) => handleTouchStart(e, realIdx)}
                      onTouchMove={isAuto ? undefined : handleTouchMove}
                      onTouchEnd={isAuto ? undefined : handleTouchEnd}
                      onDragStart={isAuto ? undefined : (e) => {
                        e.dataTransfer.setData('text/plain', String(realIdx));
                        e.dataTransfer.effectAllowed = 'move';
                        setDraggedIndex(realIdx);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                      }}
                      onDragEnter={isAuto ? undefined : () => {
                        setDragOverIndex(realIdx);
                      }}
                      onDragEnd={isAuto ? undefined : () => {
                        setDraggedIndex(null);
                        setDragOverIndex(null);
                      }}
                      onDrop={isAuto ? undefined : (e) => {
                        e.preventDefault();
                        if (draggedIndex !== null && draggedIndex !== realIdx) {
                          handleDragReorder(draggedIndex, realIdx);
                        }
                        setDraggedIndex(null);
                        setDragOverIndex(null);
                      }}
                      className={`border border-l-4 rounded-md p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 transition shadow-xs group ${
                        isAuto ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
                      } ${
                        isAuto 
                          ? 'border-l-blue-500 bg-blue-50/25' 
                          : isHydration 
                            ? 'border-l-cyan-500 bg-slate-50' 
                            : 'border-l-emerald-500 bg-slate-50'
                      } ${
                        !isAuto && draggedIndex === realIdx 
                          ? 'opacity-40 border-slate-300 border-dashed bg-slate-50 touch-none' 
                          : !isAuto && dragOverIndex === realIdx 
                            ? 'border-orange-500 scale-[1.01] bg-orange-50/40' 
                            : 'bg-slate-50 border-slate-200 hover:border-orange-400'
                      }`}
                    >
                      <div className="flex flex-col md:flex-row items-start md:items-center gap-3 md:gap-4 flex-1 min-w-0">
                        {/* Drag Grip Handle */}
                        {!isAuto ? (
                          <div 
                            title="Arrastra per reordenar"
                            className="flex items-center text-slate-400 hover:text-orange-600 bg-slate-100 p-1.5 rounded transition cursor-grab active:cursor-grabbing shrink-0 touch-none"
                            onTouchStart={(e) => handleTouchStart(e, realIdx)}
                            onTouchMove={handleTouchMove}
                            onTouchEnd={handleTouchEnd}
                          >
                            <GripVertical size={15} />
                          </div>
                        ) : (
                          <div 
                            title="Descanse de seguretat obligatori"
                            className="flex items-center text-blue-500 bg-blue-50/50 p-1.5 rounded shrink-0 shadow-xs"
                          >
                            <span role="img" aria-label="Aigua" className="text-xs">💧</span>
                          </div>
                        )}

                        {/* Minutes tag */}
                        <div className="w-full md:w-24 text-center border-b md:border-b-0 md:border-r border-slate-200 pb-2 md:pb-0 md:pr-4 shrink-0 flex md:flex-col items-center justify-between md:justify-center">
                          <span className={`block text-2xl font-black tracking-tight font-mono ${
                            isAuto ? 'text-blue-600' : isHydration ? 'text-cyan-600' : 'text-emerald-600'
                          }`}>{sd.duration}′</span>
                          <span className="text-[9px] uppercase font-bold text-slate-450 tracking-wider">Durada</span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                            <span className={`px-2 py-0.5 rounded-sm text-[8px] font-black uppercase tracking-wider ${
                              isAuto 
                                ? 'bg-blue-100 text-blue-800 border border-blue-200' 
                                : isHydration 
                                  ? 'bg-cyan-100 text-cyan-800 border border-cyan-200' 
                                  : 'bg-emerald-100 text-emerald-850 border border-emerald-200'
                            }`}>
                              {isAuto ? 'SISTEMA AUTOMÀTIC' : isHydration ? 'Descans fìsic' : 'Tir lliure'}
                            </span>
                            {isAuto ? (
                              <span className="text-[9px] px-1.5 py-0.2 bg-blue-50/50 text-blue-600 border border-blue-200/55 rounded font-black uppercase tracking-wider">
                                Mínim de Seguretat Recomanat
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-mono font-bold">Ordre #{realIdx + 1}</span>
                            )}
                          </div>
                          
                          <h4 className={`text-sm font-black uppercase tracking-tight flex items-center gap-1.5 ${
                            isAuto ? 'text-blue-900' : 'text-slate-900'
                          }`}>
                            {isAuto ? '💧' : isHydration ? '💧' : '🏀'} {sd.title}
                          </h4>
                          
                          {sd.notes ? (
                            <p className="text-xs text-orange-850 italic font-medium mt-1 bg-orange-50 border-l-2 border-orange-500 py-1 px-2 rounded-sm">
                              Obs: "{sd.notes}"
                            </p>
                          ) : (
                            <p className="text-[11px] text-slate-500 mt-1 italic leading-relaxed">
                              {sd.setupInstructions}
                            </p>
                          )}
                        </div>
                      </div>

                      {isAuto ? (
                        <div className="flex items-center text-[10px] uppercase font-bold bg-blue-105 text-blue-800 px-3 py-1.5 rounded-md border border-blue-200 gap-1.5 tracking-wider select-none shrink-0">
                          <span>💧 Hidratació Auto</span>
                        </div>
                      ) : (
                        <div 
                          onDragStart={(e) => e.stopPropagation()} 
                          draggable={false}
                          className="flex items-center gap-4 shrink-0 w-full md:w-auto justify-end border-t md:border-t-0 border-slate-100 pt-3 md:pt-0"
                        >
                          {/* Timing controls */}
                          <div className="flex items-center gap-1.5 bg-white px-2 py-1 rounded-lg border border-slate-100">
                            <span className="text-[11px] font-bold text-slate-400 mr-1 font-mono uppercase">Mins:</span>
                            <input
                              id={`input-dur-change-${realIdx}`}
                              type="number"
                              min="1"
                              max="75"
                              value={sd.duration}
                              draggable={false}
                              onDragStart={(e) => e.stopPropagation()}
                              onChange={(e) => handleDurationChange(realIdx, Number(e.target.value))}
                              className="w-10 bg-white border border-slate-200 rounded text-center text-xs font-bold font-mono py-0.5 text-slate-700"
                            />
                            <span className="text-slate-400 text-xs font-mono">′</span>
                          </div>

                          {/* Ordering buttons */}
                          <div className="flex items-center gap-0.5">
                            <button
                              id={`btn-move-up-${realIdx}`}
                              onClick={() => moveDrill(realIdx, 'up')}
                              disabled={realIdx === 0}
                              draggable={false}
                              onDragStart={(e) => e.stopPropagation()}
                              title="Pujar d'ordre"
                              className="p-1 px-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-50 rounded bg-white border border-slate-200 disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition"
                            >
                              <ChevronUp size={14} />
                            </button>
                            <button
                              id={`btn-move-down-${realIdx}`}
                              onClick={() => moveDrill(realIdx, 'down')}
                              disabled={realIdx === session.drills.length - 1}
                              draggable={false}
                              onDragStart={(e) => e.stopPropagation()}
                              title="Baixar d'ordre"
                              className="p-1 px-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-50 rounded bg-white border border-slate-200 disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition"
                            >
                              <ChevronDown size={14} />
                            </button>
                          </div>

                          {/* Drill session custom note editor */}
                          <div className="relative">
                            {activeNoteEditId === `${sd.drillId}-${realIdx}` ? (
                              <div className="absolute right-0 bottom-full mb-2 bg-white border border-slate-250 rounded-xl shadow-lg p-3 z-30 w-64 space-y-2">
                                <label className="text-[10px] uppercase font-bold text-slate-400 block">Observació per a aquest exercici:</label>
                                <input
                                  id={`note-input-${realIdx}`}
                                  type="text"
                                  defaultValue={sd.notes || ''}
                                  draggable={false}
                                  onDragStart={(e) => e.stopPropagation()}
                                  placeholder="P. ex. Excloure bots innecessaris"
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      handleNoteSave(realIdx, (e.target as HTMLInputElement).value);
                                    }
                                  }}
                                  className="w-full text-xs p-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500"
                                  autoFocus
                                />
                                <p className="text-[9px] text-slate-400">Prem Intro per desar l'anotació tàctica.</p>
                              </div>
                            ) : (
                              <button
                                id={`btn-toggle-note-${realIdx}`}
                                onClick={() => setActiveNoteEditId(`${sd.drillId}-${realIdx}`)}
                                draggable={false}
                                onDragStart={(e) => e.stopPropagation()}
                                title="Afegir nota tàctica específica per avui"
                                className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                  sd.notes 
                                    ? 'bg-rose-50 border-rose-200 text-rose-500 hover:bg-rose-100' 
                                    : 'bg-white border-slate-200 text-slate-400 hover:text-indigo-600 hover:bg-slate-50'
                                }`}
                              >
                                <NotebookPen size={14} />
                              </button>
                            )}
                          </div>

                          {/* Delete drill from session */}
                          <button
                            id={`btn-remove-session-drill-${realIdx}`}
                            onClick={() => handleRemoveDrill(realIdx)}
                            draggable={false}
                            onDragStart={(e) => e.stopPropagation()}
                            title="Treure d'aquesta sessió"
                            className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition border border-dashed border-slate-200 hover:border-red-200 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                }

                const realIdx = sd.realIndex;
                const drillObj = drills.find(d => d.id === sd.drillId) || { id: sd.drillId, title: sd.title, category: sd.category };
                const colors = getDrillColorProfile(drillObj as any);

                return (
                  <div
                    id={`session-drill-item-${realIdx}`}
                    key={`${sd.drillId}-${realIdx}`}
                    data-index={realIdx}
                    draggable
                    onTouchStart={(e) => handleTouchStart(e, realIdx)}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', String(realIdx));
                      e.dataTransfer.effectAllowed = 'move';
                      setDraggedIndex(realIdx);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                    }}
                    onDragEnter={() => {
                      setDragOverIndex(realIdx);
                    }}
                    onDragEnd={() => {
                      setDraggedIndex(null);
                      setDragOverIndex(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedIndex !== null && draggedIndex !== realIdx) {
                        handleDragReorder(draggedIndex, realIdx);
                      }
                      setDraggedIndex(null);
                      setDragOverIndex(null);
                    }}
                    className={`border border-l-4 rounded-md p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 transition shadow-xs group cursor-grab active:cursor-grabbing ${
                      draggedIndex === realIdx 
                        ? 'opacity-40 border-slate-300 border-dashed bg-slate-50 touch-none' 
                        : dragOverIndex === realIdx 
                          ? 'border-orange-500 scale-[1.01] bg-orange-50/40' 
                          : colors.cardClass
                    }`}
                  >
                    <div className="flex flex-col md:flex-row items-start md:items-center gap-3 md:gap-4 flex-1 min-w-0">
                      {/* Drag Grip Handle */}
                      <div 
                        title="Arrastra per reordenar"
                        className="flex items-center text-slate-400 hover:text-orange-600 bg-slate-100 p-1.5 rounded transition cursor-grab active:cursor-grabbing shrink-0 touch-none"
                        onTouchStart={(e) => handleTouchStart(e, realIdx)}
                        onTouchMove={handleTouchMove}
                        onTouchEnd={handleTouchEnd}
                      >
                        <GripVertical size={15} />
                      </div>

                      {/* Geometric Left block: Minutes column */}
                      <div className="w-full md:w-24 text-center border-b md:border-b-0 md:border-r border-slate-200 pb-2 md:pb-0 md:pr-4 shrink-0 flex md:flex-col items-center justify-between md:justify-center">
                        <span className="block text-2xl font-black text-slate-800 tracking-tight font-mono">{sd.duration}′</span>
                        <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Durada</span>
                      </div>

                      {/* Tactical Board Preview Thumbnail */}
                      <div 
                        onClick={() => {
                          const orig = drills.find(d => d.id === sd.drillId);
                          if (orig) onPreviewDrill(orig);
                        }}
                        title="Clica per veure en gran"
                        className="w-24 xs:w-28 md:w-32 bg-white border border-slate-200 rounded-lg overflow-hidden shrink-0 mx-auto md:mx-0 p-0.5 shadow-inner cursor-pointer hover:border-orange-500 hover:scale-[1.02] transition self-center"
                      >
                        <TacticalBoard boardState={sd.boardState || EMPTY_BOARD} onChange={NOOP_CHANGE} readOnly={true} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                          <span className={`px-2 py-0.5 rounded-sm text-[8px] font-black uppercase tracking-wider ${colors.badgeClass}`}>
                            {sd.category}
                          </span>
                          {sd.concept && (
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider animate-fadeIn ${colors.conceptClass}`}>
                              {sd.concept}
                            </span>
                          )}
                          {(drillObj as any).isOver15 && (
                            <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-150 flex items-center select-none font-mono" title="Majors de 15 anys">
                              🚫 +15
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400 font-mono font-bold">Ordre #{realIdx + 1}</span>
                        </div>
                        
                        <h4 
                          onClick={() => {
                            const orig = drills.find(d => d.id === sd.drillId);
                            if (orig) onPreviewDrill(orig);
                          }}
                          title="Clica per veure el manual tàctic"
                          className="text-sm font-black text-slate-800 uppercase tracking-tight hover:text-orange-600 hover:underline cursor-pointer transition-colors"
                        >
                          {sd.title}
                        </h4>

                        {/* Display custom notes elegantly or layout default note instructions */}
                        {sd.notes ? (
                          <p className="text-xs text-orange-850 italic font-medium mt-1 bg-orange-50 border-l-2 border-orange-500 py-1 px-2 rounded-sm">
                            Obs: "{sd.notes}"
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-500 mt-1 italic">{sd.setupInstructions || 'Sense anotacions tàctiques afegides'}</p>
                        )}
                      </div>
                    </div>

                    <div 
                      onDragStart={(e) => e.stopPropagation()} 
                      draggable={false}
                      className="flex items-center gap-4 shrink-0 w-full md:w-auto justify-end border-t md:border-t-0 border-slate-100 pt-3 md:pt-0"
                    >
                      {/* Timing controls */}
                      <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                        <span className="text-[11px] font-bold text-slate-400 mr-1 font-mono uppercase">Mins:</span>
                        <input
                          id={`input-dur-change-${realIdx}`}
                          type="number"
                          min="1"
                          max="75"
                          value={sd.duration}
                          draggable={false}
                          onDragStart={(e) => e.stopPropagation()}
                          onChange={(e) => handleDurationChange(realIdx, Number(e.target.value))}
                          className="w-10 bg-white border border-slate-200 rounded text-center text-xs font-bold font-mono py-0.5 text-slate-700"
                        />
                        <span className="text-slate-400 text-xs font-mono">′</span>
                      </div>

                      {/* Ordering buttons */}
                      <div className="flex items-center gap-0.5">
                        <button
                          id={`btn-move-up-${realIdx}`}
                          onClick={() => moveDrill(realIdx, 'up')}
                          disabled={realIdx === 0}
                          draggable={false}
                          onDragStart={(e) => e.stopPropagation()}
                          title="Pujar d'ordre"
                          className="p-1 px-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-50 rounded bg-white border border-slate-200 disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition"
                        >
                          <ChevronUp size={14} />
                        </button>
                        <button
                          id={`btn-move-down-${realIdx}`}
                          onClick={() => moveDrill(realIdx, 'down')}
                          disabled={realIdx === session.drills.length - 1}
                          draggable={false}
                          onDragStart={(e) => e.stopPropagation()}
                          title="Baixar d'ordre"
                          className="p-1 px-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-50 rounded bg-white border border-slate-200 disabled:opacity-30 disabled:pointer-events-none cursor-pointer transition"
                        >
                          <ChevronDown size={14} />
                        </button>
                      </div>

                      {/* Drill session custom note editor */}
                      <div className="relative">
                        {activeNoteEditId === `${sd.drillId}-${realIdx}` ? (
                          <div className="absolute right-0 bottom-full mb-2 bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-30 w-64 space-y-2">
                            <label className="text-[10px] uppercase font-bold text-slate-400 block">Observació per a aquest exercici:</label>
                            <input
                              id={`note-input-${realIdx}`}
                              type="text"
                              defaultValue={sd.notes || ''}
                              draggable={false}
                              onDragStart={(e) => e.stopPropagation()}
                              placeholder="P. ex. Excloure bots innecessaris"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  handleNoteSave(realIdx, (e.target as HTMLInputElement).value);
                                }
                              }}
                              className="w-full text-xs p-1.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500"
                              autoFocus
                            />
                            <p className="text-[9px] text-slate-400">Prem Intro per desar l'anotació tàctica.</p>
                          </div>
                        ) : (
                          <button
                            id={`btn-toggle-note-${realIdx}`}
                            onClick={() => setActiveNoteEditId(`${sd.drillId}-${realIdx}`)}
                            draggable={false}
                            onDragStart={(e) => e.stopPropagation()}
                            title="Afegir nota tàctica específica per avui"
                            className={`p-1.5 rounded-lg border transition cursor-pointer ${
                              sd.notes 
                                ? 'bg-rose-50 border-rose-200 text-rose-500 hover:bg-rose-100' 
                                : 'bg-white border-slate-200 text-slate-400 hover:text-indigo-600 hover:bg-slate-50'
                            }`}
                          >
                            <NotebookPen size={14} />
                          </button>
                        )}
                      </div>

                      {/* Delete drill from session */}
                      <button
                        id={`btn-remove-session-drill-${realIdx}`}
                        onClick={() => handleRemoveDrill(realIdx)}
                        title="Treure d'aquesta sessió"
                        className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition border border-dashed border-slate-200 hover:border-red-200 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick link button to mobile court view */}
          {activeDrillsInSession.length > 0 && (
            <div className="text-right pt-2" id="action-pista-link">
              <button
                id="btn-goto-pista-mode"
                onClick={onNavigateToMobile}
                className="py-3 px-6 bg-slate-900 hover:bg-slate-850 text-white font-bold rounded-sm text-xs uppercase tracking-widest shadow-md inline-flex items-center gap-2 cursor-pointer transition active:scale-95 border-none"
              >
                <Smartphone className="text-orange-400 shrink-0" size={15} />
                Obrir Modo Pista (Mòbil) ⚡
              </button>
            </div>
          )}
        </div>

        {/* RIGHT NOW SITUATED IN THE MAIN COLUMN: Quick-add Library Drills selector Panel (raised up to left column!) */}
        <div id="quick-add-panel" className="bg-white border border-slate-200 rounded-md p-6 space-y-5 shadow-sm mt-6">
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Exercicis Disponibles</h3>
            <p className="text-xs text-slate-500 font-medium">Afegeix-los de forma instantània prement el botó.</p>
          </div>

          {/* Dynamic Hydration and Free Throws Creator Buttons */}
          <div className="bg-slate-50 border border-slate-200 rounded-sm p-3.5 space-y-2">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">💧 Pauses i Tir de Recuperació</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                id="btn-add-hydration-custom"
                type="button"
                onClick={() => {
                  const newDrillRef = {
                    drillId: 'virtual-hydration',
                    duration: 3,
                    notes: ''
                  };
                  const updatedDrills = [...session.drills, newDrillRef];
                  onChangeSession({
                    ...session,
                    drills: updatedDrills,
                    totalDuration: updatedDrills.reduce((acc, curr) => acc + curr.duration, 0)
                  });
                }}
                className="px-2 py-2 bg-white hover:bg-cyan-50 border border-slate-200 hover:border-cyan-400 text-cyan-700 rounded-sm text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer shadow-xs"
              >
                💧 + Hidratació (3′)
              </button>
              <button
                id="btn-add-freethrows-custom"
                type="button"
                onClick={() => {
                  const newDrillRef = {
                    drillId: 'virtual-freethrows',
                    duration: 4,
                    notes: ''
                  };
                  const updatedDrills = [...session.drills, newDrillRef];
                  onChangeSession({
                    ...session,
                    drills: updatedDrills,
                    totalDuration: updatedDrills.reduce((acc, curr) => acc + curr.duration, 0)
                  });
                }}
                className="px-2 py-2 bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-400 text-emerald-700 rounded-sm text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer shadow-xs"
              >
                🏀 + Tirs Lliures (4′)
              </button>
            </div>
          </div>

          {/* Search bar and Category filters for Available Drills */}
          <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-sm p-3 shadow-xs">
            {/* Search Input */}
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 text-slate-400">
                <Search size={13} />
              </span>
              <input
                id="input-planner-drill-search"
                type="text"
                placeholder="Cerca exercicis..."
                value={plannerSearchQuery}
                onChange={(e) => setPlannerSearchQuery(e.target.value)}
                className="w-full pl-8 pr-7 py-1.5 text-[11px] border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 bg-white font-medium"
              />
              {plannerSearchQuery && (
                <button
                  type="button"
                  onClick={() => setPlannerSearchQuery('')}
                  className="absolute inset-y-0 right-0 flex items-center pr-2 text-slate-400 hover:text-slate-600"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {/* Category Filter Chips */}
            <div className="flex flex-col gap-1.5 select-none">
              <span className="text-[9px] text-slate-400 font-black uppercase tracking-widest flex items-center gap-1">
                <Filter size={9} />
                Filtrar per Categoria:
              </span>
              <div className="flex flex-wrap gap-1">
                {[
                  { id: 'Tots', label: 'Tots' },
                  { id: 'Favorits', label: '⭐ Favorits' },
                  { id: 'Atac', label: 'Atac' },
                  { id: 'Defensa', label: 'Defensa' },
                  { id: 'Transició', label: 'Transició' },
                  { id: 'Físico', label: 'Físico' },
                  { id: 'Competència', label: 'Competència' },
                  { id: 'Escalfament', label: 'Escalfament' }
                ].map((item) => {
                  const isActive = plannerCategoryFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPlannerCategoryFilter(item.id)}
                      className={`px-3 py-1 rounded text-[10px] font-black uppercase tracking-wider transition border cursor-pointer ${
                        isActive
                          ? 'bg-orange-500 text-white border-orange-500 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div id="quick-drills-list" className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto pr-1">
            {drills
              .filter((drill) => {
                // Apply Search Query first
                if (plannerSearchQuery) {
                  const query = plannerSearchQuery.toLowerCase();
                  const matchesTitle = drill.title.toLowerCase().includes(query);
                  const matchesDesc = drill.description.toLowerCase().includes(query);
                  const matchesConcept = drill.concept?.toLowerCase().includes(query) || false;
                  if (!matchesTitle && !matchesDesc && !matchesConcept) return false;
                }

                // Apply Category Filter
                if (plannerCategoryFilter === 'Tots') return true;
                if (plannerCategoryFilter === 'Favorits') {
                  return favoriteDrillIds.includes(drill.id);
                }
                if (plannerCategoryFilter === 'Escalfament') {
                  return ['Técnica', 'Físico', 'Escalfament'].includes(drill.category);
                }
                if (plannerCategoryFilter === 'Defensa') {
                  return ['Defensa'].includes(drill.category);
                }
                if (plannerCategoryFilter === 'Atac') {
                  return ['Atac'].includes(drill.category);
                }
                if (plannerCategoryFilter === 'Transició') {
                  return ['Transició'].includes(drill.category);
                }
                return drill.category === plannerCategoryFilter;
              })
              .map((drill) => {
                const isAlreadyIn = session.drills.some(sd => sd.drillId === drill.id);
                const colors = getDrillColorProfile(drill);
                return (
                  <div
                    id={`quick-drill-item-${drill.id}`}
                    key={drill.id}
                    className={`p-3.5 border rounded-lg transition flex flex-col justify-between gap-3 group shadow-xs hover:shadow-md ${colors.cardClass}`}
                  >
                    <div className="flex items-start gap-3 w-full">
                      {/* Tactical Board Miniature Preview Graphic */}
                      <div 
                        onClick={() => onPreviewDrill(drill)}
                        title="Clica per veure en gran el manual tàctic"
                        className="w-20 xs:w-24 sm:w-28 md:w-20 lg:w-24 xl:w-28 bg-white border border-slate-200 rounded-lg overflow-hidden shrink-0 shadow-inner cursor-pointer hover:border-orange-500 hover:scale-[1.03] transition p-0.5 self-center"
                      >
                        <TacticalBoard boardState={drill.boardState || EMPTY_BOARD} onChange={NOOP_CHANGE} readOnly={true} />
                      </div>

                      {/* Primary labels, titles & buttons grouped in 1 spacious column */}
                      <div className="min-w-0 flex-1 flex flex-col justify-between self-stretch text-left">
                        <div>
                          <div className="flex flex-wrap items-center gap-1 mb-1.5">
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${colors.badgeClass}`}>
                              {drill.category}
                            </span>
                            {drill.concept && (
                              <span className={`px-1 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${colors.conceptClass}`}>
                                {drill.concept}
                              </span>
                            )}
                            {drill.isOver15 && (
                              <span className="px-1 py-0.5 rounded text-[8px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-150 flex items-center select-none font-mono" title="Majors de 15 anys">
                                🚫 +15
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (onToggleFavorite) onToggleFavorite(drill.id);
                              }}
                              className={`p-1 rounded-full transition cursor-pointer border-none bg-transparent hover:scale-110 ml-auto flex items-center justify-center ${
                                favoriteDrillIds.includes(drill.id)
                                  ? 'text-amber-500'
                                  : 'text-slate-300 hover:text-amber-400'
                              }`}
                              title={favoriteDrillIds.includes(drill.id) ? 'Treure de preferits' : 'Marcar com a preferit'}
                            >
                              <Star size={12} fill={favoriteDrillIds.includes(drill.id) ? 'currentColor' : 'none'} />
                            </button>
                            <span className="text-[10px] text-slate-500 font-mono font-bold flex items-center gap-1">
                              <Clock size={10} className="text-slate-400" />
                              {drill.duration}′
                            </span>
                          </div>
                          
                          <h4 
                            onClick={() => onPreviewDrill(drill)}
                            title="Clica per veure el manual tàctic"
                            className="text-xs sm:text-sm md:text-xs xl:text-sm font-black text-slate-900 uppercase tracking-tight leading-snug group-hover:text-orange-600 hover:underline cursor-pointer transition-colors break-words whitespace-normal"
                          >
                            {drill.title}
                          </h4>
                        </div>

                        {/* Action buttons inside the right column */}
                        <div className="flex flex-row gap-1.5 mt-2.5">
                          <button
                            id={`btn-quick-add-${drill.id}`}
                            onClick={() => {
                              handleAddDrillToSession(drill.id, drillQuickNotes[drill.id]);
                              // Clear the input after adding
                              setDrillQuickNotes(prev => {
                                const copy = { ...prev };
                                copy[drill.id] = '';
                                return copy;
                              });
                            }}
                            type="button"
                            className="px-2 py-1 rounded bg-orange-500 hover:bg-orange-600 transition text-[9px] font-black uppercase text-white flex items-center justify-center gap-1 cursor-pointer shadow-xs border-none flex-1"
                          >
                            <Plus size={10} strokeWidth={3} />
                            {isAlreadyIn ? 'Afegir+' : 'Afegir'}
                          </button>

                          <button
                            id={`btn-quick-delete-${drill.id}`}
                            onClick={() => setDrillToDelete(drill)}
                            type="button"
                            title="Eliminar de la biblioteca de l'equip"
                            className="px-1.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/50 transition text-[8px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer flex-1"
                          >
                            <Trash2 size={10} />
                            Eliminar
                          </button>
                        </div>
                      </div>
                    </div>

                  {/* Optional Note / Custom written note beside tag info */}
                  <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded border border-slate-150">
                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider shrink-0 font-mono">Anotació:</span>
                    <input
                      type="text"
                      placeholder="Escriu un escrit/observació per a l'exercici..."
                      value={drillQuickNotes[drill.id] || ''}
                      onChange={(e) => setDrillQuickNotes({
                        ...drillQuickNotes,
                        [drill.id]: e.target.value
                      })}
                      className="flex-1 text-[10px] bg-white border border-slate-200 rounded px-1.5 py-0.5 text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-400 font-medium"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT: Completions, Weekly registry, and PDF (4 columns) */}
      <div id="execution-registry-panel" className="xl:col-span-4 bg-white border border-slate-200 rounded-md shadow-sm p-6 space-y-6">
        <div className="flex flex-col gap-3.5 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Registre d'Execució i PDF</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">Gestió de sessions completades i exportació a PDF.</p>
          </div>
          <button
            type="button"
            onClick={() => setShowPrintPreview(true)}
            className="w-full py-2.5 px-4 bg-orange-600 hover:bg-orange-700 text-white font-black rounded-lg text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition uppercase tracking-wider"
          >
            📄 PDF del Microcicle / Imprimir
          </button>
        </div>

        <div className="space-y-6">
          {/* Active session completion controls */}
          <div className="space-y-3">
            <span className="text-[10px] text-slate-450 font-black uppercase tracking-widest block text-left">Sessió Activa • Estat</span>
            
            <div className="p-3.5 bg-slate-50 rounded border border-slate-200 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">Completada:</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowPerformanceSummary(true);
                    if (!isCurrentSessionCompleted) {
                      onToggleCompleteSession(session.id);
                    }
                  }}
                  className={`px-3 py-1.5 rounded text-xs font-black uppercase tracking-wider transition cursor-pointer ${
                    isCurrentSessionCompleted
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {isCurrentSessionCompleted ? '✓ Sí' : '☐ No'}
                </button>
              </div>

              {/* Performance Summary (RPE) trigger */}
              <button
                type="button"
                onClick={() => setShowPerformanceSummary(true)}
                className="w-full py-2 px-3 bg-orange-500/10 hover:bg-orange-500/20 text-orange-700 border border-orange-500/30 rounded text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs active:scale-95"
              >
                <Activity size={14} className="text-orange-600" />
                <span>Resum de Rendiment (RPE)</span>
              </button>

              <div className="flex flex-col gap-1.5 border-t border-slate-200 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-700">Repeticions:</span>
                  <div className="flex items-center gap-1 mt-0.5">
                    <button
                      type="button"
                      disabled={currentSessionRepetitions <= (isCurrentSessionCompleted ? 1 : 0)}
                      onClick={() => {
                        const record = [...completions]
                          .reverse()
                          .find(c => c.planId === activePlan.id && c.sessionId === session.id);
                        if (record) onRemoveRepetition(record.id);
                      }}
                      className="w-6 h-6 bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 rounded font-black text-xs disabled:opacity-50 cursor-pointer flex items-center justify-center shadow-xs"
                    >
                      -
                    </button>
                    <span className="text-xs font-black font-mono w-5 text-center">{currentSessionRepetitions}</span>
                    <button
                      type="button"
                      onClick={() => onAddRepetition(session.id)}
                      className="w-6 h-6 bg-slate-900 hover:bg-slate-800 text-white rounded font-black text-xs cursor-pointer flex items-center justify-center shadow-xs"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => onClearRepetitions(session.id)}
                    className="text-[9px] text-slate-450 hover:text-red-500 transition font-bold"
                    title="Reiniciar repeticions"
                  >
                    Netejar comptador
                  </button>
                </div>
              </div>
            </div>

            {/* Dynamic Progress across all active sessions */}
            {(() => {
              const gridSessionIds = Array.from(
                new Set([
                  ...(allSessions ? Object.keys(allSessions) : []),
                  ...(activePlan.sessions ? Object.keys(activePlan.sessions) : []),
                  ...Object.keys(activePlan).filter(k => k.startsWith('dia') || k.startsWith('sess-'))
                ])
              ).sort((a, b) => {
                const ma = a.match(/^dia(\d+)$/i);
                const mb = b.match(/^dia(\d+)$/i);
                if (ma && mb) return parseInt(ma[1], 10) - parseInt(mb[1], 10);
                if (ma) return -1;
                if (mb) return 1;
                return a.localeCompare(b);
              });

              const finalGridIds = gridSessionIds.length > 0
                ? gridSessionIds
                : ['dia1', 'dia2', 'dia3', 'dia4', 'dia5', 'dia6', 'dia7', 'dia8'];

              const completedUniqueCount = finalGridIds.filter(id => getSessionCompletionsCount(id) > 0).length;

              return (
                <div className="pt-2">
                  <div className="flex justify-between text-[10px] text-slate-400 font-extrabold uppercase tracking-wide mb-1.5">
                    <span>Completades (Local)</span>
                    <span>{completedUniqueCount} / {finalGridIds.length}</span>
                  </div>

                  {/* Dynamic squares of active plan */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {finalGridIds.map(sessId => {
                      const count = getSessionCompletionsCount(sessId);
                      const isSessCompleted = count > 0;
                      const badge = formatSessionBadge(sessId);
                      const sessName = allSessions?.[sessId]?.name || activePlan.sessions?.[sessId]?.name || badge;
                      return (
                        <div
                          key={sessId}
                          className={`py-1.5 border text-center rounded flex flex-col justify-between ${
                            isSessCompleted 
                              ? count > 1 
                                ? 'bg-orange-50 border-orange-300 text-orange-950 font-black'
                                : 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                              : 'bg-slate-50 border-slate-200 text-slate-400'
                          }`}
                          title={`${sessName}: ${count} repeticions.`}
                        >
                          <span className="text-[10px] font-mono leading-tight">{badge}</span>
                          {count > 0 ? (
                            <span className="text-[9px] font-mono font-black text-orange-655 block leading-tight mt-0.5">x{count}</span>
                          ) : (
                            <span className="text-[8px] opacity-40">☐</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 bg-slate-50 border border-slate-200 rounded p-2 text-xs text-slate-650 font-bold flex justify-between items-center">
                    <span>📈 Total Microcicle:</span>
                    <span className="font-black text-orange-700 font-mono">{cycleTotalPracticeCount}</span>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Simple Completions history log list */}
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <span className="text-[10.5px] text-slate-400 font-extrabold uppercase tracking-widest block text-left">Historial de Treball</span>
            
            <div className="border border-slate-200 rounded h-[180px] overflow-y-auto bg-slate-50 p-1.5 space-y-1 text-[11px]">
              {completions.length === 0 ? (
                <div className="text-center py-10 text-slate-400 font-mono italic text-[10px]">
                  No hi ha cap registre encara.
                </div>
              ) : (
                [...completions].reverse().map(item => {
                  const dateFormatted = new Date(item.completedAt).toLocaleDateString('ca-ES', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit'
                  });
                  
                  const sessBadge = formatSessionBadge(item.sessionId);

                  return (
                    <div
                      key={item.id}
                      className="bg-white border border-slate-150 p-1.5 rounded-sm flex items-center justify-between gap-1.5 shadow-2xs hover:border-slate-300 transition"
                    >
                      <div className="min-w-0 flex-grow text-left">
                        <div className="flex items-center gap-1">
                          <span className="px-1 py-0.2 bg-orange-100 text-orange-950 font-black font-mono text-[8px] uppercase rounded">
                            {sessBadge}
                          </span>
                          <span className="text-[8.5px] text-slate-400 font-mono shrink-0">{dateFormatted}</span>
                        </div>
                        <p className="text-[10px] text-slate-505 font-bold truncate mt-0.5">
                          Plan: {activePlan.name}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveRepetition(item.id)}
                        className="p-1 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded shrink-0 transition"
                        title="Eliminar"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* PRINT PREVIEW OVERLAY MODAL */}
      {showPrintPreview && (
        <div id="print-overlay" className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs select-none print:p-0 print:bg-white print:static print:inset-auto print:block">
          <div className="bg-white border border-slate-200 rounded-3xl shadow-2xl w-full max-w-4xl h-[90vh] flex flex-col print:h-auto print:shadow-none print:border-none print:w-full">
            
            {/* HEADER CONTROLS (Hidden during printing!) */}
            <div className="bg-slate-50 border-b border-slate-250 px-6 py-4 flex items-center justify-between shrink-0 print:hidden relative">
              <div className="flex items-center gap-2">
                <span className="text-xl">📄</span>
                <div>
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-tight">Dossier de Preparació de la Sessió (PDF)</h3>
                  <p className="text-[10px] text-slate-500 font-medium">Revisa la prèvia d'impressió abans de desar-lo o enviar i imprimir.</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPrintPreview(false);
                    setShowSimplifiedPdfModal(true);
                  }}
                  className="py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shadow-sm transition active:scale-95 cursor-pointer uppercase tracking-wider text-[10px] flex items-center gap-1"
                  title="Canviar a la Fitxa Simplificada A4 (Noms, durada i anotacions)"
                >
                  <FileText size={12} /> Fitxa A4 Simplificada
                </button>
                <button
                  type="button"
                  className={`py-1.5 px-3 font-black text-xs rounded-xl shadow-sm transition active:scale-95 cursor-pointer uppercase tracking-wider text-[10px] ${
                    showPdfTipBanner
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-905 hover:bg-slate-800 text-slate-800'
                  }`}
                  title="Consell per desar en PDF"
                  onClick={() => setShowPdfTipBanner(prev => !prev)}
                >
                  💡 Com desar?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.print();
                  }}
                  className="py-1.5 px-3.5 bg-orange-600 hover:bg-orange-700 text-white font-black text-xs rounded-xl shadow-sm transition active:scale-95 cursor-pointer uppercase tracking-wider text-[10px]"
                >
                  Imprimir / Desar PDF 🖨️
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintPreview(false)}
                  className="p-1.5 hover:bg-slate-200 rounded-full transition text-slate-500 hover:text-slate-950"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {showPdfTipBanner && (
              <div className="bg-amber-50 border-b border-amber-200 px-6 py-3 flex items-start justify-between gap-3 text-xs text-amber-950 print:hidden">
                <p className="leading-relaxed">
                  <strong>💡 Consell per guardar en PDF:</strong> Al menú d'impressió del teu navegador o sistema, selecciona <strong>«Desa com a PDF»</strong> com a destí i escull format <strong>A4</strong> (escala 100%) per mantenir tots els diagrames nítids.
                </p>
                <button
                  type="button"
                  onClick={() => setShowPdfTipBanner(false)}
                  className="text-amber-700 hover:text-amber-950 p-1 rounded cursor-pointer shrink-0"
                  title="Amagar consell"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* ACTIVE DOCUMENT PREVIEW AREA (Prints directly!) */}
            <div className="flex-1 overflow-y-auto p-8 md:p-12 space-y-8 print:p-0 print:overflow-visible text-slate-900 select-text">
              
              {/* Document Header */}
              <div className="border-b-4 border-orange-500 pb-5 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                <div>
                  <span className="text-[10px] font-black tracking-widest text-orange-600 uppercase font-mono bg-orange-50 border border-orange-100 px-2 py-0.5 rounded">
                    FCBQ JÚNIOR MASCULÍ • NIVELL A STANDARDS
                  </span>
                  <h1 className="text-xl md:text-2xl font-black text-slate-900 mt-2 uppercase tracking-tight leading-none italic">
                    DOSSIER TÀCTIC i ORGANITZATIU
                  </h1>
                  <p className="text-[10px] text-slate-500 mt-1 uppercase font-semibold tracking-wider">
                    Microcicle d'Entrenament de Pista • {activePlan.name}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 p-3 text-right rounded-sm min-w-[180px] print:bg-white print:border-none print:p-0">
                  <span className="text-[9px] text-slate-400 font-extrabold uppercase block font-mono">Data del Dossier</span>
                  <span className="text-xs font-black font-mono text-slate-800">{new Date().toLocaleDateString('ca-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                </div>
              </div>

              {/* Session Overview Block */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-slate-50 border border-slate-200 rounded-sm p-4 print:bg-white print:border-slate-300">
                  <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest block font-mono">Sessió de Pista</span>
                  <h3 className="text-xs font-black text-slate-850 uppercase mt-1 leading-tight">{session.name}</h3>
                  <p className="text-[10px] text-slate-505 mt-0.5">Sessió vigent d'aquest bloc planificat.</p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-sm p-4 print:bg-white print:border-slate-300">
                  <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest block font-mono">Durada de l'Entrenament</span>
                  <h3 className="text-base font-black text-orange-600 font-mono mt-1">{totalTime} minuts</h3>
                  <p className="text-[10px] text-slate-505 mt-0.5">Límit reglamentari d'ocupació de pista.</p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-sm p-4 print:bg-white print:border-slate-300">
                  <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest block font-mono">Nivell d'Exigència</span>
                  <h3 className="text-xs font-black text-indigo-950 uppercase mt-1">Competició FCBQ A</h3>
                  <p className="text-[10px] text-slate-505 mt-0.5">Planificació de màxima intensitat tàctica.</p>
                </div>
              </div>

              {/* Category Distribution chart or blocks */}
              <div className="space-y-3">
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-450 border-b border-slate-100 pb-1.5">Equilibri de Treball de la Sessió</h3>
                <div className="grid grid-cols-6 gap-2">
                  {['Atac', 'Defensa', 'Transició', 'Físico', 'Competència', 'Escalfament'].map(cat => {
                    let catMin = 0;
                    enhancedDrillsInSession.forEach(item => {
                      if (!item.isVirtual) {
                        const rawCat = item.category || 'Atac';
                        const normalizedCat = ['Atac', 'Defensa', 'Transició', 'Físico', 'Competència', 'Escalfament'].includes(rawCat) ? rawCat : 'Atac';
                        if (normalizedCat === cat) {
                          catMin += item.duration;
                        }
                      }
                    });
                    if (catMin === 0) return null;
                    const labelCatalan = cat.toUpperCase();
                    return (
                      <div key={cat} className="bg-slate-50 border border-slate-200 rounded p-2 text-center flex flex-col justify-between print:bg-white print:border-slate-300">
                        <span className="text-[8px] text-slate-505 font-black tracking-wider uppercase block truncate">{labelCatalan}</span>
                        <span className="text-xs font-black text-slate-800 font-mono block mt-1">{catMin}′</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Drills List Section */}
              <div className="space-y-6">
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-805 border-b-2 border-slate-200 pb-2">CRONOLOGIA DE L'ENTRENAMENT</h3>
                
                <div className="space-y-8">
                  {enhancedDrillsInSession.map((item, idx) => {
                    const rawCat = item.category || 'Atac';
                    const normalizedCat = ['Atac', 'Defensa', 'Transició', 'Físico', 'Competència', 'Escalfament'].includes(rawCat) ? rawCat : 'Atac';
                    const labelCatalan = normalizedCat.toUpperCase();
                    const hasBoardState = item.boardState && (item.boardState.pins.length > 0 || item.boardState.paths.length > 0);
                    
                    return (
                      <div key={item.id} className={`border border-l-4 rounded-xl p-5 bg-white space-y-4 shadow-2xs break-inside-avoid print:border-slate-300 ${
                        normalizedCat === 'Atac' 
                          ? 'border-l-orange-500 border-orange-200' 
                          : normalizedCat === 'Defensa' 
                            ? 'border-l-rose-500 border-rose-200' 
                            : normalizedCat === 'Transició'
                              ? 'border-l-sky-500 border-sky-200'
                              : normalizedCat === 'Físico'
                                ? 'border-l-amber-500 border-amber-200'
                                : normalizedCat === 'Competència'
                                  ? 'border-l-purple-500 border-purple-200'
                                  : 'border-l-emerald-500 border-emerald-200'
                      }`}>
                        
                        {/* Header info of the exercise */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="w-5 h-5 bg-slate-900 text-white rounded-full flex items-center justify-center font-mono font-black text-[10px]">
                              {idx + 1}
                            </span>
                            <h4 className="text-xs font-black text-slate-900 uppercase tracking-tight">
                              {item.title}
                            </h4>
                            <span className="px-1.5 py-0.5 bg-slate-100 text-slate-705 font-extrabold uppercase text-[7px] tracking-widest rounded-sm border border-slate-200">
                              {labelCatalan}
                            </span>
                          </div>
                          <span className="text-xs font-black font-mono text-orange-600 bg-orange-50 px-2.5 py-1 rounded">
                            ⏱️ {item.duration} min
                          </span>
                        </div>

                        {/* Details and drawing panel */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                          <div className="md:col-span-7 space-y-2.5 text-[11px] leading-relaxed">
                            
                            {item.objectives && item.objectives.length > 0 && (
                              <div>
                                <strong className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Objectius clau:</strong>
                                <ul className="list-disc list-inside space-y-0.5 text-slate-700 font-bold">
                                  {item.objectives.map((obj, oIdx) => <li key={oIdx}>{obj}</li>)}
                                </ul>
                              </div>
                            )}

                            <div>
                              <strong className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Descripció:</strong>
                              <p className="text-slate-600 font-semibold">{item.description}</p>
                            </div>

                            {item.setupInstructions && (
                              <div>
                                <strong className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Preparació:</strong>
                                <p className="text-slate-650 italic font-medium">{item.setupInstructions}</p>
                              </div>
                            )}

                            {item.notes && (
                              <div className="bg-amber-50 border-l-2 border-amber-500 p-2 rounded-r print:bg-white print:border-l-4">
                                <strong className="text-[9px] font-black text-amber-850 uppercase tracking-wider block">Nota del Coach:</strong>
                                <p className="text-amber-900 font-bold">{item.notes}</p>
                              </div>
                            )}
                          </div>

                          <div className="md:col-span-5 flex flex-col items-center">
                            {hasBoardState ? (
                              <div className="border border-slate-200 rounded-lg p-1.5 bg-slate-50 w-full max-w-[240px] aspect-square relative print:bg-white print:border-slate-350">
                                <TacticalBoard 
                                  boardState={item.boardState} 
                                  onChange={NOOP_CHANGE} 
                                  readOnly={true} 
                                />
                              </div>
                            ) : (
                              <div className="border border-dashed border-slate-250 rounded-lg p-5 bg-slate-50 flex flex-col items-center justify-center text-center w-full max-w-[240px] h-[180px] print:bg-white">
                                <span className="text-lg">📋</span>
                                <span className="text-[8px] text-slate-405 font-black uppercase tracking-wider mt-1 block">SENSE DIAGRAMA TÀCTIC</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Dossier footer notes */}
              <div className="border-t border-slate-200 pt-5 flex justify-between items-center text-[9px] text-slate-450 font-mono">
                <span>Generat automàticament per Coach Pinety Junior A</span>
                <span>Federació Catalana de Basquetbol Standards</span>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* SIMPLIFIED A4 PDF DOCUMENT MODAL */}
      <SimplifiedSessionPdfModal
        isOpen={showSimplifiedPdfModal}
        onClose={() => setShowSimplifiedPdfModal(false)}
        session={session}
        drills={drills}
        activePlan={activePlan}
        teamLabel={session.team === 'senior' ? 'Sènior Masculí • FCBQ' : 'Júnior A Masculí • Nivell A (FCBQ)'}
        onOpenDetailedDossier={() => setShowPrintPreview(true)}
        triggerToast={triggerToast}
      />

      {/* CUSTOM CONFIRMATION DIALOG FOR DRILL DELETION */}
      {drillToDelete && (
        <div className="fixed inset-0 bg-slate-950/75 flex items-center justify-center p-4 z-50 backdrop-blur-xs select-none">
          <div className="bg-white border border-slate-100 rounded-3xl shadow-2xl p-6 max-w-sm w-full space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-2">
                <Trash2 size={24} />
              </div>
              <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">Esborrar Exercici?</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Estàs segur que vols eliminar permanentment l'exercici <strong className="text-slate-800">"{drillToDelete.title}"</strong> de la biblioteca de l'equip?
              </p>
              <div className="text-[10px] text-red-650 font-bold bg-amber-50/50 border border-amber-200 p-2.5 rounded-xl text-left">
                ⚠️ Aquesta acció és irreversible i el traurà de qualsevol sessió d'entrenament on estigui programat.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (onDeleteDrill) {
                    onDeleteDrill(drillToDelete.id);
                  }
                  setDrillToDelete(null);
                  if (triggerToast) {
                    triggerToast(`🗑️ S'ha eliminat "${drillToDelete.title}" de la biblioteca.`);
                  }
                }}
                className="flex-1 py-2.5 bg-red-650 hover:bg-red-750 text-white rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer border-none"
              >
                Sí, esborrar
              </button>
              <button
                type="button"
                onClick={() => setDrillToDelete(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer border-none"
              >
                Cancel·lar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM CONFIRMATION DIALOG FOR CLEAR SESSION */}
      {showClearSessionConfirm && (
        <div className="fixed inset-0 bg-slate-950/75 flex items-center justify-center p-4 z-50 backdrop-blur-xs select-none">
          <div className="bg-[#fdfbf7] border border-slate-100 rounded-3xl shadow-2xl p-6 max-w-sm w-full space-y-4 animate-in fade-in zoom-in duration-150 text-center">
            <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-2">
              <span className="text-2xl">🧹</span>
            </div>
            <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">Buidar Sessió?</h3>
            <p className="text-xs text-slate-500 leading-relaxed font-semibold">
              Vols buidar completament tot el plan d'entrenament seleccionat? Tots els exercicis programats es trauran d'aquesta sessió.
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={confirmClearSession}
                className="flex-1 py-2.5 bg-rose-650 hover:bg-rose-750 text-white rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer border-none"
              >
                Sí, buidar
              </button>
              <button
                type="button"
                onClick={() => setShowClearSessionConfirm(false)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer border-none"
              >
                Cancel·lar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM CONFIRMATION DIALOG FOR SESSION DUPLICATION OVERWRITE */}
      {duplicateTargetSession && (
        <div className="fixed inset-0 bg-slate-950/75 flex items-center justify-center p-4 z-50 backdrop-blur-xs select-none">
          <div className="bg-[#fdfbf7] border border-slate-100 rounded-3xl shadow-2xl p-6 max-w-sm w-full space-y-4 animate-in fade-in zoom-in duration-150 text-center">
            <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-2">
              <span className="text-2xl">⚠️</span>
            </div>
            <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">Sobreescriure {duplicateTargetSession.targetBadge}?</h3>
            <p className="text-xs text-slate-500 leading-relaxed font-semibold">
              S'eliminaran els <span className="text-rose-650 font-bold">{duplicateTargetSession.drillsCount} exercicis</span> actuals de "{duplicateTargetSession.targetLabel}" per duplicar aquesta sessió. Vols prosseguir?
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onDuplicateSession(duplicateTargetSession.sourceId, duplicateTargetSession.targetId);
                  setDuplicateTargetSession(null);
                  setShowDuplicateDropdown(false);
                }}
                className="flex-1 py-2.5 bg-rose-650 hover:bg-rose-750 text-white rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer border-none"
              >
                Sí, sobreescriure
              </button>
              <button
                type="button"
                onClick={() => setDuplicateTargetSession(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer border-none"
              >
                Cancel·lar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM CONFIRMATION DIALOG FOR PRESET LOAD */}
      {pendingPreset && (
        <div className="fixed inset-0 bg-slate-950/75 flex items-center justify-center p-4 z-50 backdrop-blur-xs select-none">
          <div className="bg-[#fdfbf7] border border-slate-100 rounded-3xl shadow-2xl p-6 max-w-sm w-full space-y-4 animate-in fade-in zoom-in duration-150 text-center">
            <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-2">
              <span className="text-2xl">⚠️</span>
            </div>
            <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">Carregar Preset?</h3>
            <p className="text-xs text-slate-500 leading-relaxed font-semibold">
              Estàs segur que vols substituir els <span className="text-rose-600 font-bold">{session.drills.length} exercicis</span> actuals d'aquesta sessió per carregar el preset?
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  executeLoadPreset(pendingPreset);
                  setPendingPreset(null);
                }}
                className="flex-1 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer border-none"
              >
                Sí, carregar
              </button>
              <button
                type="button"
                onClick={() => setPendingPreset(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer border-none"
              >
                Cancel·lar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SESSION TEMPLATES LIBRARY MODAL */}
      <SessionTemplatesModal
        isOpen={showTemplatesModal}
        onClose={() => setShowTemplatesModal(false)}
        templates={sessionTemplates}
        drills={drills}
        activePlan={activePlan}
        activeSession={session}
        allSessions={allSessions}
        initialTab={templatesModalInitialTab}
        onApplyTemplateToSession={(tpl, targetId) => {
          if (onApplyTemplateToSession) onApplyTemplateToSession(tpl, targetId);
        }}
        onSaveCurrentSessionAsTemplate={(name, cat, desc, customSession) => {
          if (onSaveCurrentSessionAsTemplate) onSaveCurrentSessionAsTemplate(name, cat, desc, customSession);
        }}
        onCreateTemplateFromScratch={(newTpl) => {
          if (onCreateTemplateFromScratch) onCreateTemplateFromScratch(newTpl);
        }}
        onDeleteTemplate={(tplId) => {
          if (onDeleteTemplate) onDeleteTemplate(tplId);
        }}
        triggerToast={triggerToast}
      />

      {/* Post-Training Performance Summary Modal (RPE) */}
      {showPerformanceSummary && (
        <PerformanceSummaryModal
          session={session}
          drills={drills}
          onClose={() => setShowPerformanceSummary(false)}
          onToggleCompleteSession={onToggleCompleteSession}
          isCompleted={isCurrentSessionCompleted}
        />
      )}
    </div>
  );
}
