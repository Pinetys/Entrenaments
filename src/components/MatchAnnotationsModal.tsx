import React, { useState, useMemo } from 'react';
import { 
  X, 
  Save, 
  Trash2, 
  Plus, 
  BarChart3, 
  Minus, 
  Trophy, 
  Calendar, 
  Shield, 
  Target, 
  Sparkles, 
  AlertCircle, 
  Bot, 
  Loader2, 
  Copy, 
  Check, 
  Edit3, 
  ArrowLeft,
  Flame,
  Home,
  Plane,
  Zap,
  ChevronDown,
  ChevronUp,
  Users,
  CheckCircle2
} from 'lucide-react';
import { WeeklyPlan, MatchAnnotation, TeamType, TeamStats, PlayerMatchStats, TrainingSession, Player } from '../types';

interface MatchAnnotationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activePlan: WeeklyPlan;
  initialDateIndex?: number | string;
  initialDateStr?: string;
  initialMatch?: MatchAnnotation | null;
  onSaveAnnotation: (dateIndex: number | string, annotation: MatchAnnotation, targetTeam?: TeamType) => void;
  onDeleteAnnotation: (dateIndex: number | string, targetTeam?: TeamType) => void;
  triggerToast?: (msg: string) => void;
  selectedTeam?: TeamType;
  onSelectTeam?: (team: TeamType) => void;
  allWeeklyPlans?: WeeklyPlan[];
  players?: Player[];
  onCreateSessionFromMatch?: (newSession: TrainingSession) => void;
}

export default function MatchAnnotationsModal({
  isOpen,
  onClose,
  activePlan,
  initialDateIndex,
  initialDateStr,
  initialMatch,
  onSaveAnnotation,
  onDeleteAnnotation,
  triggerToast,
  selectedTeam = 'junior_a',
  onSelectTeam,
  allWeeklyPlans = [],
  players = [],
  onCreateSessionFromMatch
}: MatchAnnotationsModalProps) {
  // Active Team state (separated between junior_a and senior)
  const [currentTeam, setCurrentTeam] = useState<TeamType>(selectedTeam || activePlan.team || 'junior_a');
  
  // Tab state: 'stats' (Averages & Season stats), 'matches' (Match List), 'form' (Add/Edit Match)
  const [activeTab, setActiveTab] = useState<'stats' | 'matches' | 'form'>('stats');

  // Form State for Adding / Editing Match
  const [editingDateIndex, setEditingDateIndex] = useState<number | string | null>(null);
  const [formOpponent, setFormOpponent] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(() => new Date().toLocaleDateString('ca-ES'));
  const [formIsHome, setFormIsHome] = useState<boolean>(true);
  const [formOurScore, setFormOurScore] = useState<string>('');
  const [formOpponentScore, setFormOpponentScore] = useState<string>('');
  
  // Simplified Stats Counters
  const [fg2Made, setFg2Made] = useState<number>(0);
  const [fg2Missed, setFg2Missed] = useState<number>(0);
  const [fg3Made, setFg3Made] = useState<number>(0);
  const [fg3Missed, setFg3Missed] = useState<number>(0);
  const [ftMade, setFtMade] = useState<number>(0);
  const [ftMissed, setFtMissed] = useState<number>(0);
  const [offRebounds, setOffRebounds] = useState<number>(0);
  const [defRebounds, setDefRebounds] = useState<number>(0);
  const [lostPasses, setLostPasses] = useState<number>(0); // Turnovers
  const [steals, setSteals] = useState<number>(0); // Recoveries
  const [fouls, setFouls] = useState<number>(0);
  const [generalNotes, setGeneralNotes] = useState<string>('');

  // Player Match Stats & Expanded states
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>('match-junior_a-manresa-1');
  const [formPlayerStats, setFormPlayerStats] = useState<PlayerMatchStats[]>([]);
  const [showPlayerStatsInForm, setShowPlayerStatsInForm] = useState<boolean>(true);

  // AI Advice & confirm delete states
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState<boolean>(false);
  const [copiedAi, setCopiedAi] = useState<boolean>(false);
  const [confirmDeleteDateIndex, setConfirmDeleteDateIndex] = useState<number | string | null>(null);

  // Switch team and notify parent if provided
  const handleTeamChange = (newTeam: TeamType) => {
    setCurrentTeam(newTeam);
    if (onSelectTeam) {
      onSelectTeam(newTeam);
    }
    setActiveTab('stats');
    setAiAdvice(null);
  };

  // Compile all matches strictly for currentTeam across plans
  const teamMatches = useMemo(() => {
    const list: (MatchAnnotation & { planId: string })[] = [];
    const targetPlans = allWeeklyPlans.length > 0 ? allWeeklyPlans : [activePlan];

    targetPlans.forEach(plan => {
      const planBelongsToTeam = currentTeam === 'senior' ? plan.team === 'senior' : plan.team !== 'senior';
      if (plan.matchAnnotations) {
        Object.entries(plan.matchAnnotations).forEach(([key, ann]) => {
          if (!ann) return;
          // Match belongs to currentTeam if annotation.team explicitly matches, OR if plan belongs to team
          const isThisTeam = ann.team ? ann.team === currentTeam : planBelongsToTeam;
          if (isThisTeam) {
            // Avoid duplicate by id
            if (!list.some(m => m.id === ann.id && m.dateIndex === ann.dateIndex)) {
              list.push({
                ...ann,
                dateIndex: ann.dateIndex !== undefined ? ann.dateIndex : parseInt(key, 10) || 0,
                team: currentTeam,
                planId: plan.id
              });
            }
          }
        });
      }
    });

    // Sort descending by date or dateIndex
    return list.sort((a, b) => {
      const aVal = typeof a.dateIndex === 'number' ? a.dateIndex : (a.matchDate || String(a.dateIndex));
      const bVal = typeof b.dateIndex === 'number' ? b.dateIndex : (b.matchDate || String(b.dateIndex));
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return bVal - aVal;
      }
      return String(bVal).localeCompare(String(aVal));
    });
  }, [allWeeklyPlans, activePlan, currentTeam]);

  // Aggregate Season Statistics ONLY for the currentTeam
  const aggregateStats = useMemo(() => {
    const totalMatches = teamMatches.length;
    if (totalMatches === 0) {
      return {
        totalMatches: 0,
        wins: 0,
        losses: 0,
        winPct: 0,
        totalPointsScored: 0,
        totalPointsConceded: 0,
        avgPointsScored: '0.0',
        avgPointsConceded: '0.0',
        pointDifferential: '+0.0',
        // Shooting
        fg2Made: 0,
        fg2Missed: 0,
        fg2Total: 0,
        fg2Pct: '0.0',
        avgFg2Made: '0.0',
        fg3Made: 0,
        fg3Missed: 0,
        fg3Total: 0,
        fg3Pct: '0.0',
        avgFg3Made: '0.0',
        ftMade: 0,
        ftMissed: 0,
        ftTotal: 0,
        ftPct: '0.0',
        avgFtMade: '0.0',
        // Rebounds & Turnovers
        avgOffReb: '0.0',
        avgDefReb: '0.0',
        avgTotalReb: '0.0',
        avgTurnovers: '0.0',
        avgSteals: '0.0',
        avgFouls: '0.0',
        homeWins: 0,
        homeLosses: 0,
        awayWins: 0,
        awayLosses: 0
      };
    }

    let wins = 0;
    let losses = 0;
    let totalPointsScored = 0;
    let totalPointsConceded = 0;
    let homeWins = 0;
    let homeLosses = 0;
    let awayWins = 0;
    let awayLosses = 0;

    let totFg2M = 0;
    let totFg2Miss = 0;
    let totFg3M = 0;
    let totFg3Miss = 0;
    let totFtM = 0;
    let totFtMiss = 0;
    let totOffReb = 0;
    let totDefReb = 0;
    let totTurnovers = 0;
    let totSteals = 0;
    let totFouls = 0;

    teamMatches.forEach(m => {
      const our = typeof m.ourScore === 'number' ? m.ourScore : parseInt(m.ourScore || '0', 10) || 0;
      const opp = typeof m.opponentScore === 'number' ? m.opponentScore : parseInt(m.opponentScore || '0', 10) || 0;
      totalPointsScored += our;
      totalPointsConceded += opp;

      if (our > opp) {
        wins++;
        if (m.isHome !== false) homeWins++;
        else awayWins++;
      } else if (our < opp || (our > 0 && opp > 0)) {
        losses++;
        if (m.isHome !== false) homeLosses++;
        else awayLosses++;
      }

      const ts = m.teamStats;
      if (ts) {
        totFg2M += ts.fg2Made || 0;
        totFg2Miss += ts.fg2Missed || 0;
        totFg3M += ts.fg3Made || 0;
        totFg3Miss += ts.fg3Missed || 0;
        totFtM += ts.ftMade || 0;
        totFtMiss += ts.ftMissed || 0;
        totOffReb += ts.offRebounds || 0;
        totDefReb += ts.defRebounds || 0;
        totTurnovers += (ts.lostPasses || 0) + (ts.otherTurnovers || 0);
        totSteals += ts.steals || 0;
        totFouls += ts.fouls || 0;
      }
    });

    const winPct = totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : 0;
    const avgScored = (totalPointsScored / totalMatches).toFixed(1);
    const avgConceded = (totalPointsConceded / totalMatches).toFixed(1);
    const diff = (parseFloat(avgScored) - parseFloat(avgConceded)).toFixed(1);

    const fg2Tot = totFg2M + totFg2Miss;
    const fg3Tot = totFg3M + totFg3Miss;
    const ftTot = totFtM + totFtMiss;

    return {
      totalMatches,
      wins,
      losses,
      winPct,
      totalPointsScored,
      totalPointsConceded,
      avgPointsScored: avgScored,
      avgPointsConceded: avgConceded,
      pointDifferential: parseFloat(diff) >= 0 ? `+${diff}` : diff,
      // 2P
      fg2Made: totFg2M,
      fg2Missed: totFg2Miss,
      fg2Total: fg2Tot,
      fg2Pct: fg2Tot > 0 ? ((totFg2M / fg2Tot) * 100).toFixed(1) : '0.0',
      avgFg2Made: (totFg2M / totalMatches).toFixed(1),
      // 3P
      fg3Made: totFg3M,
      fg3Missed: totFg3Miss,
      fg3Total: fg3Tot,
      fg3Pct: fg3Tot > 0 ? ((totFg3M / fg3Tot) * 100).toFixed(1) : '0.0',
      avgFg3Made: (totFg3M / totalMatches).toFixed(1),
      // FT
      ftMade: totFtM,
      ftMissed: totFtMiss,
      ftTotal: ftTot,
      ftPct: ftTot > 0 ? ((totFtM / ftTot) * 100).toFixed(1) : '0.0',
      avgFtMade: (totFtM / totalMatches).toFixed(1),
      // Rebounds & Turnovers
      avgOffReb: (totOffReb / totalMatches).toFixed(1),
      avgDefReb: (totDefReb / totalMatches).toFixed(1),
      avgTotalReb: ((totOffReb + totDefReb) / totalMatches).toFixed(1),
      avgTurnovers: (totTurnovers / totalMatches).toFixed(1),
      avgSteals: (totSteals / totalMatches).toFixed(1),
      avgFouls: (totFouls / totalMatches).toFixed(1),
      homeWins,
      homeLosses,
      awayWins,
      awayLosses
    };
  }, [teamMatches, currentTeam]);

  // Reset form to blank
  const resetForm = () => {
    setEditingDateIndex(null);
    setFormOpponent('');
    setFormDate(new Date().toLocaleDateString('ca-ES'));
    setFormIsHome(true);
    setFormOurScore('');
    setFormOpponentScore('');
    setFg2Made(0);
    setFg2Missed(0);
    setFg3Made(0);
    setFg3Missed(0);
    setFtMade(0);
    setFtMissed(0);
    setOffRebounds(0);
    setDefRebounds(0);
    setLostPasses(0);
    setSteals(0);
    setFouls(0);
    setGeneralNotes('');

    if (players && players.length > 0) {
      setFormPlayerStats(players.map(p => ({
        playerId: p.id,
        number: p.number,
        name: p.name,
        minutes: 0,
        points: 0,
        rebounds: 0,
        offRebounds: 0,
        defRebounds: 0,
        assists: 0,
        turnovers: 0,
        steals: 0,
        fouls: 0,
        ftMade: 0,
        ftAttempted: 0,
        fg2Made: 0,
        fg2Attempted: 0,
        fg3Made: 0,
        fg3Attempted: 0
      })));
    } else {
      setFormPlayerStats([]);
    }
  };

  // Open form for a new match
  const handleOpenNewMatch = () => {
    resetForm();
    const newIndex = Date.now() % 100000;
    setEditingDateIndex(newIndex);
    setActiveTab('form');
  };

  // Open form to edit existing match
  const handleEditMatch = (match: MatchAnnotation) => {
    setEditingDateIndex(match.dateIndex);
    setFormOpponent(match.opponent || '');
    setFormDate(match.matchDate || new Date().toLocaleDateString('ca-ES'));
    setFormIsHome(match.isHome !== false);
    setFormOurScore(match.ourScore !== undefined ? match.ourScore.toString() : '');
    setFormOpponentScore(match.opponentScore !== undefined ? match.opponentScore.toString() : '');
    
    const ts = match.teamStats || {};
    setFg2Made(ts.fg2Made || 0);
    setFg2Missed(ts.fg2Missed || 0);
    setFg3Made(ts.fg3Made || 0);
    setFg3Missed(ts.fg3Missed || 0);
    setFtMade(ts.ftMade || 0);
    setFtMissed(ts.ftMissed || 0);
    setOffRebounds(ts.offRebounds || 0);
    setDefRebounds(ts.defRebounds || 0);
    setLostPasses(ts.lostPasses || ts.otherTurnovers || 0);
    setSteals(ts.steals || 0);
    setFouls(ts.fouls || 0);
    setGeneralNotes(match.generalNotes || '');

    if (match.playerStats && match.playerStats.length > 0) {
      setFormPlayerStats(match.playerStats);
    } else if (players && players.length > 0) {
      setFormPlayerStats(players.map(p => ({
        playerId: p.id,
        number: p.number,
        name: p.name,
        minutes: 0,
        points: 0,
        rebounds: 0,
        offRebounds: 0,
        defRebounds: 0,
        assists: 0,
        turnovers: 0,
        steals: 0,
        fouls: 0,
        ftMade: 0,
        ftAttempted: 0,
        fg2Made: 0,
        fg2Attempted: 0,
        fg3Made: 0,
        fg3Attempted: 0
      })));
    } else {
      setFormPlayerStats([]);
    }
    setActiveTab('form');
  };

  // Auto calculate team totals from formPlayerStats
  const handleAutoCalculateFromPlayerStats = () => {
    let tot2PMade = 0;
    let tot2PMissed = 0;
    let tot3PMade = 0;
    let tot3PMissed = 0;
    let totFTMade = 0;
    let totFTMissed = 0;
    let totOffReb = 0;
    let totDefReb = 0;
    let totLost = 0;
    let totSteals = 0;
    let totFouls = 0;
    let totPoints = 0;

    formPlayerStats.forEach(p => {
      const p2m = p.fg2Made || 0;
      const p2att = p.fg2Attempted || p2m;
      tot2PMade += p2m;
      tot2PMissed += Math.max(0, p2att - p2m);

      const p3m = p.fg3Made || 0;
      const p3att = p.fg3Attempted || p3m;
      tot3PMade += p3m;
      tot3PMissed += Math.max(0, p3att - p3m);

      const ftm = p.ftMade || 0;
      const ftatt = p.ftAttempted || ftm;
      totFTMade += ftm;
      totFTMissed += Math.max(0, ftatt - ftm);

      totOffReb += p.offRebounds || 0;
      totDefReb += p.defRebounds || (p.rebounds ? Math.max(0, p.rebounds - (p.offRebounds || 0)) : 0);
      totLost += p.turnovers || 0;
      totSteals += p.steals || 0;
      totFouls += p.fouls || 0;

      const calcPts = (p.points !== undefined && p.points > 0) ? p.points : (p2m * 2 + p3m * 3 + ftm);
      totPoints += calcPts;
    });

    setFg2Made(tot2PMade);
    setFg2Missed(tot2PMissed);
    setFg3Made(tot3PMade);
    setFg3Missed(tot3PMissed);
    setFtMade(totFTMade);
    setFtMissed(totFTMissed);
    setOffRebounds(totOffReb);
    setDefRebounds(totDefReb);
    setLostPasses(totLost);
    setSteals(totSteals);
    setFouls(totFouls);
    setFormOurScore(totPoints.toString());

    if (triggerToast) {
      triggerToast(`📊 Totals d'equip calculats des del box-score: ${totPoints} punts, ${totLost} pèrdues, ${totOffReb + totDefReb} rebots!`);
    }
  };

  // Generate Specific Training Session addressing the exact weaknesses identified in the match
  const handleGenerateSpecificPlan = (match: MatchAnnotation) => {
    const ts = match.teamStats || {};
    const turnovers = (ts.lostPasses || 0) + (ts.otherTurnovers || 0);
    const ftMade = ts.ftMade || 0;
    const ftMissed = ts.ftMissed || 0;
    const ftTot = ftMade + ftMissed;
    const ftPct = ftTot > 0 ? (ftMade / ftTot) * 100 : 100;
    const defReb = ts.defRebounds || 0;

    const sessionDrills: { drillId: string; duration: number; notes: string }[] = [];

    // 1. Escalfament dinàmic de ritme i passada (10 min)
    sessionDrills.push({
      drillId: 'drill-rueda-11',
      duration: 10,
      notes: "Escalfament dinàmic explosiu. Activació de cames, passada tensa al pit i canvis de ritme abans de situacions de pressió."
    });

    // 2. Sortida de pressió 1-2-1-1 (18 min) - Directa resposta a les pèrdues
    sessionDrills.push({
      drillId: 'drill-press-break',
      duration: 18,
      notes: `⚠️ ${turnovers} pèrdues de pilota vs ${match.opponent || 'rival'}: Treball prioritari d'escapada del base, inversió ràpida de pilota en 2 passades i flaix al mig del camp per trencar el trap.`
    });

    // 3. Tirs Lliures sota fatiga i pressió psicològica (8 min) - Directa resposta als tirs lliures
    sessionDrills.push({
      drillId: 'virtual-freethrows',
      duration: 8,
      notes: ftTot > 0
        ? `⚠️ ${Math.round(ftPct)}% en Tirs Lliures (${ftMade}/${ftTot}) al partit: Sèries de 2 tirs lliures amb freqüència cardíaca alta. Objectiu col·lectiu: mínim 75% d'encert d'equip.`
        : `⚠️ Treball de Tirs Lliures sota fatiga al tram final del partit: Sèries de 2 tirs lliures amb freqüència cardíaca alta. Objectiu col·lectiu: mínim 75% d'encert d'equip.`
    });

    // 4. Bloqueig de rebot defensiu / Defensa Shell 4x4 (17 min)
    sessionDrills.push({
      drillId: 'drill-defensa-shell',
      duration: 17,
      notes: `⚠️ Dèficit en rebot defensiu (${defReb} rebots defensius): Bloqueig de rebot (box out) obligatori a tots els llançaments. Contacte de pit amb l'atacant abans de mirar la pilota.`
    });

    // 5. Transició defensiva i balanç ràpid 3x2 / 2x1 (15 min) - Evitar cistelles fàcils post-pèrdua
    sessionDrills.push({
      drillId: 'drill-junior-transicion-3x2',
      duration: 15,
      notes: "Balanç defensiu immediat post-tir o pèrdua. Comunicació verbal, aturar el jugador de pilota i protecció del cèrcol en inferioritat 2x1."
    });

    // 6. Roda de tir competitiva amb ritme real de partit (7 min)
    sessionDrills.push({
      drillId: 'drill-rueda-tiro-competitiva',
      duration: 7,
      notes: "Tir exterior des de cantonades i 45° amb rotació ràpida per finalitzar l'entrenament amb confiança anotadora."
    });

    const totalDur = sessionDrills.reduce((acc, d) => acc + d.duration, 0);
    const newSessionId = `sess-post-match-${Date.now()}`;
    const oppName = match.opponent || 'Rival Júnior A';

    const getNextWednesdayIsoDate = () => {
      const d = new Date();
      const day = d.getDay();
      const diff = (3 - day + 7) % 7 || 7;
      d.setDate(d.getDate() + diff);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayNum = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${dayNum}`;
    };

    const newSession: TrainingSession = {
      id: newSessionId,
      name: `⚡ Sessió Específica Post-Partit: ${oppName} (Sortida Pressió, Rebot Defensiu & Tirs Lliures)`,
      dayOfWeek: 'Dimecres',
      scheduledTime: `${getNextWednesdayIsoDate()}T20:00`,
      totalDuration: totalDur,
      drills: sessionDrills,
      team: currentTeam
    };

    if (onCreateSessionFromMatch) {
      onCreateSessionFromMatch(newSession);
    } else {
      if (triggerToast) {
        triggerToast(`⚡ Pla d'entrenament específic generat correctament per al partit!`);
      }
    }
  };

  // Synchronize when opened with initial date or match from calendar
  React.useEffect(() => {
    if (!isOpen) return;
    if (initialMatch) {
      handleEditMatch(initialMatch);
    } else if (initialDateStr) {
      resetForm();
      setFormDate(initialDateStr);
      if (initialDateIndex !== undefined && initialDateIndex !== null) {
        setEditingDateIndex(initialDateIndex);
      } else {
        setEditingDateIndex(Date.now() % 100000);
      }
      setActiveTab('form');
    }
  }, [isOpen, initialMatch, initialDateStr, initialDateIndex]);

  // Save match cleanly with team tag
  const handleSaveMatch = () => {
    if (!formOpponent.trim()) {
      if (triggerToast) triggerToast('⚠️ Si us plau, introdueix el nom del rival.');
      return;
    }

    const dateIdx = editingDateIndex !== null ? editingDateIndex : Date.now() % 100000;
    const annotation: MatchAnnotation = {
      id: `match-${currentTeam}-${dateIdx}`,
      dateIndex: dateIdx,
      team: currentTeam,
      matchDate: formDate.trim() || new Date().toLocaleDateString('ca-ES'),
      opponent: formOpponent.trim(),
      isHome: formIsHome,
      ourScore: formOurScore ? parseInt(formOurScore, 10) : 0,
      opponentScore: formOpponentScore ? parseInt(formOpponentScore, 10) : 0,
      generalNotes: generalNotes.trim(),
      teamStats: {
        lostPasses,
        otherTurnovers: 0,
        fg2Made,
        fg2Missed,
        fg3Made,
        fg3Missed,
        ftMade,
        ftMissed,
        offRebounds,
        defRebounds,
        steals,
        fouls,
        blocks: 0
      },
      playerStats: formPlayerStats.filter(p => (p.minutes || 0) > 0 || (p.points || 0) > 0 || (p.fouls || 0) > 0 || (p.turnovers || 0) > 0 || (p.rebounds || 0) > 0 || (p.assists || 0) > 0 || (p.ftAttempted || 0) > 0),
      updatedAt: new Date().toISOString()
    };

    onSaveAnnotation(dateIdx, annotation, currentTeam);
    if (triggerToast) {
      triggerToast(`✅ Partit contra ${formOpponent.trim()} desat per a ${currentTeam === 'senior' ? 'Sènior' : 'Júnior A'}!`);
    }
    setActiveTab('matches');
  };

  // Delete match
  const handleDelete = (dateIndex: number | string) => {
    setConfirmDeleteDateIndex(dateIndex);
  };

  const confirmExecuteDelete = () => {
    if (confirmDeleteDateIndex === null) return;
    onDeleteAnnotation(confirmDeleteDateIndex, currentTeam);
    if (triggerToast) triggerToast('🗑️ Partit eliminat correctament.');
    setConfirmDeleteDateIndex(null);
  };

  // Quick Counter adjustments
  const step = (setter: React.Dispatch<React.SetStateAction<number>>, delta: number) => {
    setter(prev => Math.max(0, prev + delta));
  };

  // AI Coach Analysis request
  const handleGenerateAiAdvice = async () => {
    setLoadingAi(true);
    try {
      const res = await fetch('/api/ai/coach-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          microcycleName: `${currentTeam === 'senior' ? 'Sènior Masculí' : 'Júnior A Masculí'} - Estadístiques`,
          matchAnnotation: {
            opponent: `Resum Temporada (${teamMatches.length} partits)`,
            teamStats: {
              fg2Made: aggregateStats.fg2Made,
              fg2Missed: aggregateStats.fg2Missed,
              fg3Made: aggregateStats.fg3Made,
              fg3Missed: aggregateStats.fg3Missed,
              ftMade: aggregateStats.ftMade,
              ftMissed: aggregateStats.ftMissed,
              offRebounds: Math.round(parseFloat(aggregateStats.avgOffReb) * aggregateStats.totalMatches),
              defRebounds: Math.round(parseFloat(aggregateStats.avgDefReb) * aggregateStats.totalMatches),
              lostPasses: Math.round(parseFloat(aggregateStats.avgTurnovers) * aggregateStats.totalMatches),
              steals: Math.round(parseFloat(aggregateStats.avgSteals) * aggregateStats.totalMatches),
              fouls: Math.round(parseFloat(aggregateStats.avgFouls) * aggregateStats.totalMatches)
            }
          }
        })
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Static host fallback');
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al connectar');
      setAiAdvice(data.advice);
      if (triggerToast) triggerToast('✨ Anàlisi de la temporada generada!');
    } catch (e: any) {
      // Fallback local diagnosis if server AI route not reached
      const advice = `🏀 Anàlisi Tàctica de l'Entrenador (${currentTeam === 'senior' ? 'Sènior' : 'Júnior A'}):\n` +
        `• Eficiència de tir: 2P ${aggregateStats.fg2Pct}%, 3P ${aggregateStats.fg3Pct}%, TL ${aggregateStats.ftPct}%.\n` +
        `• Pèrdues de pilota: ${aggregateStats.avgTurnovers} per partit. Recomanació: Treballar línies de passada i protecció de bola.\n` +
        `• Rebot: Mitjana de ${aggregateStats.avgTotalReb} rebots per partit. Treballar el bloqueig de rebot defensiu.`;
      setAiAdvice(advice);
    } finally {
      setLoadingAi(false);
    }
  };

  // Shooting percentages in Form
  const formFg2Tot = fg2Made + fg2Missed;
  const formFg2Pct = formFg2Tot > 0 ? Math.round((fg2Made / formFg2Tot) * 100) : 0;

  const formFg3Tot = fg3Made + fg3Missed;
  const formFg3Pct = formFg3Tot > 0 ? Math.round((fg3Made / formFg3Tot) * 100) : 0;

  const formFtTot = ftMade + ftMissed;
  const formFtPct = formFtTot > 0 ? Math.round((ftMade / formFtTot) * 100) : 0;

  if (!isOpen) return null;

  return (
    <div id="modal-match-annotations" className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-xs select-none">
      <div className="bg-slate-900 border border-slate-750 text-slate-100 rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        
        {/* MODAL HEADER WITH DEDICATED TEAM SEGREGATION */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-orange-500/20 text-orange-400 border border-orange-500/30">
              <BarChart3 size={22} />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                Estadístiques i Partits
              </h2>
              <p className="text-xs text-slate-400">
                Seguiment separat i independent per a cada equip
              </p>
            </div>
          </div>

          {/* STRICT TEAM TOGGLE SELECTOR - ALWAYS SEPARATED */}
          <div className="flex items-center gap-2">
            <div className="bg-slate-850 p-1 rounded-xl border border-slate-750 flex items-center shadow-inner">
              <button
                type="button"
                id="btn-team-select-junior"
                onClick={() => handleTeamChange('junior_a')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                  currentTeam === 'junior_a'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>🏀 Júnior A</span>
                <span className="text-[10px] bg-black/30 px-1.5 py-0.2 rounded-full font-mono">
                  {teamMatches.filter(m => m.team === 'junior_a' || !m.team).length}
                </span>
              </button>

              <button
                type="button"
                id="btn-team-select-senior"
                onClick={() => handleTeamChange('senior')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                  currentTeam === 'senior'
                    ? 'bg-amber-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>🏆 Sènior</span>
                <span className="text-[10px] bg-black/30 px-1.5 py-0.2 rounded-full font-mono">
                  {allWeeklyPlans.reduce((acc, p) => {
                    if (p.team === 'senior' && p.matchAnnotations) {
                      return acc + Object.keys(p.matchAnnotations).length;
                    }
                    return acc;
                  }, 0)}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition cursor-pointer"
              title="Tancar"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* NAVIGATION BAR (TAB SWITCHER & ADD BUTTON) */}
        <div className="px-5 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="tab-btn-stats"
              onClick={() => setActiveTab('stats')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'stats'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-850 hover:bg-slate-800 border border-slate-750'
              }`}
            >
              <BarChart3 size={14} />
              <span>Promedis & Resum</span>
            </button>

            <button
              type="button"
              id="tab-btn-matches"
              onClick={() => setActiveTab('matches')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'matches'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-850 hover:bg-slate-800 border border-slate-750'
              }`}
            >
              <Calendar size={14} />
              <span>Partits Jugats ({teamMatches.length})</span>
            </button>
          </div>

          {activeTab !== 'form' && (
            <button
              type="button"
              id="btn-add-new-match"
              onClick={handleOpenNewMatch}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs rounded-xl shadow transition flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} strokeWidth={2.5} />
              <span>Nou Partit</span>
            </button>
          )}

          {activeTab === 'form' && (
            <button
              type="button"
              onClick={() => setActiveTab('matches')}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-bold rounded-xl transition flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Tornar a la llista</span>
            </button>
          )}
        </div>

        {/* MODAL BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          
          {/* TAB 1: PROMEDIS I RESUM GENERAL */}
          {activeTab === 'stats' && (
            <div className="space-y-6 animate-in fade-in duration-150">
              
              {/* CURRENT TEAM BANNER */}
              <div className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                currentTeam === 'senior' 
                  ? 'bg-amber-950/25 border-amber-500/30 text-amber-200' 
                  : 'bg-blue-950/25 border-blue-500/30 text-blue-200'
              }`}>
                <div className="flex items-center gap-2">
                  <Trophy size={18} className={currentTeam === 'senior' ? 'text-amber-400' : 'text-blue-400'} />
                  <span className="font-extrabold text-sm">
                    Estadístiques de: {currentTeam === 'senior' ? 'Sènior Masculí' : 'Júnior A Masculí'}
                  </span>
                </div>
                <span className="text-xs bg-slate-900/80 px-2.5 py-1 rounded-full font-mono font-bold border border-slate-700">
                  {aggregateStats.totalMatches} partits acumulats
                </span>
              </div>

              {aggregateStats.totalMatches === 0 ? (
                <div className="p-8 text-center bg-slate-950/50 border border-slate-800 rounded-3xl space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                    <BarChart3 size={24} />
                  </div>
                  <h3 className="text-base font-bold text-white">Cap partit registrat per a aquest equip</h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Afegeix el resultat i les estadístiques del teu primer partit per veure aquí automàticament els percentatges de tir, mitjanes de punts, rebots i pèrdues.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenNewMatch}
                    className="mt-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow transition inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={15} />
                    <span>Afegir Primer Partit</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* SEASON OVERVIEW TARGET CARDS */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    
                    {/* WINS / LOSSES */}
                    <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 flex flex-col justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Balanç Victòries</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-black font-mono text-emerald-400">
                          {aggregateStats.wins}V - {aggregateStats.losses}D
                        </span>
                      </div>
                      <span className="text-[11px] font-bold text-slate-400 mt-1">
                        {aggregateStats.winPct}% de victòries
                      </span>
                    </div>

                    {/* POINTS PER GAME */}
                    <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 flex flex-col justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Punts a Favor (PPG)</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-black font-mono text-blue-400">
                          {aggregateStats.avgPointsScored}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 mt-1">
                        Encaixats: <span className="text-slate-300 font-mono font-bold">{aggregateStats.avgPointsConceded}</span>
                      </span>
                    </div>

                    {/* DIFFERENTIAL */}
                    <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 flex flex-col justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Diferencial Net</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className={`text-2xl font-black font-mono ${
                          parseFloat(aggregateStats.pointDifferential) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}>
                          {aggregateStats.pointDifferential}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 mt-1">
                        per partit jugat
                      </span>
                    </div>

                    {/* REBOUNDS */}
                    <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 flex flex-col justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Rebots / Partit</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-2xl font-black font-mono text-amber-400">
                          {aggregateStats.avgTotalReb}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 mt-1">
                        Of: <span className="font-mono font-bold text-slate-300">{aggregateStats.avgOffReb}</span> | Def: <span className="font-mono font-bold text-slate-300">{aggregateStats.avgDefReb}</span>
                      </span>
                    </div>

                  </div>

                  {/* SHOOTING EFFICIENCY SECTION */}
                  <div className="bg-slate-950 p-4 sm:p-5 rounded-2xl border border-slate-800 space-y-4">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Target size={14} className="text-emerald-400" />
                      <span>Efectivitat en el Tir ({currentTeam === 'senior' ? 'Sènior' : 'Júnior A'})</span>
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      
                      {/* 2 POINTS */}
                      <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-300">🏀 Tir de 2 (2P)</span>
                          <span className="text-lg font-black font-mono text-emerald-400">
                            {aggregateStats.fg2Pct}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, parseFloat(aggregateStats.fg2Pct))}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                          <span>Total: {aggregateStats.fg2Made}/{aggregateStats.fg2Total}</span>
                          <span>{aggregateStats.avgFg2Made} anotats/partit</span>
                        </div>
                      </div>

                      {/* 3 POINTS */}
                      <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-300">🎯 Tir de 3 (3P)</span>
                          <span className="text-lg font-black font-mono text-blue-400">
                            {aggregateStats.fg3Pct}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-blue-500 rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, parseFloat(aggregateStats.fg3Pct))}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                          <span>Total: {aggregateStats.fg3Made}/{aggregateStats.fg3Total}</span>
                          <span>{aggregateStats.avgFg3Made} triples/partit</span>
                        </div>
                      </div>

                      {/* FREE THROWS */}
                      <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-300">⚡ Tirs Lliures (TL)</span>
                          <span className="text-lg font-black font-mono text-amber-400">
                            {aggregateStats.ftPct}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-amber-500 rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, parseFloat(aggregateStats.ftPct))}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                          <span>Total: {aggregateStats.ftMade}/{aggregateStats.ftTotal}</span>
                          <span>{aggregateStats.avgFtMade} TL/partit</span>
                        </div>
                      </div>

                    </div>
                  </div>

                  {/* DEFENSE & CONTROL SECTION */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    
                    <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Pèrdues / Partit</span>
                        <span className="text-xl font-black font-mono text-rose-400 mt-0.5 block">
                          {aggregateStats.avgTurnovers}
                        </span>
                      </div>
                      <AlertCircle size={24} className="text-rose-400/50" />
                    </div>

                    <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Recuperacions / Partit</span>
                        <span className="text-xl font-black font-mono text-emerald-400 mt-0.5 block">
                          {aggregateStats.avgSteals}
                        </span>
                      </div>
                      <Shield size={24} className="text-emerald-400/50" />
                    </div>

                    <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Faltes Comeses / Partit</span>
                        <span className="text-xl font-black font-mono text-slate-300 mt-0.5 block">
                          {aggregateStats.avgFouls}
                        </span>
                      </div>
                      <Flame size={24} className="text-orange-400/50" />
                    </div>

                  </div>

                  {/* SPECIFIC TRAINING PLAN GENERATOR CARD BASED ON PLAYED MATCH STATS */}
                  {teamMatches.length > 0 && (() => {
                    const latestMatch = teamMatches[0];
                    const ts = latestMatch.teamStats || {};
                    const turnovers = (ts.lostPasses || 0) + (ts.otherTurnovers || 0);
                    const ftTot = (ts.ftMade || 0) + (ts.ftMissed || 0);
                    const ftPct = ftTot > 0 ? Math.round(((ts.ftMade || 0) / ftTot) * 100) : 0;
                    return (
                      <div className="bg-gradient-to-br from-amber-950/40 via-slate-900 to-slate-950 border-2 border-amber-500/50 p-4 sm:p-5 rounded-2xl space-y-3 shadow-xl">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/40 shrink-0">
                              <Zap size={22} className="fill-amber-400" />
                            </div>
                            <div>
                              <h4 className="text-sm font-black text-white flex items-center gap-2">
                                <span>Pla d'Entrenament Específic Suggerit</span>
                                <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full font-mono font-bold">
                                  vs {latestMatch.opponent || 'CB Manresa Júnior A'}
                                </span>
                              </h4>
                              <p className="text-xs text-slate-300 mt-0.5">
                                Genera automàticament una sessió de 75 min adaptada a les debilitats detectades al partit.
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleGenerateSpecificPlan(latestMatch)}
                            className="px-4 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 active:scale-95 text-white font-black text-xs rounded-xl shadow-lg transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0 border border-amber-400/40"
                          >
                            <Zap size={15} className="fill-white" />
                            <span>⚡ Generar Pla d'Entrenament Específic</span>
                          </button>
                        </div>

                        {/* Deficit Highlights */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-xs font-medium">
                          <div className="bg-slate-950/70 p-2.5 rounded-xl border border-rose-500/30 flex items-center gap-2">
                            <span className="text-rose-400 font-black text-sm">🚨 {turnovers} Pèrdues</span>
                            <span className="text-slate-400 text-[11px]">→ Sortida Pressió 1-2-1-1 (18 min)</span>
                          </div>
                          <div className="bg-slate-950/70 p-2.5 rounded-xl border border-amber-500/30 flex items-center gap-2">
                            <span className="text-amber-400 font-black text-sm">🚨 {ftPct}% TL ({ts.ftMade || 0}/{ftTot})</span>
                            <span className="text-slate-400 text-[11px]">→ Tirs Lliures Fatiga (8 min)</span>
                          </div>
                          <div className="bg-slate-950/70 p-2.5 rounded-xl border border-blue-500/30 flex items-center gap-2">
                            <span className="text-blue-400 font-black text-sm">🚨 Dèficit Rebot</span>
                            <span className="text-slate-400 text-[11px]">→ Defensa Shell Box-out (17 min)</span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* AI TACTICAL ADVICE BOX */}
                  <div className="bg-slate-950 border border-slate-800 p-4 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Bot size={18} className="text-orange-400" />
                        <h4 className="text-xs font-black uppercase tracking-wider text-white">
                          Assistent Tàctic de l'Entrenador (IA)
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={handleGenerateAiAdvice}
                        disabled={loadingAi}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-750 text-orange-400 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer border border-slate-700 disabled:opacity-50"
                      >
                        {loadingAi ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                        <span>Analitzar Equip</span>
                      </button>
                    </div>

                    {aiAdvice ? (
                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 whitespace-pre-line leading-relaxed font-sans relative">
                        {aiAdvice}
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(aiAdvice);
                            setCopiedAi(true);
                            setTimeout(() => setCopiedAi(false), 2000);
                          }}
                          className="absolute top-2.5 right-2.5 p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition"
                          title="Copiar anàlisi"
                        >
                          {copiedAi ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">
                        Fes clic a "Analitzar Equip" per rebre conclusions automàtiques i aspectes a treballar als propers entrenaments a partir dels partits d'aquest equip.
                      </p>
                    )}
                  </div>
                </>
              )}

            </div>
          )}

          {/* TAB 2: LLISTA DE PARTITS JUGATS */}
          {activeTab === 'matches' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Partits de: <strong className="text-white">{currentTeam === 'senior' ? 'Sènior' : 'Júnior A'}</strong> ({teamMatches.length})
                </span>
                <button
                  type="button"
                  onClick={handleOpenNewMatch}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow transition flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Afegir Partit</span>
                </button>
              </div>

              {teamMatches.length === 0 ? (
                <div className="p-8 text-center bg-slate-950/40 border border-slate-800 rounded-2xl">
                  <p className="text-xs text-slate-400">No hi ha partits registrats per a {currentTeam === 'senior' ? 'Sènior' : 'Júnior A'}.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {teamMatches.map(match => {
                    const our = typeof match.ourScore === 'number' ? match.ourScore : parseInt(match.ourScore || '0', 10) || 0;
                    const opp = typeof match.opponentScore === 'number' ? match.opponentScore : parseInt(match.opponentScore || '0', 10) || 0;
                    const isWin = our > opp;
                    const isLoss = our < opp;
                    const ts = match.teamStats || {};

                    return (
                      <div 
                        key={`${match.team}-${match.dateIndex}`}
                        className="bg-slate-950 border border-slate-800 hover:border-slate-700 p-4 rounded-2xl transition space-y-3"
                      >
                        {/* Match Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-base font-black text-white">
                                {match.opponent || 'Rival sense especificar'}
                              </span>
                              <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                match.isHome !== false 
                                  ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30' 
                                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                              }`}>
                                {match.isHome !== false ? <Home size={10} /> : <Plane size={10} />}
                                <span>{match.isHome !== false ? 'Local' : 'Visitant'}</span>
                              </span>
                            </div>
                            <span className="text-xs text-slate-400 font-medium block mt-0.5">
                              {match.matchDate || 'Data no especificada'}
                            </span>
                          </div>

                          {/* Score and Result badge */}
                          <div className="flex items-center gap-2">
                            <div className="text-right">
                              <span className="text-xl font-black font-mono text-white block">
                                {our} - {opp}
                              </span>
                              {isWin && (
                                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-950/80 border border-emerald-500/40 px-2 py-0.5 rounded-md">
                                  Victòria (+{our - opp})
                                </span>
                              )}
                              {isLoss && (
                                <span className="text-[10px] font-black uppercase tracking-wider text-rose-400 bg-rose-950/80 border border-rose-500/40 px-2 py-0.5 rounded-md">
                                  Derrota ({our - opp})
                                </span>
                              )}
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-1 ml-2">
                              <button
                                type="button"
                                onClick={() => handleEditMatch(match)}
                                className="p-2 bg-slate-850 hover:bg-slate-800 text-slate-300 hover:text-white rounded-xl transition cursor-pointer"
                                title="Editar partit"
                              >
                                <Edit3 size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(match.dateIndex)}
                                className="p-2 bg-slate-850 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 rounded-xl transition cursor-pointer"
                                title="Eliminar partit"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Quick Stats Pill Row */}
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-300 pt-2 border-t border-slate-900">
                          {((ts.fg2Made || 0) + (ts.fg2Missed || 0)) > 0 && (
                            <span className="bg-slate-900 px-2 py-1 rounded-lg border border-slate-800">
                              2P: <strong className="text-emerald-400">{ts.fg2Made}/{((ts.fg2Made || 0) + (ts.fg2Missed || 0))}</strong> ({Math.round(((ts.fg2Made || 0) / ((ts.fg2Made || 0) + (ts.fg2Missed || 0))) * 100)}%)
                            </span>
                          )}

                          {((ts.fg3Made || 0) + (ts.fg3Missed || 0)) > 0 && (
                            <span className="bg-slate-900 px-2 py-1 rounded-lg border border-slate-800">
                              3P: <strong className="text-blue-400">{ts.fg3Made}/{((ts.fg3Made || 0) + (ts.fg3Missed || 0))}</strong> ({Math.round(((ts.fg3Made || 0) / ((ts.fg3Made || 0) + (ts.fg3Missed || 0))) * 100)}%)
                            </span>
                          )}

                          {((ts.ftMade || 0) + (ts.ftMissed || 0)) > 0 && (
                            <span className="bg-slate-900 px-2 py-1 rounded-lg border border-slate-800">
                              TL: <strong className="text-amber-400">{ts.ftMade}/{((ts.ftMade || 0) + (ts.ftMissed || 0))}</strong> ({Math.round(((ts.ftMade || 0) / ((ts.ftMade || 0) + (ts.ftMissed || 0))) * 100)}%)
                            </span>
                          )}

                          {((ts.offRebounds || 0) + (ts.defRebounds || 0)) > 0 && (
                            <span className="bg-slate-900 px-2 py-1 rounded-lg border border-slate-800">
                              Reb: <strong>{(ts.offRebounds || 0) + (ts.defRebounds || 0)}</strong> ({ts.offRebounds || 0} Of)
                            </span>
                          )}

                          {(ts.lostPasses || ts.otherTurnovers || 0) > 0 && (
                            <span className="bg-slate-900 px-2 py-1 rounded-lg border border-slate-800 text-rose-300">
                              Pèrdues: <strong>{(ts.lostPasses || 0) + (ts.otherTurnovers || 0)}</strong>
                            </span>
                          )}

                          {(ts.steals || 0) > 0 && (
                            <span className="bg-slate-900 px-2 py-1 rounded-lg border border-slate-800 text-emerald-300">
                              Recup: <strong>{ts.steals}</strong>
                            </span>
                          )}
                        </div>

                        {/* Tactical Key Points */}
                        {match.tacticalKeyPoints && match.tacticalKeyPoints.length > 0 && (
                          <div className="bg-slate-900/60 p-3 rounded-xl border border-slate-800 space-y-1.5">
                            <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">
                              🎯 Claus Tàctiques i Debilitats del Partit
                            </span>
                            <ul className="space-y-1 text-xs text-slate-300">
                              {match.tacticalKeyPoints.map((pt, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <span className="text-amber-400 mt-0.5 font-bold">•</span>
                                  <span>{pt}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Notes if any */}
                        {match.generalNotes && (
                          <p className="text-xs text-slate-400 bg-slate-900/50 p-2.5 rounded-xl italic">
                            "{match.generalNotes}"
                          </p>
                        )}

                        {/* Actions: Generate specific training plan & view player stats */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-900">
                          <button
                            type="button"
                            onClick={() => handleGenerateSpecificPlan(match)}
                            className="px-3.5 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 active:scale-95 text-white font-black text-xs rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <Zap size={14} className="fill-white" />
                            <span>⚡ Generar Pla d'Entrenament Específic</span>
                          </button>

                          {match.playerStats && match.playerStats.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setExpandedMatchId(expandedMatchId === match.id ? null : match.id)}
                              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 hover:text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                            >
                              <Users size={13} className="text-blue-400" />
                              <span>Box-Score Jugadors ({match.playerStats.length})</span>
                              {expandedMatchId === match.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </button>
                          )}
                        </div>

                        {/* Expandable Player Box-Score Table */}
                        {expandedMatchId === match.id && match.playerStats && match.playerStats.length > 0 && (
                          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/90 p-3 space-y-2 mt-2 animate-in fade-in duration-200">
                            <div className="flex items-center justify-between px-1 pt-0.5 pb-1 border-b border-slate-800">
                              <span className="text-[11px] font-black uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                                <Users size={14} className="text-blue-400" />
                                <span>Estadístiques Individuals dels Jugadors Locals</span>
                              </span>
                              <span className="text-[10px] text-amber-400 font-mono font-bold">
                                {match.opponent} ({our} - {opp})
                              </span>
                            </div>

                            <table className="w-full text-left text-xs font-mono">
                              <thead>
                                <tr className="border-b border-slate-800 text-[10px] text-slate-400 uppercase tracking-wider">
                                  <th className="py-2 px-2">#</th>
                                  <th className="py-2 px-2">Jugador</th>
                                  <th className="py-2 px-1.5 text-center">MIN</th>
                                  <th className="py-2 px-1.5 text-center font-bold text-white">PTS</th>
                                  <th className="py-2 px-1.5 text-center">REB</th>
                                  <th className="py-2 px-1.5 text-center">AST</th>
                                  <th className="py-2 px-1.5 text-center text-rose-400 font-bold">PÈRD</th>
                                  <th className="py-2 px-1.5 text-center text-emerald-400">REC</th>
                                  <th className="py-2 px-1.5 text-center">FAL</th>
                                  <th className="py-2 px-1.5 text-center">2P</th>
                                  <th className="py-2 px-1.5 text-center">3P</th>
                                  <th className="py-2 px-1.5 text-center text-amber-400">TL</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                                {match.playerStats.map((p, idx) => (
                                  <tr key={p.playerId || idx} className="hover:bg-slate-800/40 transition">
                                    <td className="py-1.5 px-2 font-black text-amber-400">#{p.number}</td>
                                    <td className="py-1.5 px-2 font-sans font-bold text-white whitespace-nowrap">{p.name}</td>
                                    <td className="py-1.5 px-1.5 text-center text-slate-400">{p.minutes || 0}'</td>
                                    <td className="py-1.5 px-1.5 text-center font-black text-white">{p.points || 0}</td>
                                    <td className="py-1.5 px-1.5 text-center">
                                      {p.rebounds !== undefined ? p.rebounds : ((p.offRebounds || 0) + (p.defRebounds || 0))}
                                    </td>
                                    <td className="py-1.5 px-1.5 text-center text-blue-300">{p.assists || 0}</td>
                                    <td className="py-1.5 px-1.5 text-center">
                                      {(p.turnovers || 0) >= 3 ? (
                                        <span className="bg-rose-950/80 text-rose-300 border border-rose-500/40 px-1 py-0.5 rounded-sm font-black">
                                          {p.turnovers}
                                        </span>
                                      ) : (
                                        <span className="text-slate-400">{p.turnovers || 0}</span>
                                      )}
                                    </td>
                                    <td className="py-1.5 px-1.5 text-center text-emerald-400">{p.steals || 0}</td>
                                    <td className="py-1.5 px-1.5 text-center text-slate-400">{p.fouls || 0}</td>
                                    <td className="py-1.5 px-1.5 text-center text-slate-300">
                                      {p.fg2Made || 0}/{p.fg2Attempted || 0}
                                    </td>
                                    <td className="py-1.5 px-1.5 text-center text-slate-300">
                                      {p.fg3Made || 0}/{p.fg3Attempted || 0}
                                    </td>
                                    <td className="py-1.5 px-1.5 text-center text-amber-300 font-bold">
                                      {p.ftMade || 0}/{p.ftAttempted || 0}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                              <tfoot>
                                <tr className="border-t-2 border-slate-700 bg-slate-950/90 font-black text-white">
                                  <td colSpan={2} className="py-2 px-2 uppercase font-sans text-[11px]">Totals Equip</td>
                                  <td className="py-2 px-1.5 text-center text-slate-400">200'</td>
                                  <td className="py-2 px-1.5 text-center text-emerald-400 text-sm">{our}</td>
                                  <td className="py-2 px-1.5 text-center text-amber-400">{(ts.offRebounds || 0) + (ts.defRebounds || 0)}</td>
                                  <td className="py-2 px-1.5 text-center text-blue-400">
                                    {match.playerStats.reduce((acc, p) => acc + (p.assists || 0), 0)}
                                  </td>
                                  <td className="py-2 px-1.5 text-center text-rose-400 font-black">
                                    {(ts.lostPasses || 0) + (ts.otherTurnovers || 0)}
                                  </td>
                                  <td className="py-2 px-1.5 text-center text-emerald-400">{ts.steals || 0}</td>
                                  <td className="py-2 px-1.5 text-center">{ts.fouls || 0}</td>
                                  <td className="py-2 px-1.5 text-center">{ts.fg2Made || 0}/{((ts.fg2Made || 0) + (ts.fg2Missed || 0))}</td>
                                  <td className="py-2 px-1.5 text-center">{ts.fg3Made || 0}/{((ts.fg3Made || 0) + (ts.fg3Missed || 0))}</td>
                                  <td className="py-2 px-1.5 text-center text-amber-400">{ts.ftMade || 0}/{((ts.ftMade || 0) + (ts.ftMissed || 0))}</td>
                                </tr>
                              </tfoot>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

            </div>
          )}

          {/* TAB 3: FORMULARI RÀPID PER AFEGIR / EDITAR PARTIT */}
          {activeTab === 'form' && (
            <div className="space-y-6 animate-in fade-in duration-150">
              
              {/* Form Title & Team Badge */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div>
                  <h3 className="text-base font-bold text-white">
                    {editingDateIndex !== null ? 'Editar Partit' : 'Afegir Nou Partit'}
                  </h3>
                  <span className="text-xs text-slate-400">
                    Aquest partit s'assignarà exclusivament a l'equip: <strong className="text-white">{currentTeam === 'senior' ? 'Sènior' : 'Júnior A'}</strong>
                  </span>
                </div>
                <span className={`px-2.5 py-1 rounded-xl text-xs font-black uppercase tracking-wider ${
                  currentTeam === 'senior' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                }`}>
                  {currentTeam === 'senior' ? 'Sènior' : 'Júnior A'}
                </span>
              </div>

              {/* Basic Match Information */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                
                {/* Opponent */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Equip Rival *
                  </label>
                  <input
                    type="text"
                    value={formOpponent}
                    onChange={e => setFormOpponent(e.target.value)}
                    placeholder="Ex: CB Manresa, CB Granollers..."
                    className="w-full bg-slate-950 border border-slate-850 focus:border-emerald-500 rounded-xl px-3 py-2 text-sm text-white focus:outline-hidden"
                  />
                </div>

                {/* Match Date */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Data del Partit
                  </label>
                  <input
                    type="text"
                    value={formDate}
                    onChange={e => setFormDate(e.target.value)}
                    placeholder="DD/MM/AAAA"
                    className="w-full bg-slate-950 border border-slate-850 focus:border-emerald-500 rounded-xl px-3 py-2 text-sm text-white focus:outline-hidden"
                  />
                </div>

                {/* Home / Away */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Condició
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormIsHome(true)}
                      className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                        formIsHome 
                          ? 'bg-blue-600 text-white font-black' 
                          : 'bg-slate-950 text-slate-400 border border-slate-800'
                      }`}
                    >
                      <Home size={12} />
                      <span>Local</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormIsHome(false)}
                      className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                        !formIsHome 
                          ? 'bg-amber-600 text-white font-black' 
                          : 'bg-slate-950 text-slate-400 border border-slate-800'
                      }`}
                    >
                      <Plane size={12} />
                      <span>Visitant</span>
                    </button>
                  </div>
                </div>

              </div>

              {/* Match Score */}
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-850 space-y-3">
                <span className="text-xs font-black uppercase tracking-wider text-slate-400 block">
                  Marcador Final
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-2 gap-4 max-w-md">
                  <div>
                    <label className="block text-[11px] text-emerald-400 font-bold mb-1">
                      Els nostres punts
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formOurScore}
                      onChange={e => setFormOurScore(e.target.value)}
                      placeholder="0"
                      className="w-full bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-xl px-3 py-2 text-xl font-mono font-black text-white text-center focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-rose-400 font-bold mb-1">
                      Punts Rival
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formOpponentScore}
                      onChange={e => setFormOpponentScore(e.target.value)}
                      placeholder="0"
                      className="w-full bg-slate-900 border border-slate-800 focus:border-rose-500 rounded-xl px-3 py-2 text-xl font-mono font-black text-white text-center focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* TACTILE STATS COUNTERS */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-400">
                    Estadístiques Bàsiques de l'Equip (Fàcil d'apuntar)
                  </span>
                  <span className="text-[11px] text-slate-500">Usa els botons + i -</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  
                  {/* 2 POINTS COUNTER */}
                  <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-850 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">🏀 2 Punts (2P)</span>
                      <span className="text-xs font-mono font-black text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-500/30">
                        {formFg2Pct}% ({fg2Made}/{formFg2Tot})
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">Anotats</span>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => step(setFg2Made, -1)} className="w-8 h-8 rounded-lg bg-slate-850 hover:bg-slate-800 active:scale-95 text-slate-300 flex items-center justify-center font-bold text-sm">
                            <Minus size={13} />
                          </button>
                          <span className="w-8 text-center font-mono font-black text-sm text-emerald-400">{fg2Made}</span>
                          <button type="button" onClick={() => step(setFg2Made, 1)} className="w-8 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white flex items-center justify-center font-bold text-sm">
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Fallats</span>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => step(setFg2Missed, -1)} className="w-8 h-8 rounded-lg bg-slate-850 hover:bg-slate-800 active:scale-95 text-slate-300 flex items-center justify-center font-bold text-sm">
                            <Minus size={13} />
                          </button>
                          <span className="w-8 text-center font-mono font-black text-sm text-slate-400">{fg2Missed}</span>
                          <button type="button" onClick={() => step(setFg2Missed, 1)} className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-750 active:scale-95 text-slate-200 flex items-center justify-center font-bold text-sm">
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3 POINTS COUNTER */}
                  <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-850 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">🎯 3 Punts (3P)</span>
                      <span className="text-xs font-mono font-black text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded-md border border-blue-500/30">
                        {formFg3Pct}% ({fg3Made}/{formFg3Tot})
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">Anotats</span>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => step(setFg3Made, -1)} className="w-8 h-8 rounded-lg bg-slate-850 hover:bg-slate-800 active:scale-95 text-slate-300 flex items-center justify-center font-bold text-sm">
                            <Minus size={13} />
                          </button>
                          <span className="w-8 text-center font-mono font-black text-sm text-blue-400">{fg3Made}</span>
                          <button type="button" onClick={() => step(setFg3Made, 1)} className="w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-500 active:scale-95 text-white flex items-center justify-center font-bold text-sm">
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Fallats</span>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => step(setFg3Missed, -1)} className="w-8 h-8 rounded-lg bg-slate-850 hover:bg-slate-800 active:scale-95 text-slate-300 flex items-center justify-center font-bold text-sm">
                            <Minus size={13} />
                          </button>
                          <span className="w-8 text-center font-mono font-black text-sm text-slate-400">{fg3Missed}</span>
                          <button type="button" onClick={() => step(setFg3Missed, 1)} className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-750 active:scale-95 text-slate-200 flex items-center justify-center font-bold text-sm">
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* FREE THROWS COUNTER */}
                  <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-850 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">⚡ Tirs Lliures (TL)</span>
                      <span className="text-xs font-mono font-black text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-500/30">
                        {formFtPct}% ({ftMade}/{formFtTot})
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">Anotats</span>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => step(setFtMade, -1)} className="w-8 h-8 rounded-lg bg-slate-850 hover:bg-slate-800 active:scale-95 text-slate-300 flex items-center justify-center font-bold text-sm">
                            <Minus size={13} />
                          </button>
                          <span className="w-8 text-center font-mono font-black text-sm text-amber-400">{ftMade}</span>
                          <button type="button" onClick={() => step(setFtMade, 1)} className="w-8 h-8 rounded-lg bg-amber-600 hover:bg-amber-500 active:scale-95 text-white flex items-center justify-center font-bold text-sm">
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Fallats</span>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => step(setFtMissed, -1)} className="w-8 h-8 rounded-lg bg-slate-850 hover:bg-slate-800 active:scale-95 text-slate-300 flex items-center justify-center font-bold text-sm">
                            <Minus size={13} />
                          </button>
                          <span className="w-8 text-center font-mono font-black text-sm text-slate-400">{ftMissed}</span>
                          <button type="button" onClick={() => step(setFtMissed, 1)} className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-750 active:scale-95 text-slate-200 flex items-center justify-center font-bold text-sm">
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                </div>

                {/* REBOUNDS, TURNOVERS, STEALS, FOULS */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  
                  {/* Off Rebounds */}
                  <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Rebot Ofensiu</span>
                      <span className="text-lg font-mono font-black text-white">{offRebounds}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => step(setOffRebounds, -1)} className="w-7 h-7 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-300 flex items-center justify-center font-bold">
                        <Minus size={12} />
                      </button>
                      <button type="button" onClick={() => step(setOffRebounds, 1)} className="w-7 h-7 bg-slate-800 hover:bg-slate-750 rounded-lg text-white flex items-center justify-center font-bold">
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>

                  {/* Def Rebounds */}
                  <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Rebot Defensiu</span>
                      <span className="text-lg font-mono font-black text-white">{defRebounds}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => step(setDefRebounds, -1)} className="w-7 h-7 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-300 flex items-center justify-center font-bold">
                        <Minus size={12} />
                      </button>
                      <button type="button" onClick={() => step(setDefRebounds, 1)} className="w-7 h-7 bg-slate-800 hover:bg-slate-750 rounded-lg text-white flex items-center justify-center font-bold">
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>

                  {/* Turnovers */}
                  <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-rose-400 uppercase font-bold block">Pèrdues</span>
                      <span className="text-lg font-mono font-black text-rose-400">{lostPasses}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => step(setLostPasses, -1)} className="w-7 h-7 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-300 flex items-center justify-center font-bold">
                        <Minus size={12} />
                      </button>
                      <button type="button" onClick={() => step(setLostPasses, 1)} className="w-7 h-7 bg-rose-900/60 hover:bg-rose-800 rounded-lg text-rose-200 flex items-center justify-center font-bold">
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>

                  {/* Steals */}
                  <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-emerald-400 uppercase font-bold block">Recuperacions</span>
                      <span className="text-lg font-mono font-black text-emerald-400">{steals}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => step(setSteals, -1)} className="w-7 h-7 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-300 flex items-center justify-center font-bold">
                        <Minus size={12} />
                      </button>
                      <button type="button" onClick={() => step(setSteals, 1)} className="w-7 h-7 bg-emerald-900/60 hover:bg-emerald-800 rounded-lg text-emerald-200 flex items-center justify-center font-bold">
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>

                </div>
              </div>

              {/* INDIVIDUAL PLAYER STATS TABLE (OPTIONAL / EXPANDABLE) */}
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-850 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users size={16} className="text-blue-400" />
                    <div>
                      <span className="text-xs font-black uppercase tracking-wider text-white block">
                        Estadístiques Individuals dels Jugadors Locals ({formPlayerStats.length})
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Pots omplir les estadístiques de cada jugador o calcular automàticament els totals
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAutoCalculateFromPlayerStats}
                      className="px-3 py-1.5 bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/40 font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                      title="Suma els punts, pèrdues, rebots i tirs dels jugadors als totals de l'equip"
                    >
                      <Zap size={13} className="text-blue-300" />
                      <span>Calcular Totals d'Equip</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPlayerStatsInForm(!showPlayerStatsInForm)}
                      className="p-1.5 bg-slate-850 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition"
                    >
                      {showPlayerStatsInForm ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                  </div>
                </div>

                {showPlayerStatsInForm && (
                  <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/60 p-2">
                    <table className="w-full text-left text-xs font-mono">
                      <thead>
                        <tr className="border-b border-slate-800 text-[10px] text-slate-400 uppercase tracking-wider">
                          <th className="py-2 px-2">#</th>
                          <th className="py-2 px-2">Jugador</th>
                          <th className="py-2 px-1 text-center w-14">MIN</th>
                          <th className="py-2 px-1 text-center w-14 font-bold text-white">PTS</th>
                          <th className="py-2 px-1 text-center w-14">REB</th>
                          <th className="py-2 px-1 text-center w-14">AST</th>
                          <th className="py-2 px-1 text-center w-14 text-rose-400 font-bold">PÈRD</th>
                          <th className="py-2 px-1 text-center w-14 text-emerald-400">REC</th>
                          <th className="py-2 px-1 text-center w-14">FAL</th>
                          <th className="py-2 px-1 text-center w-16">TL (M/I)</th>
                          <th className="py-2 px-1 text-center w-16">2P (M/I)</th>
                          <th className="py-2 px-1 text-center w-16">3P (M/I)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 text-slate-300">
                        {formPlayerStats.map((p, idx) => (
                          <tr key={p.playerId || idx} className="hover:bg-slate-800/30">
                            <td className="py-1 px-2 font-black text-amber-400">#{p.number}</td>
                            <td className="py-1 px-2 font-sans font-bold text-white whitespace-nowrap">{p.name}</td>
                            <td className="py-1 px-1 text-center">
                              <input
                                type="number"
                                min="0"
                                max="45"
                                value={p.minutes ?? 0}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10) || 0;
                                  setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, minutes: val } : pl));
                                }}
                                className="w-12 bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-center text-xs text-white"
                              />
                            </td>
                            <td className="py-1 px-1 text-center">
                              <input
                                type="number"
                                min="0"
                                value={p.points ?? 0}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10) || 0;
                                  setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, points: val } : pl));
                                }}
                                className="w-12 bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-center text-xs font-black text-emerald-400"
                              />
                            </td>
                            <td className="py-1 px-1 text-center">
                              <input
                                type="number"
                                min="0"
                                value={p.rebounds ?? 0}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10) || 0;
                                  setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, rebounds: val, defRebounds: val } : pl));
                                }}
                                className="w-12 bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-center text-xs text-amber-300"
                              />
                            </td>
                            <td className="py-1 px-1 text-center">
                              <input
                                type="number"
                                min="0"
                                value={p.assists ?? 0}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10) || 0;
                                  setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, assists: val } : pl));
                                }}
                                className="w-12 bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-center text-xs text-blue-300"
                              />
                            </td>
                            <td className="py-1 px-1 text-center">
                              <input
                                type="number"
                                min="0"
                                value={p.turnovers ?? 0}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10) || 0;
                                  setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, turnovers: val } : pl));
                                }}
                                className={`w-12 bg-slate-950 border rounded px-1 py-0.5 text-center text-xs font-bold ${
                                  (p.turnovers || 0) >= 3 ? 'border-rose-500/60 text-rose-400 font-black' : 'border-slate-800 text-slate-300'
                                }`}
                              />
                            </td>
                            <td className="py-1 px-1 text-center">
                              <input
                                type="number"
                                min="0"
                                value={p.steals ?? 0}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10) || 0;
                                  setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, steals: val } : pl));
                                }}
                                className="w-12 bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-center text-xs text-emerald-300"
                              />
                            </td>
                            <td className="py-1 px-1 text-center">
                              <input
                                type="number"
                                min="0"
                                max="5"
                                value={p.fouls ?? 0}
                                onChange={e => {
                                  const val = parseInt(e.target.value, 10) || 0;
                                  setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, fouls: val } : pl));
                                }}
                                className="w-12 bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-center text-xs text-slate-400"
                              />
                            </td>
                            <td className="py-1 px-1 text-center">
                              <div className="flex items-center justify-center gap-0.5">
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="M"
                                  value={p.ftMade ?? 0}
                                  onChange={e => {
                                    const val = parseInt(e.target.value, 10) || 0;
                                    setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, ftMade: val } : pl));
                                  }}
                                  className="w-7 bg-slate-950 border border-slate-800 rounded px-0.5 py-0.5 text-center text-xs text-amber-300 font-bold"
                                />
                                <span>/</span>
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="I"
                                  value={p.ftAttempted ?? 0}
                                  onChange={e => {
                                    const val = parseInt(e.target.value, 10) || 0;
                                    setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, ftAttempted: val } : pl));
                                  }}
                                  className="w-7 bg-slate-950 border border-slate-800 rounded px-0.5 py-0.5 text-center text-xs text-slate-400"
                                />
                              </div>
                            </td>
                            <td className="py-1 px-1 text-center">
                              <div className="flex items-center justify-center gap-0.5">
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="M"
                                  value={p.fg2Made ?? 0}
                                  onChange={e => {
                                    const val = parseInt(e.target.value, 10) || 0;
                                    setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, fg2Made: val } : pl));
                                  }}
                                  className="w-7 bg-slate-950 border border-slate-800 rounded px-0.5 py-0.5 text-center text-xs text-emerald-400 font-bold"
                                />
                                <span>/</span>
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="I"
                                  value={p.fg2Attempted ?? 0}
                                  onChange={e => {
                                    const val = parseInt(e.target.value, 10) || 0;
                                    setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, fg2Attempted: val } : pl));
                                  }}
                                  className="w-7 bg-slate-950 border border-slate-800 rounded px-0.5 py-0.5 text-center text-xs text-slate-400"
                                />
                              </div>
                            </td>
                            <td className="py-1 px-1 text-center">
                              <div className="flex items-center justify-center gap-0.5">
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="M"
                                  value={p.fg3Made ?? 0}
                                  onChange={e => {
                                    const val = parseInt(e.target.value, 10) || 0;
                                    setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, fg3Made: val } : pl));
                                  }}
                                  className="w-7 bg-slate-950 border border-slate-800 rounded px-0.5 py-0.5 text-center text-xs text-blue-400 font-bold"
                                />
                                <span>/</span>
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="I"
                                  value={p.fg3Attempted ?? 0}
                                  onChange={e => {
                                    const val = parseInt(e.target.value, 10) || 0;
                                    setFormPlayerStats(prev => prev.map((pl, i) => i === idx ? { ...pl, fg3Attempted: val } : pl));
                                  }}
                                  className="w-7 bg-slate-950 border border-slate-800 rounded px-0.5 py-0.5 text-center text-xs text-slate-400"
                                />
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* General Coach Notes */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Observacions i Claus de l'Entrenador
                </label>
                <textarea
                  rows={3}
                  value={generalNotes}
                  onChange={e => setGeneralNotes(e.target.value)}
                  placeholder="Aspectes clau del partit, comportament defensiu, actitud, rotacions..."
                  className="w-full bg-slate-950 border border-slate-850 focus:border-emerald-500 rounded-xl p-3 text-xs text-white focus:outline-hidden"
                />
              </div>

              {/* SAVE / CANCEL BUTTONS */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveTab('matches')}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Cancel·lar
                </button>
                <button
                  type="button"
                  id="btn-save-match-record"
                  onClick={handleSaveMatch}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-black text-sm rounded-xl shadow-lg transition flex items-center gap-2 cursor-pointer"
                >
                  <Save size={16} />
                  <span>Desar Partit</span>
                </button>
              </div>

            </div>
          )}

        </div>

        {/* MODAL FOOTER */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span>Equip actiu: <strong className="text-white">{currentTeam === 'senior' ? 'Sènior Masculí' : 'Júnior A Masculí'}</strong></span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-850 hover:bg-slate-800 text-slate-300 rounded-xl transition cursor-pointer"
          >
            Tancar
          </button>
        </div>

      </div>

      {/* CONFIRM DELETE MATCH DIALOG */}
      {confirmDeleteDateIndex !== null && (
        <div className="fixed inset-0 z-60 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl max-w-sm w-full p-5 space-y-4 text-slate-100">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="w-10 h-10 rounded-full bg-rose-500/20 border border-rose-500/30 flex items-center justify-center shrink-0">
                <Trash2 size={18} />
              </div>
              <div>
                <h3 className="font-black text-sm uppercase tracking-tight text-white">Eliminar partit?</h3>
                <p className="text-[11px] text-slate-400">S'esborrarà el registre estadístic d'aquest partit</p>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Estàs segur que vols eliminar aquest partit de l'historial de {currentTeam === 'senior' ? 'Sènior' : 'Júnior A'}?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setConfirmDeleteDateIndex(null)}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Cancel·lar
              </button>
              <button
                type="button"
                onClick={confirmExecuteDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition cursor-pointer"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
