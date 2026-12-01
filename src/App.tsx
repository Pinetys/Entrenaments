/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Calendar, 
  BookOpen, 
  Smartphone, 
  Share2, 
  Sparkles, 
  Dribbble, 
  Clock, 
  Info, 
  X, 
  QrCode,
  Download,
  Upload,
  Check,
  RefreshCw,
  Cloud,
  Database,
  Camera,
  User,
  NotebookPen,
  Users,
  Save,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Plus,
  Trash2,
  Copy,
  BarChart3
} from 'lucide-react';
import coachPinetyLogo from './assets/images/coach_pinety_logo_1785329115241.jpg';
import defaultCoachAvatar from './assets/images/coach_avatar_profile_1782414908020.jpg';
import { Drill, TrainingSession, AppState, WeeklyPlan, SessionCompletion, SessionTemplate, MatchAnnotation, Player, TeamType } from './types';
import { DEFAULT_SESSION_TEMPLATES } from './data/defaultTemplates';
import { DEFAULT_JUNIOR_PLAYERS } from './data/defaultPlayers';
import SessionPlanner from './components/SessionPlanner';
import DrillDatabase, { PRE_POPULATED_DRILLS } from './components/DrillDatabase';
import { USER_CUSTOM_DRILLS } from './data/userCustomDrills';
import DrillCreator from './components/DrillCreator';
import MobileCourtView from './components/MobileCourtView';
import DrillManualBooklet from './components/DrillManualBooklet';
import CoachProfileModal from './components/CoachProfileModal';
import MatchAnnotationsModal from './components/MatchAnnotationsModal';
import JuniorStatsModal from './components/JuniorStatsModal';
import { DayPlanningModal } from './components/DayPlanningModal';
import PlayerRosterModal, { DEFAULT_BAREMOS, BaremoItem } from './components/PlayerRosterModal';
import { 
  generateSyncCode, 
  saveToCloud, 
  loadFromCloud, 
  subscribeToCloud, 
  CoachProfile, 
  DEFAULT_SYNC_CODE,
  DEFAULT_STATS_SYNC_CODE,
  subscribeToMatchStats,
  loadMatchStatsFromCloud
} from './lib/firebase';
import { 
  RECOVERED_SESSIONS, 
  RECOVERED_SENIOR_SESSIONS, 
  RECOVERED_WEEKLY_PLAN, 
  RECOVERED_SENIOR_WEEKLY_PLAN, 
  RECOVERED_WEEKLY_PLANS, 
  RECOVERED_JUNIOR_WEDNESDAY_SESSIONS,
  DEFAULT_MANRESA_MATCH_ANNOTATION,
  countTotalDrillsInWeeklyPlans 
} from './data/defaultWeeklyPlans';

const LOCAL_STORAGE_KEY = 'basket_planner_junior_a_state';
const DELETED_DRILLS_STORAGE_KEY = 'basket_planner_deleted_drill_ids';
const LEGACY_DEFAULT_AVATAR_PATH = '/src/assets/images/coach_avatar_profile_1782414908020.jpg';

const formatSessionShortBadge = (id: string): string => {
  const match = id.match(/^dia(\d+)$/i);
  if (match) return `S${match[1]}`;
  if (id.startsWith('sess-post-match')) return 'POST';
  return 'EXT';
};

const getNextWednesdayIsoDate = (): string => {
  const now = new Date();
  const day = now.getDay();
  const diff = (3 - day + 7) % 7 || 7;
  const nextWed = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
  return `${nextWed.getFullYear()}-${String(nextWed.getMonth() + 1).padStart(2, '0')}-${String(nextWed.getDate()).padStart(2, '0')}T20:00`;
};

const DEFAULT_COACH_PROFILE: CoachProfile = {
  name: "David Pino",
  email: "dpinogay@gmail.com",
  team: "Junior Masculí • Nivell A (FCBQ)",
  level: "Júnior A • FCBQ",
  avatar: defaultCoachAvatar
};

const normalizeCoachProfile = (profile?: Partial<CoachProfile> | null): CoachProfile => {
  if (!profile) return DEFAULT_COACH_PROFILE;
  const avatar = (!profile.avatar || profile.avatar === LEGACY_DEFAULT_AVATAR_PATH)
    ? defaultCoachAvatar
    : profile.avatar;
  return {
    ...DEFAULT_COACH_PROFILE,
    ...profile,
    avatar
  };
};

export const CALENDAR_SESSION_METADATA: Record<string, { label: string; dateStr: string; dayOfWeek: string; defaultTitle: string }> = {
  dia1: { label: 'S1', dateStr: 'Dilluns 31 d’Agost', dayOfWeek: 'Dilluns', defaultTitle: 'Pretemporada & Ritme' },
  dia2: { label: 'S2', dateStr: 'Dimecres 2 de Setembre', dayOfWeek: 'Dimecres', defaultTitle: 'Fonaments i Intensitat Defensiva' },
  dia3: { label: 'S3', dateStr: 'Dijous 3 de Setembre', dayOfWeek: 'Dijous', defaultTitle: 'Ritme de Transició i Tir' },
  dia4: { label: 'S4', dateStr: 'Dimarts 8 de Setembre', dayOfWeek: 'Dimarts', defaultTitle: 'Defensa de l’1v1 i Ajudes' },
  dia5: { label: 'S5', dateStr: 'Dijous 10 de Setembre', dayOfWeek: 'Dijous', defaultTitle: 'Transició i Joc Continu' },
  dia6: { label: 'S6', dateStr: 'Dimarts 15 de Setembre', dayOfWeek: 'Dimarts', defaultTitle: 'Pick & Roll Situacions' },
  dia7: { label: 'S7', dateStr: 'Dijous 17 de Setembre', dayOfWeek: 'Dijous', defaultTitle: 'Construcció del Contraatac' },
  dia8: { label: 'S8', dateStr: 'Dimarts 22 de Setembre', dayOfWeek: 'Dimarts', defaultTitle: 'Defensa d’Ajudes Col·lectives' },
  dia9: { label: 'S9', dateStr: 'Dijous 24 de Setembre', dayOfWeek: 'Dijous', defaultTitle: 'Presió a Tot Camp' },
  dia10: { label: 'S10', dateStr: 'Dimarts 29 de Setembre', dayOfWeek: 'Dimarts', defaultTitle: 'Roda de Tir Prepartit i Ajustos' },
  dia11: { label: 'S11', dateStr: 'Dimecres 2 de Setembre', dayOfWeek: 'Dimecres', defaultTitle: 'Fonaments i Espaiat (20:00 - 21:00)' },
  dia12: { label: 'S12', dateStr: 'Dimecres 9 de Setembre', dayOfWeek: 'Dimecres', defaultTitle: 'Transició Dinàmica & Sortida de Pressió (20:00 - 21:00)' },
  dia13: { label: 'S13', dateStr: 'Dimecres 16 de Setembre', dayOfWeek: 'Dimecres', defaultTitle: 'Defensa Shell i Moviment de Pilota (20:00 - 21:00)' },
  dia14: { label: 'S14', dateStr: 'Dimecres 23 de Setembre', dayOfWeek: 'Dimecres', defaultTitle: 'Ritme de Contraatac i 5v5 (20:00 - 21:00)' },
  dia15: { label: 'S15', dateStr: 'Dimecres 30 de Setembre', dayOfWeek: 'Dimecres', defaultTitle: 'Ajustos Tàctics & Roda de Tir (20:00 - 21:00)' },
};

export interface SeasonMonthDef {
  key: string; // e.g. "2026-09"
  name: string; // "Setembre 2026"
  shortName: string; // "Set '26"
  monthName: string; // "Setembre"
  year: number;
  monthIndex: number; // 0..11
  term: string; // e.g. "Pretemporada & 1r Trimestre"
}

export const SEASON_MONTHS: SeasonMonthDef[] = [
  { key: '2026-09', name: 'Setembre 2026', shortName: "Set '26", monthName: 'Setembre', year: 2026, monthIndex: 8, term: 'Pretemporada & 1r Trimestre' },
  { key: '2026-10', name: 'Octubre 2026', shortName: "Oct '26", monthName: 'Octubre', year: 2026, monthIndex: 9, term: 'Lliga Regular · 1r Trimestre' },
  { key: '2026-11', name: 'Novembre 2026', shortName: "Nov '26", monthName: 'Novembre', year: 2026, monthIndex: 10, term: 'Lliga Regular · 1r Trimestre' },
  { key: '2026-12', name: 'Desembre 2026', shortName: "Des '26", monthName: 'Desembre', year: 2026, monthIndex: 11, term: 'Aturada Nadal · 1r Trimestre' },
  { key: '2027-01', name: 'Gener 2027', shortName: "Gen '27", monthName: 'Gener', year: 2027, monthIndex: 0, term: 'Retorn Lliga · 2n Trimestre' },
  { key: '2027-02', name: 'Febrer 2027', shortName: "Feb '27", monthName: 'Febrer', year: 2027, monthIndex: 1, term: 'Lliga Regular · 2n Trimestre' },
  { key: '2027-03', name: 'Març 2027', shortName: "Mar '27", monthName: 'Març', year: 2027, monthIndex: 2, term: 'Lliga Regular · 2n Trimestre' },
  { key: '2027-04', name: 'Abril 2027', shortName: "Abr '27", monthName: 'Abril', year: 2027, monthIndex: 3, term: 'Recta Final · 3r Trimestre' },
  { key: '2027-05', name: 'Maig 2027', shortName: "Mai '27", monthName: 'Maig', year: 2027, monthIndex: 4, term: 'Fases Finals & Play-offs' },
  { key: '2027-06', name: 'Juny 2027', shortName: "Jun '27", monthName: 'Juny', year: 2027, monthIndex: 5, term: 'Cloenda Temporada' },
];

export const DEFAULT_SESSION_DATES: Record<string, string> = {
  dia1: '2026-09-01',
  dia2: '2026-09-03',
  dia3: '2026-09-08',
  dia4: '2026-09-10',
  dia5: '2026-09-15',
  dia6: '2026-09-17',
  dia7: '2026-09-22',
  dia8: '2026-09-24',
  dia9: '2026-09-29',
  dia10: '2026-10-01',
  dia11: '2026-09-02',
  dia12: '2026-09-09',
  dia13: '2026-09-16',
  dia14: '2026-09-23',
  dia15: '2026-09-30',
};

export const LEGACY_MATCH_INDEX_DATES: Record<string, string> = {
  '0': '2026-08-31',
  '1': '2026-09-01',
  '2': '2026-09-02',
  '3': '2026-09-03',
  '4': '2026-09-04',
  '5': '2026-09-05',
  '6': '2026-09-06',
  '7': '2026-09-07',
  '8': '2026-09-08',
  '9': '2026-09-09',
  '10': '2026-09-10',
  '11': '2026-09-11',
  '12': '2026-09-12',
  '13': '2026-09-13',
  '14': '2026-09-14',
  '15': '2026-09-15',
  '16': '2026-09-16',
  '17': '2026-09-17',
  '18': '2026-09-18',
  '19': '2026-09-19',
  '20': '2026-09-20',
  '21': '2026-09-21',
  '22': '2026-09-22',
  '23': '2026-09-23',
  '24': '2026-09-24',
  '25': '2026-09-25',
  '26': '2026-09-26',
  '27': '2026-09-27',
  '28': '2026-09-28',
  '29': '2026-09-29',
  '30': '2026-09-30',
  '31': '2026-10-01',
  '32': '2026-10-02',
  '33': '2026-10-03',
  '34': '2026-10-04',
};

export interface MonthDayItem {
  dayNumber: number;
  dateStr: string;
  isCurrentMonth: boolean;
  year: number;
  monthIndex: number;
  dayOfWeekIndex: number;
  displayLabel: string;
}

export function getMonthCalendarDays(year: number, monthIndex: number): MonthDayItem[] {
  const firstDayOfMonth = new Date(year, monthIndex, 1);
  const jsDay = firstDayOfMonth.getDay();
  const firstDayOfWeek = jsDay === 0 ? 6 : jsDay - 1; // 0=Mon .. 6=Sun
  
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, monthIndex, 0).getDate();
  
  const days: MonthDayItem[] = [];
  const monthShorts = ['Gen', 'Feb', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Des'];

  // Leading days from previous month
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const d = daysInPrevMonth - i;
    const prevMonthIndex = monthIndex === 0 ? 11 : monthIndex - 1;
    const prevYear = monthIndex === 0 ? year - 1 : year;
    const dateStr = `${prevYear}-${String(prevMonthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dow = (firstDayOfWeek - 1 - i);
    days.push({
      dayNumber: d,
      dateStr,
      isCurrentMonth: false,
      year: prevYear,
      monthIndex: prevMonthIndex,
      dayOfWeekIndex: dow,
      displayLabel: `${d} ${monthShorts[prevMonthIndex]}`
    });
  }
  
  // Current month days
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const currentDow = (firstDayOfWeek + (d - 1)) % 7;
    days.push({
      dayNumber: d,
      dateStr,
      isCurrentMonth: true,
      year,
      monthIndex,
      dayOfWeekIndex: currentDow,
      displayLabel: d === 1 ? `1 ${monthShorts[monthIndex]}` : `${d}`
    });
  }
  
  // Trailing days to finish the last week (multiple of 7)
  const remaining = (7 - (days.length % 7)) % 7;
  for (let d = 1; d <= remaining; d++) {
    const nextMonthIndex = monthIndex === 11 ? 0 : monthIndex + 1;
    const nextYear = monthIndex === 11 ? year + 1 : year;
    const dateStr = `${nextYear}-${String(nextMonthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dow = days.length % 7;
    days.push({
      dayNumber: d,
      dateStr,
      isCurrentMonth: false,
      year: nextYear,
      monthIndex: nextMonthIndex,
      dayOfWeekIndex: dow,
      displayLabel: d === 1 ? `1 ${monthShorts[nextMonthIndex]}` : `${d}`
    });
  }
  
  return days;
}

export function formatDateToCa(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const d = new Date(year, month, day);
    const dayNames = ['Diumenge', 'Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte'];
    const monthNames = ['de Gener', 'de Febrer', 'de Març', 'd’Abril', 'de Maig', 'de Juny', 'de Juliol', 'd’Agost', 'de Setembre', 'd’Octubre', 'de Novembre', 'de Desembre'];
    return `${dayNames[d.getDay()]} ${day} ${monthNames[month]}`;
  }
  return dateStr;
}

export function formatDateCaInput(dateStr: string): string {
  if (!dateStr) return new Date().toLocaleDateString('ca-ES');
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function findSessionForTodayOrClosest(sessionsMap: Record<string, TrainingSession>): string {
  const todayStr = getTodayDateStr();
  const sessionList = Object.values(sessionsMap).filter(s => s && s.id);
  if (sessionList.length === 0) return 'dia1';

  // 1. Direct match for today's scheduled training
  const exactToday = sessionList.find(s => s.scheduledTime && s.scheduledTime.startsWith(todayStr));
  if (exactToday) return exactToday.id;

  // 2. Map all sessions to valid date
  const datedSessions = sessionList
    .map(s => {
      let date = '';
      if (s.scheduledTime) {
        date = s.scheduledTime.split('T')[0];
      } else if (DEFAULT_SESSION_DATES[s.id]) {
        date = DEFAULT_SESSION_DATES[s.id];
      }
      return { id: s.id, date };
    })
    .filter(item => Boolean(item.date))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (datedSessions.length === 0) return 'dia1';

  // Find the first upcoming session on or after today
  const upcoming = datedSessions.find(s => s.date >= todayStr);
  if (upcoming) return upcoming.id;

  // Otherwise, return the latest past session
  return datedSessions[datedSessions.length - 1].id;
}

export const DEFAULT_SESSIONS: Record<string, TrainingSession> = RECOVERED_SESSIONS;

export function sanitizePlanSession(sessId: string, sess?: Partial<TrainingSession>, team: TeamType = 'junior_a'): TrainingSession {
  const fallbackDict = team === 'senior' ? RECOVERED_SENIOR_SESSIONS : RECOVERED_SESSIONS;
  const fallback = fallbackDict[sessId] || {
    id: sessId,
    name: `Sessió ${sessId.replace('dia', '')}`,
    dayOfWeek: 'Dimarts',
    totalDuration: 0,
    drills: [],
    team
  };

  const meta = CALENDAR_SESSION_METADATA[sessId];
  let rawName = (sess && sess.name) ? sess.name : fallback.name;
  let dayOfWeek = meta ? meta.dayOfWeek : (sess?.dayOfWeek || fallback.dayOfWeek);

  // Preserve user drills: If the session has a drills array (even empty or custom), do NOT overwrite with fallback!
  const drills = Array.isArray(sess?.drills) ? sess.drills : fallback.drills;

  const hasExplicitScheduledProp = Boolean(sess && Object.prototype.hasOwnProperty.call(sess, 'scheduledTime'));

  return {
    id: sessId,
    name: rawName,
    dayOfWeek: dayOfWeek,
    team: team,
    totalDuration: (drills && drills.length > 0) 
      ? drills.reduce((acc, d) => acc + (d.duration || 10), 0)
      : (sess?.totalDuration ?? fallback.totalDuration ?? 0),
    drills: drills,
    scheduledTime: hasExplicitScheduledProp ? sess?.scheduledTime : fallback.scheduledTime
  };
}

export function sanitizeWeeklyPlan(plan: any): WeeklyPlan {
  if (!plan) return plan;
  const team: TeamType = plan.team || (plan.id?.includes('senior') || plan.name?.toLowerCase().includes('senior') || plan.name?.toLowerCase().includes('sènior') ? 'senior' : 'junior_a');

  // Accumulate all sessions: from plan.sessions dictionary and from top-level keys
  const sessionsDict: Record<string, TrainingSession> = {};

  // 1. Gather all existing sessions from plan.sessions
  if (plan.sessions && typeof plan.sessions === 'object') {
    Object.entries(plan.sessions).forEach(([id, s]) => {
      if (s && typeof s === 'object') {
        sessionsDict[id] = sanitizePlanSession(id, s as any, team);
      }
    });
  }

  // 2. Gather any top-level sessions like dia1..dia15, dia16, sess-..., etc.
  Object.entries(plan).forEach(([k, v]) => {
    if ((k.startsWith('dia') || k.startsWith('sess-')) && v && typeof v === 'object' && ('drills' in (v as any) || 'name' in (v as any))) {
      sessionsDict[k] = sanitizePlanSession(k, v as any, team);
    }
  });

  // 3. Ensure base sessions dia1..dia15 exist in sessionsDict
  for (let i = 1; i <= 15; i++) {
    const id = `dia${i}`;
    if (!sessionsDict[id]) {
      sessionsDict[id] = sanitizePlanSession(id, plan[id] || plan.sessions?.[id], team);
    }
  }

  const updatedPlan: any = {
    ...plan,
    team,
    startDate: plan.startDate === '2026-09-03' ? '2026-08-31' : (plan.startDate || '2026-08-31'),
    sessions: sessionsDict
  };

  // Keep top-level keys synchronized as well for backwards compatibility
  Object.entries(sessionsDict).forEach(([k, v]) => {
    updatedPlan[k] = v;
  });

  return updatedPlan;
}

export function ensureJuniorWednesdayTrainings(plans: WeeklyPlan[]): WeeklyPlan[] {
  return plans.map(plan => {
    const isJunior = plan.team === 'junior_a' || (!plan.team && !plan.id?.includes('senior'));
    if (!isJunior) return plan;

    const wednesdaySessionsList = [
      { id: 'dia11', date: '2026-09-02', session: RECOVERED_SESSIONS.dia11 },
      { id: 'dia12', date: '2026-09-09', session: RECOVERED_SESSIONS.dia12 },
      { id: 'dia13', date: '2026-09-16', session: RECOVERED_SESSIONS.dia13 },
      { id: 'dia14', date: '2026-09-23', session: RECOVERED_SESSIONS.dia14 },
      { id: 'dia15', date: '2026-09-30', session: RECOVERED_SESSIONS.dia15 },
    ];

    const updatedPlan: any = { ...plan };
    const sessionsObj: Record<string, TrainingSession> = { ...(updatedPlan.sessions || {}) };

    wednesdaySessionsList.forEach(({ id, date, session }) => {
      // Check if session for this date exists anywhere in plan
      const existingInTop = Object.values(updatedPlan).some((val: any) => 
        val && typeof val === 'object' && val.scheduledTime && typeof val.scheduledTime === 'string' && val.scheduledTime.startsWith(date)
      );
      const existingInSessions = Object.values(sessionsObj).some((val: any) =>
        val && typeof val === 'object' && val.scheduledTime && typeof val.scheduledTime === 'string' && val.scheduledTime.startsWith(date)
      );

      if (!updatedPlan[id] && !sessionsObj[id] && !existingInTop && !existingInSessions && session) {
        updatedPlan[id] = session;
        sessionsObj[id] = session;
      }
    });

    updatedPlan.sessions = sessionsObj;

    // Ensure played match vs CB Manresa is registered
    const existingMatches = { ...(updatedPlan.matchAnnotations || {}) };
    if (!existingMatches['2026-10-24'] && !Object.values(existingMatches).some((m: any) => m?.opponent?.toLowerCase().includes('manresa'))) {
      existingMatches['2026-10-24'] = DEFAULT_MANRESA_MATCH_ANNOTATION;
    }
    updatedPlan.matchAnnotations = existingMatches;

    return updatedPlan;
  });
}

export function ensureAllTeamsPresent(plans: WeeklyPlan[]): WeeklyPlan[] {
  let result = [...plans];
  const hasJunior = result.some(p => p.team === 'junior_a' || (!p.team && !p.id?.includes('senior')));
  const hasSenior = result.some(p => p.team === 'senior' || p.id?.includes('senior'));

  if (!hasJunior) {
    result.push(sanitizeWeeklyPlan(RECOVERED_WEEKLY_PLAN));
  }
  if (!hasSenior) {
    result.push(sanitizeWeeklyPlan(RECOVERED_SENIOR_WEEKLY_PLAN));
  }
  return ensureJuniorWednesdayTrainings(result);
}

const isMobileDevice = () => {
  if (typeof window === 'undefined') return false;
  // Standard user-agent detection for phones and tablets. No false positives on touchscreen laptops/desktops.
  const ua = navigator.userAgent || '';
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(ua);
};

// Federation and author drills excluded from user's custom drills database
export const EXCLUDED_DRILL_IDS = new Set([
  'drill-rueda-11',
  'drill-pnr-def',
  'drill-press-break',
  'drill-rueda-tiro-competitiva',
  'drill-junior-transicion-3x2',
  'drill-spacing-junior-spacing',
  'drill-defensa-shell',
  'drill-dejan-cikic-decisions',
  'drill-dejan-cikic-spacing',
  'drill-bojan-cikic-motion',
  'drill-bojan-cikic-trap',
  'drill-5v5-real'
]);

const getDeletedDrillIds = (): Set<string> => {
  try {
    const raw = localStorage.getItem(DELETED_DRILLS_STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr.filter((x): x is string => typeof x === 'string'));
    }
  } catch (e) {}
  return new Set();
};

const saveDeletedDrillIds = (ids: Set<string>) => {
  try {
    localStorage.setItem(DELETED_DRILLS_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch (e) {}
};

export function filterUserOnlyDrills(drillsList: Drill[]): Drill[] {
  const map = new Map<string, Drill>();
  const deletedDrillIds = getDeletedDrillIds();

  // 1. Permanent user custom drills (unless deleted by user)
  USER_CUSTOM_DRILLS.forEach(d => {
    if (!EXCLUDED_DRILL_IDS.has(d.id) && !deletedDrillIds.has(d.id)) {
      map.set(d.id, d);
    }
  });

  // 2. Incoming drills (custom drills created or imported)
  (drillsList || []).forEach(d => {
    if (d && d.id && !EXCLUDED_DRILL_IDS.has(d.id) && !deletedDrillIds.has(d.id)) {
      const existing = map.get(d.id);
      if (!existing) {
        map.set(d.id, d);
      } else {
        map.set(d.id, { ...existing, ...d });
      }
    }
  });

  return Array.from(map.values());
}

export default function App() {
  const [drills, setDrills] = useState<Drill[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.drills && Array.isArray(parsed.drills) && parsed.drills.length > 0) {
          return filterUserOnlyDrills(parsed.drills);
        }
      }
    } catch (e) {
      console.error('Error loading drills from localstorage', e);
    }
    return PRE_POPULATED_DRILLS;
  });

  const [syncCode, setSyncCode] = useState<string>(() => {
    try {
      const savedCode = localStorage.getItem('basket_planner_sync_code');
      if (savedCode) return savedCode;
      
      // Auto-use DEFAULT_SYNC_CODE ('PINETY-JUNIORA') so computer and mobile share the exact same database by default
      localStorage.setItem('basket_planner_sync_code', DEFAULT_SYNC_CODE);
      return DEFAULT_SYNC_CODE;
    } catch (e) {}
    return DEFAULT_SYNC_CODE;
  });

  const [isLinked, setIsLinked] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem('basket_planner_sync_code_manually_entered');
      if (stored !== null) return stored === 'true';
      return true; // Auto-linked by default to PINETY-JUNIORA
    } catch (e) {}
    return true;
  });

  const [hasLoadedFromCloud, setHasLoadedFromCloud] = useState<boolean>(false);

  const [coachProfile, setCoachProfile] = useState<CoachProfile>(() => {
    try {
      const stored = localStorage.getItem('basket_planner_coach_profile');
      if (stored) return normalizeCoachProfile(JSON.parse(stored));
    } catch (e) {}
    return DEFAULT_COACH_PROFILE;
  });
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const lastSavedTimeStrRef = useRef<string | null>(null);
  const lastSavedDataJsonRef = useRef<string | null>(null);
  const lastLocalModificationTimestamp = useRef<number>(Date.now());
  const lastLocalModifiedIsoRef = useRef<string | null>(null);
  const lastCloudRefreshAtRef = useRef<number>(0);
  const userSelectedSessionRef = useRef<boolean>(false);
  const isInitialMountRef = useRef<boolean>(true);

  useEffect(() => {
    localStorage.setItem('basket_planner_coach_profile', JSON.stringify(coachProfile));
  }, [coachProfile]);

  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const [showSyncModal, setShowSyncModal] = useState<boolean>(false);
  const [inputSyncCode, setInputSyncCode] = useState<string>('');
  const [syncError, setSyncError] = useState<string | null>(null);

  const [selectedTeam, setSelectedTeam] = useState<TeamType>(() => {
    try {
      const savedTeam = localStorage.getItem('basket_planner_selected_team');
      if (savedTeam === 'senior' || savedTeam === 'junior_a') return savedTeam;
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.selectedTeam === 'senior' || parsed.selectedTeam === 'junior_a') return parsed.selectedTeam;
      }
    } catch (e) {}
    return 'junior_a';
  });

  const [weeklyPlans, setWeeklyPlans] = useState<WeeklyPlan[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.weeklyPlans && Array.isArray(parsed.weeklyPlans)) {
          const plans = ensureAllTeamsPresent(parsed.weeklyPlans.map(sanitizeWeeklyPlan));
          if (countTotalDrillsInWeeklyPlans(plans) > 0) {
            return plans;
          }
        }
      }

      // Check permanent local backup
      const backup = localStorage.getItem('basket_planner_permanent_backup');
      if (backup) {
        const parsedBackup = JSON.parse(backup);
        if (parsedBackup.weeklyPlans && Array.isArray(parsedBackup.weeklyPlans)) {
          const plans = ensureAllTeamsPresent(parsedBackup.weeklyPlans.map(sanitizeWeeklyPlan));
          if (countTotalDrillsInWeeklyPlans(plans) > 0) {
            return plans;
          }
        }
      }
    } catch (e) {
      console.error('Error loading weeklyPlans from localstorage', e);
    }
    return ensureAllTeamsPresent(RECOVERED_WEEKLY_PLANS.map(sanitizeWeeklyPlan));
  });

  const [selectedWeeklyPlanId, setSelectedWeeklyPlanId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.selectedWeeklyPlanId) return parsed.selectedWeeklyPlanId;
      }
    } catch (e) {}
    return 'plan-default';
  });

  // Filter plans available for current team
  const teamPlans = React.useMemo(() => {
    const filtered = weeklyPlans.filter(p => selectedTeam === 'senior' ? p.team === 'senior' : p.team !== 'senior');
    if (filtered.length > 0) return filtered;
    return [selectedTeam === 'senior' ? sanitizeWeeklyPlan(RECOVERED_SENIOR_WEEKLY_PLAN) : sanitizeWeeklyPlan(RECOVERED_WEEKLY_PLAN)];
  }, [weeklyPlans, selectedTeam]);

  // Calculate active weekly plan
  const activePlan = React.useMemo(() => {
    const match = teamPlans.find(p => p.id === selectedWeeklyPlanId);
    return match || teamPlans[0] || (selectedTeam === 'senior' ? sanitizeWeeklyPlan(RECOVERED_SENIOR_WEEKLY_PLAN) : sanitizeWeeklyPlan(RECOVERED_WEEKLY_PLAN));
  }, [teamPlans, selectedWeeklyPlanId, selectedTeam]);

  // Switch team cleanly
  const handleSelectTeam = (newTeam: TeamType) => {
    setSelectedTeam(newTeam);
    try {
      localStorage.setItem('basket_planner_selected_team', newTeam);
    } catch (e) {}

    setCoachProfile(prev => ({
      ...prev,
      team: newTeam === 'senior' ? 'Sènior Masculí • FCBQ' : 'Junior Masculí • Nivell A (FCBQ)',
      level: newTeam === 'senior' ? 'Sènior • FCBQ' : 'Júnior A • FCBQ'
    }));

    const plansForTeam = weeklyPlans.filter(p => newTeam === 'senior' ? p.team === 'senior' : p.team !== 'senior');
    let effectiveTargetPlan = plansForTeam[0];
    if (plansForTeam.length > 0) {
      setSelectedWeeklyPlanId(plansForTeam[0].id);
    } else {
      const fallbackNewPlan = newTeam === 'senior' ? sanitizeWeeklyPlan(RECOVERED_SENIOR_WEEKLY_PLAN) : sanitizeWeeklyPlan(RECOVERED_WEEKLY_PLAN);
      effectiveTargetPlan = fallbackNewPlan;
      setWeeklyPlans(prev => [...prev, fallbackNewPlan]);
      setSelectedWeeklyPlanId(fallbackNewPlan.id);
    }

    // Automatically synchronize to current date for the selected team
    userSelectedSessionRef.current = true;
    if (effectiveTargetPlan) {
      const allSess = { ...(effectiveTargetPlan.sessions || {}), ...effectiveTargetPlan };
      const sessMap: Record<string, TrainingSession> = {};
      Object.entries(allSess).forEach(([k, v]) => {
        if (v && typeof v === 'object' && ('drills' in (v as any) || 'name' in (v as any))) {
          sessMap[k] = v as TrainingSession;
        }
      });
      setSelectedSessionId(findSessionForTodayOrClosest(sessMap));
    } else {
      setSelectedSessionId('dia1');
    }
    triggerToast(newTeam === 'senior' ? '🏀 Equip canviat a SÈNIOR' : '🏀 Equip canviat a JÚNIOR A');
  };

  // Wrap sessions derivation in React.useMemo to stabilize its reference completely.
  const sessions = React.useMemo<Record<string, TrainingSession>>(() => {
    const fallbackDict = selectedTeam === 'senior' ? RECOVERED_SENIOR_SESSIONS : DEFAULT_SESSIONS;
    const fallbackPlan = activePlan || teamPlans[0] || {};
    
    const result: Record<string, TrainingSession> = {};

    // 1. Base dia1..dia15
    for (let i = 1; i <= 15; i++) {
      const id = `dia${i}`;
      result[id] = fallbackPlan[id] || fallbackPlan.sessions?.[id] || fallbackDict[id];
    }

    // 2. Any sessions in fallbackPlan.sessions dictionary (takes full priority for custom plans/imports)
    if (fallbackPlan.sessions && typeof fallbackPlan.sessions === 'object') {
      Object.entries(fallbackPlan.sessions).forEach(([id, s]) => {
        if (s && typeof s === 'object' && ('drills' in (s as any) || 'name' in (s as any))) {
          result[id] = s as TrainingSession;
        }
      });
    }

    // 3. Any top-level keys like dia16, sess-..., etc.
    Object.entries(fallbackPlan).forEach(([k, v]) => {
      if ((k.startsWith('dia') || k.startsWith('sess-')) && v && typeof v === 'object' && ('drills' in (v as any) || 'name' in (v as any))) {
        result[k] = v as TrainingSession;
      }
    });

    return result;
  }, [activePlan, teamPlans, selectedTeam]);

  // Custom setSessions wrapper that writes modifications directly into the active slice of weeklyPlans
  const setSessions = (newSessionsValOrFn: any) => {
    setWeeklyPlans(prevPlans => {
      let targetPlanId = selectedWeeklyPlanId;
      const hasDirectMatch = prevPlans.some(p => p.id === targetPlanId || p.id === activePlan.id);
      if (!hasDirectMatch) {
        const teamPlan = prevPlans.find(p => selectedTeam === 'senior' ? p.team === 'senior' : p.team !== 'senior');
        if (teamPlan) {
          targetPlanId = teamPlan.id;
        } else if (prevPlans.length > 0) {
          targetPlanId = prevPlans[0].id;
        }
      }

      const updated = prevPlans.map(plan => {
        if (plan.id === targetPlanId || plan.id === activePlan.id || (!hasDirectMatch && plan.id === targetPlanId)) {
          // Construct current sessions authoritatively from the latest plan state to prevent stale closure data loss
          const planSessions: Record<string, TrainingSession> = {};
          const fallbackDict = (plan.team === 'senior' || selectedTeam === 'senior') ? RECOVERED_SENIOR_SESSIONS : DEFAULT_SESSIONS;
          
          for (let i = 1; i <= 15; i++) {
            const id = `dia${i}`;
            const s = (plan as any)[id] || plan.sessions?.[id] || fallbackDict[id];
            if (s) planSessions[id] = s;
          }

          if (plan.sessions && typeof plan.sessions === 'object') {
            Object.entries(plan.sessions).forEach(([id, s]) => {
              if (s && typeof s === 'object' && ('drills' in (s as any) || 'name' in (s as any))) {
                planSessions[id] = s as TrainingSession;
              }
            });
          }

          Object.entries(plan).forEach(([k, v]) => {
            if ((k.startsWith('dia') || k.startsWith('sess-')) && v && typeof v === 'object' && ('drills' in (v as any) || 'name' in (v as any))) {
              planSessions[k] = v as TrainingSession;
            }
          });

          const currentFullSessions = { ...planSessions };
          const resolved = typeof newSessionsValOrFn === 'function' 
            ? newSessionsValOrFn(currentFullSessions) 
            : newSessionsValOrFn;
          
          const nextPlan: any = {
            ...plan,
            sessions: {
              ...(plan.sessions || {}),
              ...resolved
            }
          };

          // Also set top-level keys for backwards compatibility
          Object.entries(resolved).forEach(([k, v]) => {
            nextPlan[k] = v;
          });

          return nextPlan;
        }
        return plan;
      });

      lastLocalModificationTimestamp.current = Date.now();

      // Synchronously write to localStorage immediately to avoid data loss on fast reloads
      try {
        const nowIso = new Date().toISOString();
        lastLocalModifiedIsoRef.current = nowIso;
        const normalized = buildNormalizedState({
          weeklyPlans: updated,
          selectedWeeklyPlanId: targetPlanId
        });
        latestStateRef.current = normalized;
        const normalizedJson = JSON.stringify(normalized);
        // Set signature synchronously BEFORE saveToCloud so the auto-save useEffect skips a duplicate write
        lastSavedDataJsonRef.current = normalizedJson;

        const stateWithTimestamp = { ...normalized, updatedAt: nowIso };
        const stateWithTimestampStr = JSON.stringify(stateWithTimestamp);
        localStorage.setItem(LOCAL_STORAGE_KEY, stateWithTimestampStr);
        if (countTotalDrillsInWeeklyPlans(updated) > 0) {
          localStorage.setItem('basket_planner_permanent_backup', stateWithTimestampStr);
        }

        // Immediately push updated weekly plans to cloud (only metadata/plans are sent unless drills changed)
        if (syncCode) {
          saveToCloud(syncCode, normalized).then(savedTime => {
            setLastSynced(new Date(savedTime));
            lastSavedTimeStrRef.current = savedTime;
            setSyncError(null);
          }).catch(err => {
            console.warn('[SessionSync] Cloud push after session update failed:', err);
            lastSavedDataJsonRef.current = null; // Allow auto-save retry
            setSyncError(err?.message || String(err));
          });
        }
      } catch (e) {}

      return updated;
    });
  };

  const [selectedSessionId, setSelectedSessionId] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlSession = params.get('session');
      if (urlSession) return urlSession;
    } catch (e) {}
    return 'dia1';
  });
  const [activeView, setActiveView] = useState<string>(() => {
    try {
      // Direct mobile UA and size-responsive detection so phones load mobile views natively & quickly
      const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      const isSmallScreen = window.innerWidth < 768;
      if (isMobileUA || isSmallScreen) {
        return 'mobile';
      }
    } catch (e) {}
    return 'planner';
  });
  const [isSharedMobile, setIsSharedMobile] = useState<boolean>(false);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [showShareModal, setShowShareModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [previewDrill, setPreviewDrill] = useState<Drill | null>(null);
  const [editingDrill, setEditingDrill] = useState<Drill | null>(null);
  const [planIdToDelete, setPlanIdToDelete] = useState<string | null>(null);
  const [showCreatePlanModal, setShowCreatePlanModal] = useState<boolean>(false);
  const [newPlanNameInput, setNewPlanNameInput] = useState<string>('');

  // Player roster and evaluation state
  const [players, setPlayers] = useState<Player[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.players && Array.isArray(parsed.players) && parsed.players.length > 0) {
          return parsed.players;
        }
      }
    } catch (e) {
      console.error('Error loading players from localStorage', e);
    }
    return DEFAULT_JUNIOR_PLAYERS;
  });

  const [baremosConfig, setBaremosConfig] = useState<BaremoItem[]>(() => {
    try {
      const saved = localStorage.getItem('coachboard_baremos_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return DEFAULT_BAREMOS;
  });

  const [showPlayerRosterModal, setShowPlayerRosterModal] = useState<boolean>(false);

  const syncStateToCloudImmediately = (overrideState?: any) => {
    lastLocalModificationTimestamp.current = Date.now();
    const newState = buildNormalizedState(overrideState);
    const nowIso = new Date().toISOString();
    lastLocalModifiedIsoRef.current = nowIso;
    latestStateRef.current = newState;
    lastSavedTimeStrRef.current = nowIso;
    lastSavedDataJsonRef.current = JSON.stringify(newState);

    const newStateWithTime = { ...newState, updatedAt: nowIso };
    const newStateStr = JSON.stringify(newStateWithTime);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, newStateStr);
      if (countTotalDrillsInWeeklyPlans(newState.weeklyPlans) > 0) {
        localStorage.setItem('basket_planner_permanent_backup', newStateStr);
      }
    } catch (e) {}

    if (!syncCode) return;

    saveToCloud(syncCode, newState).then(savedTime => {
      setLastSynced(new Date(savedTime));
      lastSavedTimeStrRef.current = savedTime;
      setSyncError(null);
    }).catch(err => {
      console.warn('Instant cloud sync failed:', err);
      lastSavedDataJsonRef.current = null;
      setSyncError(err?.message || String(err));
    });
  };

  const handleAddPlayer = (newPlayer: Omit<Player, 'id'>) => {
    const created: Player = {
      ...newPlayer,
      id: `player-${Date.now()}`,
      updatedAt: new Date().toISOString()
    };
    const nextPlayers = [...players, created];
    setPlayers(nextPlayers);
    syncStateToCloudImmediately({ players: nextPlayers });
  };

  const handleUpdatePlayer = (id: string, updated: Partial<Player>) => {
    const nextPlayers = players.map(p => p.id === id ? { ...p, ...updated, updatedAt: new Date().toISOString() } : p);
    setPlayers(nextPlayers);
    syncStateToCloudImmediately({ players: nextPlayers });
  };

  const handleDeletePlayer = (id: string) => {
    const nextPlayers = players.filter(p => p.id !== id);
    setPlayers(nextPlayers);
    syncStateToCloudImmediately({ players: nextPlayers });
  };

  // Match annotations state
  const [showMatchModal, setShowMatchModal] = useState<boolean>(false);
  const [selectedMatchDateIndex, setSelectedMatchDateIndex] = useState<number | string>(5);
  const [selectedMatchDateStr, setSelectedMatchDateStr] = useState<string | undefined>(undefined);
  const [editingMatch, setEditingMatch] = useState<MatchAnnotation | null>(null);
  const [showJuniorStatsModal, setShowJuniorStatsModal] = useState<boolean>(false);
  const [liveStatsLastReceived, setLiveStatsLastReceived] = useState<Date | null>(null);

  const handleManualRefreshStats = async () => {
    try {
      const incomingMatches = await loadMatchStatsFromCloud(DEFAULT_STATS_SYNC_CODE);
      if (incomingMatches && incomingMatches.length > 0) {
        setLiveStatsLastReceived(new Date());
        setWeeklyPlans(prevPlans => {
          let changed = false;
          const updated = prevPlans.map(plan => {
            if (plan.team === 'junior_a' || !plan.team || plan.id === 'plan-default') {
              const annotations = { ...(plan.matchAnnotations || {}) };
              incomingMatches.forEach(match => {
                const key = (match.dateIndex || match.matchDate || match.id).toString();
                annotations[key] = {
                  ...match,
                  team: 'junior_a'
                };
                changed = true;
              });
              if (changed) {
                return { ...plan, matchAnnotations: annotations };
              }
            }
            return plan;
          });
          if (changed) {
            triggerToast(`🔄 S'han actualitzat ${incomingMatches.length} partits des del Núvol (Firestore)!`);
            return updated;
          }
          return prevPlans;
        });
      } else {
        triggerToast("ℹ️ El canal d'estadístiques del Núvol està al dia.");
      }
    } catch (e) {
      console.warn("Manual stats refresh failed:", e);
    }
  };

  // Plan workout modal state for clicking on calendar days
  const [showPlanWorkoutModal, setShowPlanWorkoutModal] = useState<boolean>(false);
  const [planWorkoutDate, setPlanWorkoutDate] = useState<string | null>(null);
  const [planWorkoutTitle, setPlanWorkoutTitle] = useState<string>('');
  const [planWorkoutTime, setPlanWorkoutTime] = useState<string>('19:30');
  const [planWorkoutDuration, setPlanWorkoutDuration] = useState<number>(75);
  const [planWorkoutTemplateId, setPlanWorkoutTemplateId] = useState<string>('');
  const [planWorkoutCopySessionId, setPlanWorkoutCopySessionId] = useState<string>('');

  const handleSaveMatchAnnotation = (dateIndex: number | string, annotation: MatchAnnotation, targetTeam?: TeamType) => {
    const effectiveTeam = targetTeam || annotation.team || selectedTeam;
    setWeeklyPlans(prevPlans => {
      // Find the specific plan belonging to this team
      let targetPlanId = selectedWeeklyPlanId;
      const currentSelectedPlan = prevPlans.find(p => p.id === selectedWeeklyPlanId);
      const isCurrentPlanMatchingTeam = currentSelectedPlan && (effectiveTeam === 'senior' ? currentSelectedPlan.team === 'senior' : currentSelectedPlan.team !== 'senior');

      if (!isCurrentPlanMatchingTeam) {
        const teamPlan = prevPlans.find(p => effectiveTeam === 'senior' ? p.team === 'senior' : p.team !== 'senior');
        if (teamPlan) {
          targetPlanId = teamPlan.id;
        }
      }

      return prevPlans.map(plan => {
        if (plan.id === targetPlanId) {
          const existing = plan.matchAnnotations || {};
          return {
            ...plan,
            matchAnnotations: {
              ...existing,
              [dateIndex.toString()]: {
                ...annotation,
                team: effectiveTeam
              }
            }
          };
        }
        return plan;
      });
    });
  };

  const handleDeleteMatchAnnotation = (dateIndex: number | string, targetTeam?: TeamType) => {
    const effectiveTeam = targetTeam || selectedTeam;
    setWeeklyPlans(prevPlans => {
      let targetPlanId = selectedWeeklyPlanId;
      const currentSelectedPlan = prevPlans.find(p => p.id === selectedWeeklyPlanId);
      const isCurrentPlanMatchingTeam = currentSelectedPlan && (effectiveTeam === 'senior' ? currentSelectedPlan.team === 'senior' : currentSelectedPlan.team !== 'senior');

      if (!isCurrentPlanMatchingTeam) {
        const teamPlan = prevPlans.find(p => effectiveTeam === 'senior' ? p.team === 'senior' : p.team !== 'senior');
        if (teamPlan) {
          targetPlanId = teamPlan.id;
        }
      }

      return prevPlans.map(plan => {
        if (plan.id === targetPlanId) {
          const existing = { ...(plan.matchAnnotations || {}) };
          delete existing[dateIndex.toString()];
          return {
            ...plan,
            matchAnnotations: existing
          };
        }
        return plan;
      });
    });
  };

  const handleCreateSessionFromMatch = (newSession: TrainingSession) => {
    // 1. Update sessions & weeklyPlans in one atomic operation (also writes localStorage + pushes to cloud)
    setSessions((prev: Record<string, TrainingSession>) => ({
      ...prev,
      [newSession.id]: newSession
    }));

    // 2. Select this new session and switch to planner view
    userSelectedSessionRef.current = true;
    setSelectedSessionId(newSession.id);
    setShowMatchModal(false);
    setShowJuniorStatsModal(false);
    setActiveView('planner');
    triggerToast(`⚡ Pla d'entrenament específic generat a partir del partit i llest per a pista!`);
  };

  const handleGeneratePlanFromJuniorStats = (match: MatchAnnotation) => {
    const ts = match.teamStats;
    const ps = match.playerStats || [];
    const hasTeamTurnovers = ts && (ts.lostPasses !== undefined || ts.otherTurnovers !== undefined);
    const turnovers = hasTeamTurnovers
      ? (ts?.lostPasses ?? 0) + (ts?.otherTurnovers ?? 0)
      : ps.reduce((sum, p) => sum + (p.turnovers ?? 0), 0);
    const defReb = ts?.defRebounds !== undefined
      ? ts.defRebounds
      : ps.reduce((sum, p) => sum + (p.defRebounds ?? 0), 0);
    const ftMade = ts?.ftMade !== undefined
      ? ts.ftMade
      : ps.reduce((sum, p) => sum + (p.ftMade ?? 0), 0);
    const ftMissed = ts?.ftMissed ?? 0;
    const ftAtt = (ts?.ftMade !== undefined || ts?.ftMissed !== undefined)
      ? ftMade + ftMissed
      : ps.reduce((sum, p) => sum + (p.ftAttempted ?? 0), 0);
    const ftPct = ftAtt > 0 ? Math.round((ftMade / ftAtt) * 100) : 0;

    // Structured 75-minute session directly resolving the match's real diagnosis
    const sessionDrills: { drillId: string; duration: number; notes: string }[] = [
      {
        drillId: 'drill-rueda-11',
        duration: 10,
        notes: "Escalfament d'alta intensitat: treball de passada en velocitat i concentració per reduir pèrdues no forçades."
      },
      {
        drillId: 'drill-press-break',
        duration: 18,
        notes: `Solució directa a les ${turnovers} pèrdues de pilota: sortida de pressió 1-2-1-1 a tota pista amb 3 línies de passada i desmarcatge en flaix al centre.`
      },
      {
        drillId: 'drill-defensa-shell',
        duration: 17,
        notes: `Correcció del rebot defensiu (${defReb} reb. def.) i ajudes: tancar rebot col·lectiu (box-out) i comunicació defensiva per evitar segones opcions.`
      },
      {
        drillId: 'drill-pnr-def',
        duration: 8,
        notes: `Millora del ${ftPct}% en tirs lliures (${ftMade}/${ftAtt}): sèries de tirs lliures sota situació de pressió i fatiga competitiva.`
      },
      {
        drillId: 'drill-junior-transicion-3x2',
        duration: 15,
        notes: "Balanç defensiu immediat post-tir o pèrdua: comunicació verbal, aturar el contraatac rival i recuperar l'home sol."
      },
      {
        drillId: 'drill-rueda-tiro-competitiva',
        duration: 7,
        notes: "Roda de tir competitiva amb ritme real de partit per consolidar percentatges i confiança anotadora."
      }
    ];

    const totalDur = sessionDrills.reduce((acc, d) => acc + d.duration, 0);
    const newSessionId = `sess-post-match-${Date.now()}`;
    const oppName = match.opponent || 'Rival';

    const newSession: TrainingSession = {
      id: newSessionId,
      name: `⚡ Sessió Específica Post-Partit: ${oppName} (Sortida Pressió, Rebot Defensiu & Tirs Lliures)`,
      dayOfWeek: 'Dimecres',
      scheduledTime: getNextWednesdayIsoDate(),
      totalDuration: totalDur,
      drills: sessionDrills,
      team: 'junior_a'
    };

    handleCreateSessionFromMatch(newSession);
  };

  const findMatchForDate = (dateStr: string): MatchAnnotation | undefined => {
    if (!activePlan?.matchAnnotations) return undefined;
    const annMap = activePlan.matchAnnotations as Record<string, MatchAnnotation | undefined>;
    if (annMap[dateStr]) {
      return annMap[dateStr];
    }
    for (const [key, ann] of Object.entries(annMap)) {
      if (!ann) continue;
      if (ann.matchDate && (ann.matchDate === dateStr || ann.matchDate === formatDateCaInput(dateStr))) {
        return ann;
      }
      if (LEGACY_MATCH_INDEX_DATES[key] === dateStr) {
        return ann;
      }
    }
    return undefined;
  };

  // Completions list with localStorage persistence
  const [completions, setCompletions] = useState<SessionCompletion[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.completions) {
          return parsed.completions;
        }
      }
    } catch (e) {
      console.error('Error loading completions from localstorage', e);
    }
    return [];
  });

  // Favorite drills tracking state
  const [favoriteDrillIds, setFavoriteDrillIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.favoriteDrillIds) {
          return parsed.favoriteDrillIds as string[];
        }
      }
    } catch (e) {
      console.error('Error loading favoriteDrillIds from localstorage', e);
    }
    return [];
  });

  // Session templates library state
  const [sessionTemplates, setSessionTemplates] = useState<SessionTemplate[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.sessionTemplates && parsed.sessionTemplates.length > 0) {
          return parsed.sessionTemplates;
        }
      }
    } catch (e) {
      console.error('Error loading sessionTemplates from localstorage', e);
    }
    return DEFAULT_SESSION_TEMPLATES;
  });

  const handleApplyTemplateToSession = (template: SessionTemplate, targetSessionId: string) => {
    setSessions((prevSessions: Record<string, TrainingSession>) => {
      const currentSess = prevSessions[targetSessionId] || {
        id: targetSessionId,
        name: `Sessió ${targetSessionId}`,
        dayOfWeek: 'Martes',
        totalDuration: 0,
        drills: []
      };

      const newDrills = template.drills.map(d => ({
        drillId: d.drillId,
        duration: d.duration,
        notes: d.notes || ''
      }));

      const totalDuration = newDrills.reduce((acc, curr) => acc + curr.duration, 0);

      return {
        ...prevSessions,
        [targetSessionId]: {
          ...currentSess,
          drills: newDrills,
          totalDuration
        }
      };
    });
  };

  const handleSaveCurrentSessionAsTemplate = (name: string, category: string, description?: string, customSession?: TrainingSession) => {
    const sessionToSave = customSession || sessions[selectedSessionId] || sessions['dia1'];
    if (!sessionToSave || !sessionToSave.drills || sessionToSave.drills.length === 0) return;

    const newTemplate: SessionTemplate = {
      id: `tpl-custom-${Date.now()}`,
      name,
      category,
      description: description || '',
      totalDuration: sessionToSave.drills.reduce((a, b) => a + (b.duration || 10), 0),
      drills: sessionToSave.drills.map(d => ({
        drillId: d.drillId,
        duration: d.duration || 10,
        notes: d.notes || ''
      })),
      isCustom: true,
      createdAt: new Date().toISOString()
    };

    setSessionTemplates(prev => [newTemplate, ...prev]);
  };

  const handleCreateTemplateFromScratch = (newTplData: Omit<SessionTemplate, 'id'>) => {
    const newTemplate: SessionTemplate = {
      ...newTplData,
      id: `tpl-custom-${Date.now()}`,
      createdAt: new Date().toISOString()
    };

    setSessionTemplates(prev => [newTemplate, ...prev]);
  };

  const handleDeleteTemplate = (templateId: string) => {
    setSessionTemplates(prev => prev.filter(t => t.id !== templateId));
  };

  const handleToggleFavoriteDrill = (drillId: string) => {
    setFavoriteDrillIds(prev => {
      const isFav = prev.includes(drillId);
      if (isFav) {
        triggerToast('⭐ S’ha eliminat de preferits');
        return prev.filter(id => id !== drillId);
      } else {
        triggerToast('⭐ Afegit als teus exercicis preferits!');
        return [...prev, drillId];
      }
    });
  };

  const handleAddDrillToSession = (drillId: string, targetSessionId?: string, customNotes?: string) => {
    const targetId = targetSessionId || selectedSessionId || 'dia1';
    const originalDrill = drills.find(d => d.id === drillId);
    if (!originalDrill) return;

    setSessions((prevSessions: Record<string, TrainingSession>) => {
      const currentSess = prevSessions[targetId] || {
        id: targetId,
        name: `Sessió ${targetId}`,
        dayOfWeek: 'Martes',
        totalDuration: 0,
        drills: []
      };

      const newDrillRef = {
        drillId,
        duration: originalDrill.duration || 10,
        notes: customNotes || ''
      };

      const updatedDrills = [...currentSess.drills, newDrillRef];
      const totalDuration = updatedDrills.reduce((acc, curr) => acc + (curr.duration || 10), 0);

      return {
        ...prevSessions,
        [targetId]: {
          ...currentSess,
          drills: updatedDrills,
          totalDuration
        }
      };
    });

    const sessName = sessions[targetId]?.name || `Sessió`;
    triggerToast(`➕ S'ha afegit "${originalDrill.title}" a la ${sessName}`);
  };

  const handleToggleCompleteSession = (planId: string, sessId: string) => {
    const isCompleted = completions.some(c => c.planId === planId && c.sessionId === sessId);
    if (isCompleted) {
      setCompletions(current => current.filter(c => !(c.planId === planId && c.sessionId === sessId)));
      triggerToast('Sessió desmarcada com a completada 🔄');
    } else {
      const newCompletion: SessionCompletion = {
        id: `completion-${Date.now()}`,
        planId,
        sessionId: sessId,
        completedAt: new Date().toISOString()
      };
      setCompletions(current => [...current, newCompletion]);
      triggerToast('Sessió marcada com a completada! Enhorabona! 🎉');
    }
  };

  const handleAddRepetition = (planId: string, sessId: string) => {
    const newCompletion: SessionCompletion = {
      id: `completion-${Date.now()}-${Math.random()}`,
      planId,
      sessionId: sessId,
      completedAt: new Date().toISOString()
    };
    setCompletions(current => [...current, newCompletion]);
    triggerToast('S’ha afegit una nova repetició d’entrenament! 📈');
  };

  const handleRemoveRepetition = (completionId: string) => {
    setCompletions(current => current.filter(c => c.id !== completionId));
    triggerToast('S’ha eliminat la repetició del registre.');
  };

  const handleClearCompletions = (planId: string, sessId: string) => {
    setCompletions(current => current.filter(c => !(c.planId === planId && c.sessionId === sessId)));
    triggerToast('S’ha reiniciat el registre de repeticions d’aquesta sessió.');
  };
  
  // Mobile direct photo pairing code state
  const [mobilePairingCode, setMobilePairingCode] = useState<string | null>(null);
  const [isCalendarExpanded, setIsCalendarExpanded] = useState(true);
  const [selectedSeasonMonthKey, setSelectedSeasonMonthKey] = useState<string>(() => {
    const todayKey = getTodayMonthKey();
    if (SEASON_MONTHS.some(m => m.key === todayKey)) {
      return todayKey;
    }
    const todayStr = getTodayDateStr();
    if (todayStr < '2026-09-01') return '2026-09';
    if (todayStr > '2027-06-30') return '2027-06';
    return '2026-09';
  });
  const [calendarViewMode, setCalendarViewMode] = useState<'month' | 'season'>('month');
  const [planningDateStr, setPlanningDateStr] = useState<string | null>(null);

  const latestStateRef = useRef<{
    drills: Drill[];
    weeklyPlans: WeeklyPlan[];
    selectedTeam: TeamType;
    selectedWeeklyPlanId: string;
    selectedSessionId: string;
    completions: any[];
    favoriteDrillIds: string[];
    coachProfile: CoachProfile;
    players: Player[];
    sessionTemplates: SessionTemplate[];
    baremosConfig: BaremoItem[];
  }>({
    drills: [],
    weeklyPlans: [],
    selectedTeam: 'junior_a',
    selectedWeeklyPlanId: '',
    selectedSessionId: '',
    completions: [],
    favoriteDrillIds: [],
    coachProfile: DEFAULT_COACH_PROFILE,
    players: [],
    sessionTemplates: [],
    baremosConfig: DEFAULT_BAREMOS
  });

  // Keep latestStateRef updated on every render
  latestStateRef.current = {
    drills,
    weeklyPlans,
    selectedTeam,
    selectedWeeklyPlanId,
    selectedSessionId,
    completions,
    favoriteDrillIds,
    coachProfile,
    players,
    sessionTemplates,
    baremosConfig
  };

  // Helper to build normalized state object with all fields strictly typed
  const buildNormalizedState = (customData?: Partial<{
    drills: Drill[];
    weeklyPlans: WeeklyPlan[];
    selectedTeam: TeamType;
    selectedWeeklyPlanId: string;
    selectedSessionId: string;
    completions: any[];
    favoriteDrillIds: string[];
    coachProfile: CoachProfile;
    players: Player[];
    sessionTemplates: SessionTemplate[];
    baremosConfig: BaremoItem[];
  }>) => {
    const cur = latestStateRef.current;
    return {
      drills: customData?.drills || cur.drills || drills,
      weeklyPlans: (customData?.weeklyPlans && customData.weeklyPlans.length > 0) ? customData.weeklyPlans : (cur.weeklyPlans && cur.weeklyPlans.length > 0 ? cur.weeklyPlans : weeklyPlans),
      selectedTeam: customData?.selectedTeam || cur.selectedTeam || selectedTeam || 'junior_a',
      selectedWeeklyPlanId: customData?.selectedWeeklyPlanId || cur.selectedWeeklyPlanId || selectedWeeklyPlanId || 'plan-default',
      selectedSessionId: customData?.selectedSessionId || cur.selectedSessionId || selectedSessionId || 'dia1',
      completions: customData?.completions || cur.completions || completions || [],
      favoriteDrillIds: customData?.favoriteDrillIds || cur.favoriteDrillIds || favoriteDrillIds || [],
      coachProfile: customData?.coachProfile || cur.coachProfile || coachProfile || DEFAULT_COACH_PROFILE,
      players: customData?.players || cur.players || players || [],
      sessionTemplates: customData?.sessionTemplates || cur.sessionTemplates || sessionTemplates || [],
      baremosConfig: customData?.baremosConfig || cur.baremosConfig || baremosConfig || DEFAULT_BAREMOS
    };
  };

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(current => current === msg ? null : current);
    }, 4500);
  };

  // Helper to re-fetch and apply cloud state seamlessly without wiping user work
  const refreshFromCloud = async (forceCode?: string) => {
    const codeToQuery = forceCode || syncCode || DEFAULT_SYNC_CODE;
    if (!codeToQuery) return;
    
    // Guard against race conditions: If user modified state or imported JSON within last 15s, do NOT overwrite with cloud!
    if (Date.now() - lastLocalModificationTimestamp.current < 15000) {
      return;
    }

    lastCloudRefreshAtRef.current = Date.now();

    try {
      const cloudData = await loadFromCloud(codeToQuery);
      if (cloudData) {
        if (cloudData.updatedAt && lastSavedTimeStrRef.current && cloudData.updatedAt === lastSavedTimeStrRef.current) {
          return;
        }

        // Guard against older cloud data overwriting fresh local changes
        const localUpdatedTime = lastLocalModifiedIsoRef.current || (latestStateRef.current as any)?.updatedAt;
        if (localUpdatedTime && cloudData.updatedAt) {
          const cloudTime = new Date(cloudData.updatedAt).getTime();
          const localTime = new Date(localUpdatedTime).getTime();
          if (localTime > cloudTime) {
            // Local is newer! Push local to cloud instead of letting cloud overwrite local work
            saveToCloud(codeToQuery, latestStateRef.current).catch(console.warn);
            return;
          }
        }

        // Safely merge drills without ever dropping locally created drills or restoring deleted ones
        const mergedDrills = filterUserOnlyDrills([
          ...(cloudData.drills || []),
          ...latestStateRef.current.drills
        ]);

        const cloudDrillCount = countTotalDrillsInWeeklyPlans(cloudData.weeklyPlans);
        const localDrillCount = countTotalDrillsInWeeklyPlans(latestStateRef.current.weeklyPlans);

        if (mergedDrills.length > 0) setDrills(mergedDrills);
        
        // Critical sync protection: If cloud has 0 drills but local has drills, push local state to cloud
        if (cloudDrillCount === 0 && localDrillCount > 0) {
          console.log('[Sync] Cloud document had 0 drills while local has drills. Pushing local state to cloud.');
          saveToCloud(codeToQuery, buildNormalizedState({ drills: mergedDrills })).catch(console.warn);
        } else if (cloudData.weeklyPlans && cloudData.weeklyPlans.length > 0) {
          // Merge weekly plans preserving any local sessions that don't exist in cloud
          setWeeklyPlans(prevPlans => {
            const sanitizedCloudPlans = ensureAllTeamsPresent(cloudData.weeklyPlans.map(sanitizeWeeklyPlan));
            return sanitizedCloudPlans.map(cp => {
              const matchingLocal = prevPlans.find(lp => lp.id === cp.id || lp.team === cp.team);
              if (!matchingLocal) return cp;
              
              const mergedSessions: Record<string, TrainingSession> = { ...(cp.sessions || {}) };
              if (matchingLocal.sessions) {
                Object.entries(matchingLocal.sessions).forEach(([sId, sObj]) => {
                  if (!mergedSessions[sId] && sObj && typeof sObj === 'object' && 'drills' in (sObj as any)) {
                    mergedSessions[sId] = sObj as TrainingSession;
                  }
                });
              }
              const resPlan: any = {
                ...cp,
                sessions: mergedSessions
              };
              Object.entries(mergedSessions).forEach(([k, v]) => {
                resPlan[k] = v;
              });
              return resPlan as WeeklyPlan;
            });
          });
        }

        const normalizedProfile = cloudData.coachProfile ? normalizeCoachProfile(cloudData.coachProfile) : latestStateRef.current.coachProfile;

        // Keep current user navigation state (selectedTeam / selectedWeeklyPlanId / selectedSessionId)
        // intact during background refresh so active planning never jumps to another session.
        if (cloudData.completions) setCompletions(cloudData.completions);
        if (cloudData.favoriteDrillIds) setFavoriteDrillIds(cloudData.favoriteDrillIds);
        if (cloudData.coachProfile) setCoachProfile(normalizedProfile);
        if (cloudData.players && Array.isArray(cloudData.players) && cloudData.players.length > 0) setPlayers(cloudData.players);
        if (cloudData.sessionTemplates && Array.isArray(cloudData.sessionTemplates) && cloudData.sessionTemplates.length > 0) setSessionTemplates(cloudData.sessionTemplates);
        if (cloudData.baremosConfig && Array.isArray(cloudData.baremosConfig) && cloudData.baremosConfig.length > 0) {
          setBaremosConfig(cloudData.baremosConfig);
        }

        if (cloudData.updatedAt) {
          setLastSynced(new Date(cloudData.updatedAt));
          lastSavedTimeStrRef.current = cloudData.updatedAt;
        } else {
          setLastSynced(new Date());
          lastSavedTimeStrRef.current = null;
        }

        const effectivePlans = (cloudDrillCount === 0 && localDrillCount > 0)
          ? latestStateRef.current.weeklyPlans
          : (cloudData.weeklyPlans && cloudData.weeklyPlans.length > 0 ? ensureAllTeamsPresent(cloudData.weeklyPlans.map(sanitizeWeeklyPlan)) : latestStateRef.current.weeklyPlans);

        const normState = buildNormalizedState({
          drills: mergedDrills,
          weeklyPlans: effectivePlans,
          selectedTeam: latestStateRef.current.selectedTeam,
          selectedWeeklyPlanId: latestStateRef.current.selectedWeeklyPlanId,
          selectedSessionId: latestStateRef.current.selectedSessionId,
          completions: cloudData.completions,
          favoriteDrillIds: cloudData.favoriteDrillIds,
          coachProfile: normalizedProfile,
          players: cloudData.players,
          sessionTemplates: cloudData.sessionTemplates,
          baremosConfig: cloudData.baremosConfig
        });

        lastSavedDataJsonRef.current = JSON.stringify(normState);
        const stateStr = JSON.stringify({ ...normState, updatedAt: cloudData.updatedAt || new Date().toISOString() });
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, stateStr);
          if (countTotalDrillsInWeeklyPlans(effectivePlans) > 0) {
            localStorage.setItem('basket_planner_permanent_backup', stateStr);
          }
        } catch (e) {}
      }
    } catch (e) {
      console.warn('[AutoSync] Background refresh failed:', e);
    }
  };

  // Load from cloud or URL parameter on startup with automatic cloud-first hydration
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlSyncCode = params.get('sync');
    const urlView = params.get('view');
    const urlSession = params.get('session');
    
    let codeToUse = urlSyncCode || localStorage.getItem('basket_planner_sync_code') || DEFAULT_SYNC_CODE;
    
    if (urlView) {
      setActiveView(urlView);
    }
    if (urlSession) {
      setSelectedSessionId(urlSession);
    }

    if (urlSyncCode) {
      let sanitized = urlSyncCode.replace(/[^a-zA-Z0-9-]/g, '').toUpperCase();
      if (!sanitized.startsWith('PINETY-') && sanitized.length === 4) {
        sanitized = `PINETY-${sanitized}`;
      }
      codeToUse = sanitized;
      setSyncCode(sanitized);
      setIsLinked(true);
      localStorage.setItem('basket_planner_sync_code', sanitized);
      localStorage.setItem('basket_planner_sync_code_manually_entered', 'true');
      
      // Clean up URL parameter to avoid bookmark/refresh loops with old parameters
      try {
        const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname + window.location.hash;
        window.history.replaceState({ path: newUrl }, '', newUrl);
      } catch (e) {}
    } else {
      localStorage.setItem('basket_planner_sync_code', codeToUse);
    }

    if (codeToUse) {
      setIsSyncing(true);
      loadFromCloud(codeToUse)
        .then(cloudData => {
          if (cloudData) {
            // Cloud data hydration with safe merge
            const mergedDrills = filterUserOnlyDrills([
              ...(cloudData.drills || []),
              ...latestStateRef.current.drills
            ]);

            const cloudDrillCount = countTotalDrillsInWeeklyPlans(cloudData.weeklyPlans);
            const localDrillCount = countTotalDrillsInWeeklyPlans(latestStateRef.current.weeklyPlans);

            if (mergedDrills.length > 0) setDrills(mergedDrills);

            if (cloudDrillCount === 0 && localDrillCount > 0) {
              console.log('[Startup] Shielding local sessions: uploading populated local state to cloud.');
              saveToCloud(codeToUse, buildNormalizedState({ drills: mergedDrills })).catch(console.warn);
            } else if (cloudData.weeklyPlans && cloudData.weeklyPlans.length > 0) {
              setWeeklyPlans(cloudData.weeklyPlans.map(sanitizeWeeklyPlan));
            }

            if (cloudData.selectedWeeklyPlanId && !userSelectedSessionRef.current) {
              setSelectedWeeklyPlanId(cloudData.selectedWeeklyPlanId);
            }

            const effectivePlans = (cloudDrillCount === 0 && localDrillCount > 0)
              ? latestStateRef.current.weeklyPlans
              : (cloudData.weeklyPlans && cloudData.weeklyPlans.length > 0 ? cloudData.weeklyPlans.map(sanitizeWeeklyPlan) : latestStateRef.current.weeklyPlans);

            // Preserve URL ?session= or any session the user already clicked while cloud was loading;
            // otherwise select today's or closest upcoming session cleanly without jumping to stale cloud session IDs.
            let startupSessionId = latestStateRef.current.selectedSessionId || 'dia1';
            if (!urlSession && !userSelectedSessionRef.current) {
              const targetPlan = effectivePlans.find(p => p.id === (cloudData.selectedWeeklyPlanId || latestStateRef.current.selectedWeeklyPlanId)) || effectivePlans[0];
              const sessDict: Record<string, TrainingSession> = { ...(targetPlan?.sessions || {}) };
              if (targetPlan) {
                Object.entries(targetPlan).forEach(([k, v]) => {
                  if ((k.startsWith('dia') || k.startsWith('sess-')) && v && typeof v === 'object') {
                    sessDict[k] = v as TrainingSession;
                  }
                });
              }
              startupSessionId = findSessionForTodayOrClosest(sessDict);
              setSelectedSessionId(startupSessionId);
            }

            const startupProfile = cloudData.coachProfile ? normalizeCoachProfile(cloudData.coachProfile) : latestStateRef.current.coachProfile;
            if (cloudData.completions) setCompletions(cloudData.completions);
            if (cloudData.favoriteDrillIds) setFavoriteDrillIds(cloudData.favoriteDrillIds);
            if (cloudData.coachProfile) setCoachProfile(startupProfile);
            if (cloudData.players && Array.isArray(cloudData.players) && cloudData.players.length > 0) setPlayers(cloudData.players);
            if (cloudData.sessionTemplates && Array.isArray(cloudData.sessionTemplates) && cloudData.sessionTemplates.length > 0) setSessionTemplates(cloudData.sessionTemplates);
            if (cloudData.baremosConfig && Array.isArray(cloudData.baremosConfig) && cloudData.baremosConfig.length > 0) {
              setBaremosConfig(cloudData.baremosConfig);
            }

            setSyncCode(codeToUse);
            setIsLinked(true);
            if (cloudData.updatedAt) {
              setLastSynced(new Date(cloudData.updatedAt));
              lastSavedTimeStrRef.current = cloudData.updatedAt;
            } else {
              setLastSynced(new Date());
              lastSavedTimeStrRef.current = null;
            }

            const normState = buildNormalizedState({
              drills: mergedDrills,
              weeklyPlans: effectivePlans,
              selectedWeeklyPlanId: cloudData.selectedWeeklyPlanId,
              selectedSessionId: startupSessionId,
              completions: cloudData.completions,
              favoriteDrillIds: cloudData.favoriteDrillIds,
              coachProfile: startupProfile,
              players: cloudData.players,
              sessionTemplates: cloudData.sessionTemplates,
              baremosConfig: cloudData.baremosConfig
            });

            lastSavedDataJsonRef.current = JSON.stringify(normState);
            const stateStr = JSON.stringify({ ...normState, updatedAt: cloudData.updatedAt || new Date().toISOString() });

            try {
              localStorage.setItem(LOCAL_STORAGE_KEY, stateStr);
              if (countTotalDrillsInWeeklyPlans(effectivePlans) > 0) {
                localStorage.setItem('basket_planner_permanent_backup', stateStr);
              }
            } catch (e) {}

            triggerToast('🔄 Sessions sincronitzades automàticament des del núvol!');
          } else {
            // Document doesn't exist yet in cloud, save current local state so it initializes in Firestore and backend
            setSyncCode(codeToUse);
            setIsLinked(true);
            const initialState = buildNormalizedState();
            saveToCloud(codeToUse, initialState).then((savedTime) => {
              setLastSynced(new Date(savedTime));
              lastSavedTimeStrRef.current = savedTime;
              lastSavedDataJsonRef.current = JSON.stringify(initialState);
            }).catch(() => {});
          }
        })
        .catch(err => {
          console.warn('Could not auto-load from cloud on startup:', err);
        })
        .finally(() => {
          setIsSyncing(false);
          setHasLoadedFromCloud(true);
        });
    } else {
      setHasLoadedFromCloud(true);
    }
  }, []);

  // Automatically synchronize calendar & active session to current date upon opening the app
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlSession = params.get('session');

    const todayMonth = getTodayMonthKey();
    if (SEASON_MONTHS.some(m => m.key === todayMonth)) {
      setSelectedSeasonMonthKey(todayMonth);
    }

    if (!urlSession) {
      const todayOrClosest = findSessionForTodayOrClosest(sessions);
      if (todayOrClosest) {
        setSelectedSessionId(todayOrClosest);
      }
    }
  }, []);

  // Event-driven synchronization on mobile screen unlock (visibilitychange) and network recovery (throttled to min 60s)
  // Real-time changes are already pushed automatically by Firestore onSnapshot without periodic polling.
  useEffect(() => {
    if (!hasLoadedFromCloud) return;

    const throttledRefresh = () => {
      if (Date.now() - lastCloudRefreshAtRef.current < 60000) return;
      refreshFromCloud();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        throttledRefresh();
      }
    };

    const handleOnline = () => {
      throttledRefresh();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
    };
  }, [hasLoadedFromCloud, syncCode]);

  // Real-time automatic synchronization of Match Statistics from the Stats Applet (074a2bc9)
  useEffect(() => {
    const unsubscribe = subscribeToMatchStats(DEFAULT_STATS_SYNC_CODE, (incomingMatches) => {
      if (!incomingMatches || incomingMatches.length === 0) return;

      setLiveStatsLastReceived(new Date());

      setWeeklyPlans(prevPlans => {
        let changed = false;
        const updated = prevPlans.map(plan => {
          if (plan.team === 'junior_a' || !plan.team || plan.id === 'plan-default') {
            const annotations = { ...(plan.matchAnnotations || {}) };
            
            incomingMatches.forEach(match => {
              const key = (match.dateIndex || match.matchDate || match.id).toString();
              const existing = annotations[key];
              
              const isDifferent = !existing || 
                existing.ourScore !== match.ourScore || 
                existing.opponentScore !== match.opponentScore ||
                existing.opponent !== match.opponent ||
                (match.updatedAt && (!existing.updatedAt || match.updatedAt > existing.updatedAt));

              if (isDifferent) {
                annotations[key] = {
                  ...match,
                  team: 'junior_a'
                };
                changed = true;
              }
            });

            if (changed) {
              return {
                ...plan,
                matchAnnotations: annotations
              };
            }
          }
          return plan;
        });

        if (changed) {
          const newest = incomingMatches[0];
          triggerToast(`⚡ Sincronització en viu: Dades del partit vs ${newest.opponent || 'rival'} rebudes en temps real!`);
          return updated;
        }
        return prevPlans;
      });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Auto-save changes to cloud and always persist to localStorage immediately
  useEffect(() => {
    const currentState = buildNormalizedState({
      drills,
      weeklyPlans,
      selectedWeeklyPlanId,
      selectedSessionId,
      completions,
      favoriteDrillIds,
      coachProfile,
      players,
      sessionTemplates,
      baremosConfig
    });
    
    const currentStateDataJson = JSON.stringify(currentState);

    // Skip saving on the very first mount before initial cloud hydration completes
    if (!hasLoadedFromCloud) return;

    // If local state content hasn't changed relative to what was last saved or loaded from cloud, SKIP localStorage & cloud saving!
    if (lastSavedDataJsonRef.current === currentStateDataJson) {
      return;
    }

    // Persist to localStorage immediately for instant client reload
    const nowIso = new Date().toISOString();
    lastLocalModifiedIsoRef.current = nowIso;
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ ...currentState, updatedAt: nowIso }));
    } catch (e) {}

    if (!syncCode) return;

    const timer = setTimeout(async () => {
      setIsSyncing(true);
      try {
        lastSavedDataJsonRef.current = currentStateDataJson;
        const savedTimeStr = await saveToCloud(syncCode, currentState);
        setLastSynced(new Date(savedTimeStr));
        lastSavedTimeStrRef.current = savedTimeStr;
        setSyncError(null);
      } catch (e: any) {
        console.warn('Auto-save to cloud failed:', e);
        lastSavedDataJsonRef.current = null;
        setSyncError(e?.message || String(e));
      } finally {
        setIsSyncing(false);
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [drills, weeklyPlans, selectedWeeklyPlanId, completions, favoriteDrillIds, coachProfile, players, sessionTemplates, baremosConfig, syncCode, hasLoadedFromCloud]);

  const handleForceSaveSession = async () => {
    setIsSyncing(true);
    const nowIso = new Date().toISOString();
    const currentState = buildNormalizedState({
      drills,
      weeklyPlans,
      selectedWeeklyPlanId,
      selectedSessionId,
      completions,
      favoriteDrillIds,
      coachProfile,
      players,
      sessionTemplates,
      baremosConfig
    });
    const stateWithTimestamp = { ...currentState, updatedAt: nowIso };
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(stateWithTimestamp));
      if (syncCode) {
        const savedTimeStr = await saveToCloud(syncCode, currentState);
        setLastSynced(new Date(savedTimeStr));
        lastSavedTimeStrRef.current = savedTimeStr;
        lastSavedDataJsonRef.current = JSON.stringify(currentState);
      }
      triggerToast(`💾 Sessió sincronitzada amb el núvol en temps real!`);
    } catch (e: any) {
      triggerToast('💾 Sessió desada localment a la memòria del navegador.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Listen for real-time changes from the cloud (Firestore onSnapshot)
  useEffect(() => {
    if (!syncCode || !hasLoadedFromCloud) return;

    const unsubscribe = subscribeToCloud(syncCode, (cloudData) => {
      if (!cloudData) return;

      if (cloudData.updatedAt && lastSavedTimeStrRef.current && cloudData.updatedAt === lastSavedTimeStrRef.current) {
        return;
      }

      // Guard against local optimistic/in-flight edits being overwritten by an earlier cloud snapshot
      if (Date.now() - lastLocalModificationTimestamp.current < 5000) {
        return;
      }

      if (lastLocalModifiedIsoRef.current && cloudData.updatedAt) {
        const cloudTime = new Date(cloudData.updatedAt).getTime();
        const localTime = new Date(lastLocalModifiedIsoRef.current).getTime();
        if (!isNaN(cloudTime) && !isNaN(localTime) && cloudTime <= localTime) {
          return;
        }
      }

      const mergedDrills = filterUserOnlyDrills([
        ...(cloudData.drills || []),
        ...latestStateRef.current.drills
      ]);

      if (mergedDrills.length > 0 && JSON.stringify(mergedDrills) !== JSON.stringify(latestStateRef.current.drills)) {
        setDrills(mergedDrills);
      }

      const cloudDrillCount = countTotalDrillsInWeeklyPlans(cloudData.weeklyPlans);
      const localDrillCount = countTotalDrillsInWeeklyPlans(latestStateRef.current.weeklyPlans);

      // If incoming cloud data has sessions, update local; if incoming has 0 sessions but local has sessions, keep local and re-upload!
      if (cloudDrillCount === 0 && localDrillCount > 0) {
        console.log('[Realtime] Preserving local populated sessions from being wiped by empty cloud snapshot.');
        saveToCloud(syncCode, buildNormalizedState({ drills: mergedDrills })).catch(console.warn);
      } else if (cloudData.weeklyPlans && cloudData.weeklyPlans.length > 0) {
        const sanitizedPlans = cloudData.weeklyPlans.map(sanitizeWeeklyPlan);
        if (JSON.stringify(sanitizedPlans) !== JSON.stringify(latestStateRef.current.weeklyPlans)) {
          setWeeklyPlans(sanitizedPlans);
        }
      }

      const snapProfile = cloudData.coachProfile ? normalizeCoachProfile(cloudData.coachProfile) : latestStateRef.current.coachProfile;
      // Do NOT override selectedWeeklyPlanId or selectedSessionId from background snapshots while the user is actively planning
      if (cloudData.completions) {
        setCompletions(cloudData.completions);
      }
      if (cloudData.favoriteDrillIds) {
        setFavoriteDrillIds(cloudData.favoriteDrillIds);
      }
      if (cloudData.coachProfile) {
        setCoachProfile(snapProfile);
      }
      if (cloudData.players && Array.isArray(cloudData.players) && cloudData.players.length > 0) {
        setPlayers(cloudData.players);
      }
      if (cloudData.sessionTemplates && Array.isArray(cloudData.sessionTemplates) && cloudData.sessionTemplates.length > 0) {
        setSessionTemplates(cloudData.sessionTemplates);
      }
      if (cloudData.baremosConfig && Array.isArray(cloudData.baremosConfig) && cloudData.baremosConfig.length > 0) {
        setBaremosConfig(cloudData.baremosConfig);
      }

      if (cloudData.updatedAt) {
        setLastSynced(new Date(cloudData.updatedAt));
        lastSavedTimeStrRef.current = cloudData.updatedAt;
      } else {
        const fallbackNow = new Date();
        setLastSynced(fallbackNow);
        lastSavedTimeStrRef.current = fallbackNow.toISOString();
      }

      const effectivePlans = (cloudDrillCount === 0 && localDrillCount > 0)
        ? latestStateRef.current.weeklyPlans
        : (cloudData.weeklyPlans ? cloudData.weeklyPlans.map(sanitizeWeeklyPlan) : latestStateRef.current.weeklyPlans);

      const appliedState = buildNormalizedState({
        drills: mergedDrills,
        weeklyPlans: effectivePlans,
        selectedWeeklyPlanId: latestStateRef.current.selectedWeeklyPlanId,
        selectedSessionId: latestStateRef.current.selectedSessionId,
        completions: cloudData.completions,
        favoriteDrillIds: cloudData.favoriteDrillIds,
        coachProfile: snapProfile,
        players: cloudData.players,
        sessionTemplates: cloudData.sessionTemplates,
        baremosConfig: cloudData.baremosConfig
      });
      
      lastSavedDataJsonRef.current = JSON.stringify(appliedState);
      const appliedString = JSON.stringify({ ...appliedState, updatedAt: cloudData.updatedAt || new Date().toISOString() });

      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, appliedString);
        if (countTotalDrillsInWeeklyPlans(effectivePlans) > 0) {
          localStorage.setItem('basket_planner_permanent_backup', appliedString);
        }
      } catch (e) {}
      
      console.log('🔄 Sincronització en segon pla completada correctament des del núvol.');
    });

    return () => unsubscribe();
  }, [syncCode, hasLoadedFromCloud]);

  // Real HTML5 Notification Scheduler to alert the coach 10 minutes prior to training session start
  useEffect(() => {
    // 1. Request notifications permission gracefully on load
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          Notification.requestPermission().then(permission => {
            if (permission === 'granted') {
              console.log('Notificacions d’entrenament activades pel sistema.');
            }
          }).catch(() => {});
        } catch (e) {}
      }
    }

    // 2. Track already notified alert keys so we never spam the coach's device
    const notifiedKeys = new Set<string>();

    // 3. Polling check every 12 seconds
    const interval = setInterval(() => {
      if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;

      const now = new Date();

      weeklyPlans.forEach(plan => {
        const planSessions: TrainingSession[] = [];
        const seenIds = new Set<string>();

        if (plan.sessions && typeof plan.sessions === 'object') {
          Object.values(plan.sessions).forEach(s => {
            const sess = s as Partial<TrainingSession> | undefined;
            if (sess && typeof sess === 'object' && typeof sess.id === 'string' && !seenIds.has(sess.id)) {
              seenIds.add(sess.id);
              planSessions.push(sess as TrainingSession);
            }
          });
        }
        Object.entries(plan).forEach(([k, v]) => {
          if ((k.startsWith('dia') || k.startsWith('sess-')) && v && typeof v === 'object') {
            const sessObj = v as Partial<TrainingSession>;
            if (typeof sessObj.id === 'string' && !seenIds.has(sessObj.id)) {
              seenIds.add(sessObj.id);
              planSessions.push(sessObj as TrainingSession);
            }
          }
        });

        planSessions.forEach(session => {
          if (session && session.scheduledTime) {
            const schedDate = new Date(session.scheduledTime);
            const diffMs = schedDate.getTime() - now.getTime();
            const diffMins = diffMs / 1000 / 60;

            // Trigger when exactly 9.0 to 10.5 minutes remain
            const alertKey = `${plan.id}-${session.id}-${session.scheduledTime}`;
            if (diffMins > 9.0 && diffMins <= 10.5 && !notifiedKeys.has(alertKey)) {
              notifiedKeys.add(alertKey);

              // Dispatch Native System Notification (safe against Android Chrome Illegal constructor)
              try {
                new Notification("🏀 Alerta d'Entrenament!", {
                  body: `Falten 10 minuts per a l'inici de la sessió programada: "${session.name}". En marxa!`,
                  requireInteraction: true,
                  tag: alertKey
                });
              } catch (e) {}

              triggerToast(`🔔 Notificació enviada: Falten 10 minuts per "${session.name}"!`);
            }
          }
        });
      });
    }, 12000);

    return () => clearInterval(interval);
  }, [weeklyPlans]);

  // Handler to load cloud data from entering a sync code manually
  const handleLoadCloudData = async (codeToLoad: string) => {
    // Highly robust sanitization: supports abcd, PINETY-abcd, pinetyabcd, pinety abcd
    let sanitizedCode = codeToLoad.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (!sanitizedCode) {
      triggerToast('⚠️ Introdueix un codi vàlid per sincronitzar.');
      return;
    }

    if (sanitizedCode.startsWith('PINETY')) {
      const suffix = sanitizedCode.substring(6);
      sanitizedCode = `PINETY-${suffix}`;
    } else {
      sanitizedCode = `PINETY-${sanitizedCode}`;
    }

    setIsSyncing(true);
    try {
      const cloudData = await loadFromCloud(sanitizedCode);
      if (cloudData) {
        const cloudDrills = cloudData.drills || [];
        const localDrills = latestStateRef.current.drills;
        const mergedDrills = filterUserOnlyDrills([...cloudDrills, ...localDrills]);

        const cloudDrillCount = countTotalDrillsInWeeklyPlans(cloudData.weeklyPlans);
        const localDrillCount = countTotalDrillsInWeeklyPlans(latestStateRef.current.weeklyPlans);

        if (mergedDrills.length > 0) setDrills(mergedDrills);

        let finalWeeklyPlans = latestStateRef.current.weeklyPlans;
        if (cloudDrillCount === 0 && localDrillCount > 0) {
          console.log('[Pairing] Uploading populated local sessions to cloud document.');
          saveToCloud(sanitizedCode, buildNormalizedState()).catch(console.warn);
        } else if (cloudData.weeklyPlans && cloudData.weeklyPlans.length > 0) {
          finalWeeklyPlans = cloudData.weeklyPlans.map(sanitizeWeeklyPlan);
          setWeeklyPlans(finalWeeklyPlans);
        }

        const loadedProfile = cloudData.coachProfile ? normalizeCoachProfile(cloudData.coachProfile) : latestStateRef.current.coachProfile;
        if (cloudData.selectedWeeklyPlanId) setSelectedWeeklyPlanId(cloudData.selectedWeeklyPlanId);
        if (cloudData.selectedSessionId) setSelectedSessionId(cloudData.selectedSessionId);
        if (cloudData.completions) setCompletions(cloudData.completions);
        if (cloudData.favoriteDrillIds) setFavoriteDrillIds(cloudData.favoriteDrillIds);
        if (cloudData.coachProfile) setCoachProfile(loadedProfile);
        if (cloudData.players && Array.isArray(cloudData.players)) setPlayers(cloudData.players);
        if (cloudData.sessionTemplates && Array.isArray(cloudData.sessionTemplates)) setSessionTemplates(cloudData.sessionTemplates);
        if (cloudData.baremosConfig && Array.isArray(cloudData.baremosConfig)) setBaremosConfig(cloudData.baremosConfig);
        
        setSyncCode(sanitizedCode);
        setIsLinked(true);
        localStorage.setItem('basket_planner_sync_code', sanitizedCode);
        localStorage.setItem('basket_planner_sync_code_manually_entered', 'true');
        setHasLoadedFromCloud(true);
        if (cloudData.updatedAt) {
          setLastSynced(new Date(cloudData.updatedAt));
          lastSavedTimeStrRef.current = cloudData.updatedAt;
        } else {
          setLastSynced(new Date());
          lastSavedTimeStrRef.current = null;
        }

        const normState = buildNormalizedState({
          drills: mergedDrills,
          weeklyPlans: finalWeeklyPlans,
          selectedWeeklyPlanId: cloudData.selectedWeeklyPlanId || latestStateRef.current.selectedWeeklyPlanId,
          selectedSessionId: cloudData.selectedSessionId || latestStateRef.current.selectedSessionId,
          completions: cloudData.completions || latestStateRef.current.completions,
          favoriteDrillIds: cloudData.favoriteDrillIds || latestStateRef.current.favoriteDrillIds,
          coachProfile: loadedProfile,
          players: cloudData.players || latestStateRef.current.players,
          sessionTemplates: cloudData.sessionTemplates || latestStateRef.current.sessionTemplates,
          baremosConfig: cloudData.baremosConfig || latestStateRef.current.baremosConfig
        });

        lastSavedDataJsonRef.current = JSON.stringify(normState);
        const stateStr = JSON.stringify({ ...normState, updatedAt: cloudData.updatedAt || new Date().toISOString() });
        localStorage.setItem(LOCAL_STORAGE_KEY, stateStr);
        if (countTotalDrillsInWeeklyPlans(finalWeeklyPlans) > 0) {
          localStorage.setItem('basket_planner_permanent_backup', stateStr);
        }

        setShowSyncModal(false);
        triggerToast('🔄 Sincronització completada amb èxit! Dades recuperades.');
      } else {
        triggerToast(`⚠️ No s'han trobat dades vinculades al codi "${sanitizedCode}".`);
      }
    } catch (err) {
      console.error(err);
      triggerToast('❌ Error en descarregar les dades del núvol.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Restore backup state in one-click
  const handleRestoreDefaultSessions = () => {
    saveDeletedDrillIds(new Set());
    const recoveredPlans = ensureAllTeamsPresent(RECOVERED_WEEKLY_PLANS.map(sanitizeWeeklyPlan));
    const mergedDrills = filterUserOnlyDrills(drills);

    setWeeklyPlans(recoveredPlans);
    setDrills(mergedDrills);

    const norm = buildNormalizedState({
      drills: mergedDrills,
      weeklyPlans: recoveredPlans
    });
    const normStr = JSON.stringify({ ...norm, updatedAt: new Date().toISOString() });
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, normStr);
      localStorage.setItem('basket_planner_permanent_backup', normStr);
    } catch (e) {}

    if (syncCode) {
      saveToCloud(syncCode, norm).catch(console.warn);
    }

    triggerToast('✅ S’han restaurat totes les sessions i exercicis anteriors!');
  };

  // Save on opening sync modal only when local changes have not been persisted yet
  const handleOpenSyncModal = () => {
    setInputSyncCode('');
    setShowSyncModal(true);
    if (syncCode && hasLoadedFromCloud) {
      const stateToSave = buildNormalizedState();
      const stateJson = JSON.stringify(stateToSave);
      if (lastSavedDataJsonRef.current === stateJson) {
        return;
      }
      setIsSyncing(true);
      lastSavedDataJsonRef.current = stateJson;
      saveToCloud(syncCode, stateToSave).then((savedTimeStr) => {
        setLastSynced(new Date(savedTimeStr));
        lastSavedTimeStrRef.current = savedTimeStr;
        setSyncError(null);
      }).catch(e => {
        console.warn('Auto-save on opening sync modal failed:', e);
        lastSavedDataJsonRef.current = null;
      }).finally(() => {
        setIsSyncing(false);
      });
    }
  };

  const handleUnlinkSyncCode = () => {
    const newCode = generateSyncCode();
    setSyncCode(newCode);
    setIsLinked(false);
    localStorage.setItem('basket_planner_sync_code', newCode);
    localStorage.removeItem('basket_planner_sync_code_manually_entered');
    setLastSynced(null);
    triggerToast('🔌 Codi desvinculat. S’ha creat un nou codi local.');
  };

  // Force save to cloud manually with robust bidirectional synchronization merging local and cloud updates safely
  const handleForceSaveToCloud = async () => {
    if (!syncCode || !hasLoadedFromCloud) return;
    setIsSyncing(true);
    try {
      // 1. Fetch latest cloud state first to avoid overwriting newer data
      const cloudData = await loadFromCloud(syncCode);
      
      let mergedDrills = drills;
      let mergedPlans = weeklyPlans;
      let mergedCompletions = completions;
      let mergedFavs = favoriteDrillIds;
      let mergedProfile = coachProfile;
      let mergedPlayers = players;
      let mergedTemplates = sessionTemplates;
      let mergedBaremos = baremosConfig;

      if (cloudData) {
        // 2. Bidirectional Merge: Drills (respecting deleted drill IDs)
        mergedDrills = filterUserOnlyDrills([...(cloudData.drills || []), ...drills]);

        // 3. Bidirectional Merge: Weekly Plans (sanitized)
        const cloudPlans = cloudData.weeklyPlans || [];
        const uniqueLocalPlans = weeklyPlans.filter(lp => !cloudPlans.some(cp => cp.id === lp.id));
        mergedPlans = ensureAllTeamsPresent([...cloudPlans, ...uniqueLocalPlans].map(sanitizeWeeklyPlan));

        // 4. Bidirectional Merge: Completions
        const cloudCompletions = cloudData.completions || [];
        const uniqueLocalCompletions = completions.filter(lc => !cloudCompletions.some(cc => cc.id === lc.id));
        mergedCompletions = [...cloudCompletions, ...uniqueLocalCompletions];

        // 5. Bidirectional Merge: Favorites
        const cloudFavs = cloudData.favoriteDrillIds || [];
        mergedFavs = Array.from(new Set([...cloudFavs, ...favoriteDrillIds]));

        // 6. Merge Coach Profile, Players, Templates and Baremos
        mergedProfile = normalizeCoachProfile(cloudData.coachProfile || coachProfile);
        mergedPlayers = (cloudData.players && cloudData.players.length > 0) ? cloudData.players : players;
        mergedTemplates = (cloudData.sessionTemplates && cloudData.sessionTemplates.length > 0) ? cloudData.sessionTemplates : sessionTemplates;
        mergedBaremos = (cloudData.baremosConfig && cloudData.baremosConfig.length > 0) ? cloudData.baremosConfig : baremosConfig;
      }

      // 7. Push merged state back to cloud
      const currentState = buildNormalizedState({
        drills: mergedDrills,
        weeklyPlans: mergedPlans,
        selectedWeeklyPlanId,
        selectedSessionId,
        completions: mergedCompletions,
        favoriteDrillIds: mergedFavs,
        coachProfile: mergedProfile,
        players: mergedPlayers,
        sessionTemplates: mergedTemplates,
        baremosConfig: mergedBaremos
      });

      const savedTimeStr = await saveToCloud(syncCode, currentState);
      lastLocalModificationTimestamp.current = Date.now();
      lastLocalModifiedIsoRef.current = savedTimeStr;
      latestStateRef.current = currentState;

      // 8. Update local state & localStorage with the merged version
      setDrills(mergedDrills);
      setWeeklyPlans(mergedPlans);
      setCompletions(mergedCompletions);
      setFavoriteDrillIds(mergedFavs);
      setCoachProfile(mergedProfile);
      setPlayers(mergedPlayers);
      setSessionTemplates(mergedTemplates);
      setBaremosConfig(mergedBaremos);

      setLastSynced(new Date(savedTimeStr));
      lastSavedTimeStrRef.current = savedTimeStr;
      lastSavedDataJsonRef.current = JSON.stringify(currentState);
      try {
        const persistedStr = JSON.stringify({ ...currentState, updatedAt: savedTimeStr });
        localStorage.setItem(LOCAL_STORAGE_KEY, persistedStr);
        if (countTotalDrillsInWeeklyPlans(mergedPlans) > 0) {
          localStorage.setItem('basket_planner_permanent_backup', persistedStr);
        }
      } catch (e) {}
      setSyncError(null);
      
      triggerToast('🔄 Sincronització completada amb èxit! Dades fusionades.');
    } catch (e: any) {
      console.error(e);
      const errMsg = e?.message || String(e);
      setSyncError(errMsg);
      triggerToast(`❌ Error al sincronitzar: ${errMsg.substring(0, 45)}...`);
    } finally {
      setIsSyncing(false);
    }
  };

  // URL Hash checks for both shared microcycles AND mobile photo upload links
  useEffect(() => {
    const applyPackedData = (packedData: any) => {
      setIsSharedMobile(true);
      if (packedData.compactSession && packedData.compactDrills) {
        setDrills(current => {
          const combined = [...current];
          (packedData.compactDrills as Drill[]).forEach(cd => {
            if (!combined.some(d => d.id === cd.id)) {
              combined.push(cd);
            }
          });
          return combined;
        });
        setSessions(current => ({
          ...current,
          [packedData.selectedSessionId]: packedData.compactSession
        }));
        setSelectedSessionId(packedData.selectedSessionId);
        setActiveView('mobile');
        window.history.replaceState('', document.title, window.location.pathname);
        triggerToast('📥 S’ha importat correctament l’entrenament compartit! S’ha obert el mode mòbil.');
      } else if (packedData.drills && packedData.sessions) {
        setDrills(packedData.drills);
        setSessions(packedData.sessions);
        if (packedData.selectedSessionId) {
          setSelectedSessionId(packedData.selectedSessionId);
        }
        // Redirect straight to mobile view for fast court access!
        setActiveView('mobile');
        // Clear hash to prevent reloading stale details when refreshing
        window.history.replaceState('', document.title, window.location.pathname);
        triggerToast('📥 S’ha importat correctament el llistat d’entrenament! S’ha obert el mode mòbil.');
      }
    };

    const handleHashRouter = () => {
      try {
        const hash = window.location.hash;
        if (hash) {
          if (hash.startsWith('#plan=')) {
            // Instantly transition to the responsive, high-performance 'mobile' view.
            // This prevents mobile browsers from showing slow/heavy desktop frames while the background request runs!
            setActiveView('mobile');
            const codeOrBase64 = hash.substring(6);
            if (codeOrBase64.length < 15) {
              // Fetch short shared session from server
              fetch(`/api/get-shared-session?code=${codeOrBase64}`)
                .then(r => {
                  const ct = r.headers.get('content-type') || '';
                  if (!r.ok || !ct.includes('application/json')) {
                    throw new Error('Sessió no trobada');
                  }
                  return r.json();
                })
                .then(data => {
                  if (data && data.payload) {
                    applyPackedData(data.payload);
                  }
                })
                .catch(err => {
                  console.error('Failed to load short coded shared session', err);
                  triggerToast('❌ Error: El codi compartit no és vàlid o ha caducat.');
                });
            } else {
              // Legacy full base64 string
              const decodedStr = decodeURIComponent(escape(atob(codeOrBase64)));
              const packedData = JSON.parse(decodedStr);
              applyPackedData(packedData);
            }
          }
        }
      } catch (e) {
        console.error('Failed to parse window hash parameters', e);
      }
    };

    handleHashRouter();
    window.addEventListener('hashchange', handleHashRouter);
    return () => window.removeEventListener('hashchange', handleHashRouter);
  }, []);

  // Generate direct mobile court QR link seamlessly connected with Firestore real-time cloud sync
  const handleGenerateShareCode = async () => {
    try {
      setIsSyncing(true);
      const nowIso = new Date().toISOString();
      const currentState = buildNormalizedState({
        drills,
        weeklyPlans,
        selectedWeeklyPlanId,
        selectedSessionId,
        completions,
        favoriteDrillIds,
        coachProfile,
        players,
        sessionTemplates,
        baremosConfig
      });
      const stateWithTimestamp = { ...currentState, updatedAt: nowIso };
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(stateWithTimestamp));
        if (syncCode) {
          const savedTimeStr = await saveToCloud(syncCode, currentState);
          setLastSynced(new Date(savedTimeStr));
          lastSavedTimeStrRef.current = savedTimeStr;
          lastSavedDataJsonRef.current = JSON.stringify(currentState);
        }
      } catch (e) {
        console.warn('Sync before share warning:', e);
      } finally {
        setIsSyncing(false);
      }

      const activeCode = syncCode || DEFAULT_SYNC_CODE;
      const targetSession = selectedSessionId || 'dia1';
      const absoluteUrl = `${window.location.origin}${window.location.pathname}?sync=${encodeURIComponent(activeCode)}&view=mobile&session=${encodeURIComponent(targetSession)}`;
      setShareUrl(absoluteUrl);
      setShowShareModal(true);
      setCopied(false);
      triggerToast('📱 Codi QR de Pista generat! Escaneja amb el mòbil per obrir la sessió sincronitzada.');
    } catch (err) {
      console.error('Error generating share link:', err);
      const activeCode = syncCode || DEFAULT_SYNC_CODE;
      const absoluteUrl = `${window.location.origin}${window.location.pathname}?sync=${encodeURIComponent(activeCode)}&view=mobile`;
      setShareUrl(absoluteUrl);
      setShowShareModal(true);
      setCopied(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Manual Drill list manipulation operations
  const handleAddDrillToDatabase = (newDrill: Drill) => {
    const deletedSet = getDeletedDrillIds();
    if (deletedSet.has(newDrill.id)) {
      deletedSet.delete(newDrill.id);
      saveDeletedDrillIds(deletedSet);
    }
    const updated = [newDrill, ...drills.filter(d => d.id !== newDrill.id)];
    setDrills(updated);
    syncStateToCloudImmediately({ drills: updated });
    triggerToast(`✅ S'ha desat "${newDrill.title}" a la biblioteca i sincronitzat amb el mòbil!`);
  };

  const handleEditDrillInDatabase = (updatedDrill: Drill) => {
    // 1. Update drill in drills library directly without duplicating
    const updatedDrills = drills.map(d => d.id === updatedDrill.id ? updatedDrill : d);
    setDrills(updatedDrills);

    // 2. Compute updated weeklyPlans synchronously to avoid double cloud writes
    const currentPlans = latestStateRef.current.weeklyPlans || weeklyPlans;
    let plansChanged = false;
    const nextPlans = currentPlans.map(plan => {
      if (plan.id !== activePlan.id && plan.id !== selectedWeeklyPlanId) return plan;
      const nextPlan: any = { ...plan };
      const nextDict: Record<string, TrainingSession> = { ...(nextPlan.sessions || {}) };
      let planChanged = false;

      Object.keys(nextDict).forEach(key => {
        const sess = nextDict[key];
        if (!sess || !Array.isArray(sess.drills)) return;
        let sessChanged = false;
        const newDrills = sess.drills.map(sd => {
          if (sd.drillId === updatedDrill.id) {
            sessChanged = true;
            return { ...sd, duration: updatedDrill.duration || sd.duration };
          }
          return sd;
        });
        if (sessChanged) {
          planChanged = true;
          const nextSess: TrainingSession = {
            ...sess,
            drills: newDrills,
            totalDuration: newDrills.reduce((acc, d) => acc + (d.duration || 10), 0)
          };
          nextDict[key] = nextSess;
          nextPlan[key] = nextSess;
        }
      });

      if (planChanged) {
        plansChanged = true;
        nextPlan.sessions = nextDict;
        return nextPlan as WeeklyPlan;
      }
      return plan;
    });

    if (plansChanged) {
      setWeeklyPlans(nextPlans);
    }
    syncStateToCloudImmediately({ drills: updatedDrills, weeklyPlans: nextPlans });
    triggerToast(`✅ S'ha actualitzat "${updatedDrill.title}" a la biblioteca i sincronitzat amb el mòbil!`);
  };

  const handleDeleteDrillFromDatabase = (drillId: string) => {
    // Persist deleted drill ID so USER_CUSTOM_DRILLS / cloud snapshots do not resurrect it
    const deletedSet = getDeletedDrillIds();
    deletedSet.add(drillId);
    saveDeletedDrillIds(deletedSet);

    const updatedDrills = drills.filter(d => d.id !== drillId);
    setDrills(updatedDrills);

    // Compute updated weeklyPlans synchronously so we persist both drills & plans in a single cloud write
    const currentPlans = latestStateRef.current.weeklyPlans || weeklyPlans;
    const nextPlans = currentPlans.map(plan => {
      const nextPlan: any = { ...plan };
      const nextDict: Record<string, TrainingSession> = { ...(nextPlan.sessions || {}) };

      const cleanSession = (sess: TrainingSession): TrainingSession => {
        const filtered = (sess.drills || []).filter(sd => sd.drillId !== drillId);
        return {
          ...sess,
          drills: filtered,
          totalDuration: filtered.reduce((acc, c) => acc + c.duration, 0)
        };
      };

      Object.keys(nextDict).forEach(key => {
        if (nextDict[key]) {
          const cleaned = cleanSession(nextDict[key]);
          nextDict[key] = cleaned;
          nextPlan[key] = cleaned;
        }
      });
      Object.keys(nextPlan).forEach(key => {
        if ((key.startsWith('dia') || key.startsWith('sess-')) && nextPlan[key] && typeof nextPlan[key] === 'object' && !nextDict[key]) {
          const cleaned = cleanSession(nextPlan[key] as TrainingSession);
          nextDict[key] = cleaned;
          nextPlan[key] = cleaned;
        }
      });

      nextPlan.sessions = nextDict;
      return nextPlan as WeeklyPlan;
    });

    setWeeklyPlans(nextPlans);
    syncStateToCloudImmediately({ drills: updatedDrills, weeklyPlans: nextPlans });
    triggerToast(`🗑️ Exercici eliminat de la biblioteca.`);
  };

  // Weekly cycle multi-plan controllers
  const handleSelectWeeklyPlan = (planId: string) => {
    setSelectedWeeklyPlanId(planId);
  };

  const handleCreateWeeklyPlan = () => {
    const teamLabel = selectedTeam === 'senior' ? 'Sènior' : 'Júnior A';
    setNewPlanNameInput(`Planificació ${teamLabel} ${teamPlans.length + 1}`);
    setShowCreatePlanModal(true);
  };

  const confirmCreateWeeklyPlan = () => {
    const name = newPlanNameInput.trim();
    if (!name) return;
    const teamLabel = selectedTeam === 'senior' ? 'Sènior' : 'Júnior A';

    const newPlan: WeeklyPlan = {
      id: `plan-${selectedTeam}-${Date.now()}`,
      name,
      startDate: new Date().toISOString().substring(0, 10),
      team: selectedTeam,
      dia1: { id: 'dia1', name: `Sessió 1: Dimarts Setmana 1 (${name})`, dayOfWeek: 'Martes', totalDuration: 0, drills: [], team: selectedTeam },
      dia2: { id: 'dia2', name: `Sessió 2: Dijous Setmana 1 (${name})`, dayOfWeek: 'Jueves', totalDuration: 0, drills: [], team: selectedTeam },
      dia3: { id: 'dia3', name: `Sessió 3: Dimarts Setmana 2 (${name})`, dayOfWeek: 'Martes', totalDuration: 0, drills: [], team: selectedTeam },
      dia4: { id: 'dia4', name: `Sessió 4: Dijous Setmana 2 (${name})`, dayOfWeek: 'Jueves', totalDuration: 0, drills: [], team: selectedTeam },
      dia5: { id: 'dia5', name: `Sessió 5: Dimarts Setmana 3 (${name})`, dayOfWeek: 'Martes', totalDuration: 0, drills: [], team: selectedTeam },
      dia6: { id: 'dia6', name: `Sessió 6: Dijous Setmana 3 (${name})`, dayOfWeek: 'Jueves', totalDuration: 0, drills: [], team: selectedTeam },
      dia7: { id: 'dia7', name: `Sessió 7: Dimarts Setmana 4 (${name})`, dayOfWeek: 'Martes', totalDuration: 0, drills: [], team: selectedTeam },
      dia8: { id: 'dia8', name: `Sessió 8: Dijous Setmana 4 (${name})`, dayOfWeek: 'Jueves', totalDuration: 0, drills: [], team: selectedTeam },
      dia9: { id: 'dia9', name: `Sessió 9: Dimarts Setmana 5 (${name})`, dayOfWeek: 'Martes', totalDuration: 0, drills: [], team: selectedTeam },
      dia10: { id: 'dia10', name: `Sessió 10: Dijous Setmana 5 (${name})`, dayOfWeek: 'Jueves', totalDuration: 0, drills: [], team: selectedTeam },
    };

    const updatedPlans = [...weeklyPlans, newPlan];
    setWeeklyPlans(updatedPlans);
    setSelectedWeeklyPlanId(newPlan.id);
    setShowCreatePlanModal(false);
    syncStateToCloudImmediately({ weeklyPlans: updatedPlans, selectedWeeklyPlanId: newPlan.id });
    triggerToast(`S'ha creat la planificació "${name}" per a l'equip ${teamLabel} amb èxit!`);
  };

  const handleDeleteWeeklyPlan = (planId: string) => {
    if (teamPlans.length <= 1) {
      triggerToast('Sempre has de tenir almenys una planificació activa per a aquest equip.');
      return;
    }
    const planToDelete = weeklyPlans.find(p => p.id === planId);
    if (!planToDelete) return;

    setPlanIdToDelete(planId);
  };

  const confirmDeleteWeeklyPlan = () => {
    if (!planIdToDelete) return;
    const planToDelete = weeklyPlans.find(p => p.id === planIdToDelete);
    if (planToDelete) {
      const remainingPlans = weeklyPlans.filter(p => p.id !== planIdToDelete);
      const remainingTeamPlans = remainingPlans.filter(p => selectedTeam === 'senior' ? p.team === 'senior' : p.team !== 'senior');
      let newSelectedId = selectedWeeklyPlanId;
      if (selectedWeeklyPlanId === planIdToDelete) {
        newSelectedId = remainingTeamPlans.length > 0 ? remainingTeamPlans[0].id : (remainingPlans[0]?.id || 'plan-default');
        setSelectedWeeklyPlanId(newSelectedId);
      }
      setWeeklyPlans(remainingPlans);
      syncStateToCloudImmediately({ weeklyPlans: remainingPlans, selectedWeeklyPlanId: newSelectedId });
      triggerToast(`Planificació "${planToDelete.name}" eliminada correctament.`);
    }
    setPlanIdToDelete(null);
  };

  // Plan scheduler callbacks
  const handleUpdateSession = (updatedSession: TrainingSession) => {
    setSessions(prev => ({
      ...prev,
      [updatedSession.id]: updatedSession
    }));
  };

  const handleDuplicateSession = (sourceSessionId: string, targetSessionId: string) => {
    const existingTarget = sessions[targetSessionId];
    const targetName = existingTarget?.name ? existingTarget.name.split(':')[0] : formatSessionShortBadge(targetSessionId);

    setSessions(prev => {
      const sourceSession = prev[sourceSessionId];
      const targetSession = prev[targetSessionId];
      if (!sourceSession || !targetSession) return prev;

      // Retain target prefix structural details while copying source content topic
      let sourceTopic = "Còpia";
      const parts = sourceSession.name.split(' - ');
      if (parts.length > 1) {
        sourceTopic = parts[1];
      }

      const targetPrefix = targetSession.name.split(' - ')[0];
      const newName = `${targetPrefix} - ${sourceTopic}`;

      const duplicatedSession: TrainingSession = {
        ...targetSession,
        name: newName,
        totalDuration: sourceSession.totalDuration,
        drills: sourceSession.drills.map(d => ({ ...d }))
      };

      return {
        ...prev,
        [targetSessionId]: duplicatedSession
      };
    });

    // Automatically navigate/select target session to give visual feedback
    userSelectedSessionRef.current = true;
    setSelectedSessionId(targetSessionId);
    triggerToast(`🔄 Sessió duplicada correctament a ${targetName}!`);
  };

  const handleDeleteSession = (sessionId: string) => {
    const nextSelectedId = selectedSessionId === sessionId ? 'dia1' : selectedSessionId;
    setWeeklyPlans(prevPlans => {
      const updated = prevPlans.map(plan => {
        if (plan.id === activePlan.id || plan.id === selectedWeeklyPlanId) {
          const nextPlan: any = { ...plan };
          const nextDict: Record<string, any> = { ...(nextPlan.sessions || {}) };
          const baseNum = sessionId.startsWith('dia') ? parseInt(sessionId.replace('dia', ''), 10) : NaN;
          if (!isNaN(baseNum) && baseNum <= 15) {
            const clearedStub: TrainingSession = {
              id: sessionId,
              name: (nextDict[sessionId]?.name || nextPlan[sessionId]?.name || `Sessió ${baseNum}`),
              dayOfWeek: (nextDict[sessionId]?.dayOfWeek || nextPlan[sessionId]?.dayOfWeek || 'Entrenament'),
              scheduledTime: undefined,
              drills: [],
              totalDuration: 0,
              team: nextPlan.team || selectedTeam
            };
            nextDict[sessionId] = clearedStub;
            nextPlan[sessionId] = clearedStub;
          } else {
            delete nextDict[sessionId];
            delete nextPlan[sessionId];
          }
          nextPlan.sessions = nextDict;
          return nextPlan;
        }
        return plan;
      });

      lastLocalModificationTimestamp.current = Date.now();
      try {
        const nowIso = new Date().toISOString();
        lastLocalModifiedIsoRef.current = nowIso;
        const normalized = buildNormalizedState({
          weeklyPlans: updated,
          selectedSessionId: nextSelectedId
        });
        latestStateRef.current = normalized;
        lastSavedDataJsonRef.current = JSON.stringify(normalized);
        const stateStr = JSON.stringify({ ...normalized, updatedAt: nowIso });
        localStorage.setItem(LOCAL_STORAGE_KEY, stateStr);
        if (countTotalDrillsInWeeklyPlans(updated) > 0) {
          localStorage.setItem('basket_planner_permanent_backup', stateStr);
        }
        if (syncCode) {
          saveToCloud(syncCode, normalized).then(savedTime => {
            setLastSynced(new Date(savedTime));
            lastSavedTimeStrRef.current = savedTime;
            setSyncError(null);
          }).catch(err => {
            lastSavedDataJsonRef.current = null;
            setSyncError(err?.message || String(err));
          });
        }
      } catch (e) {}

      return updated;
    });

    if (selectedSessionId === sessionId) {
      userSelectedSessionRef.current = true;
      setSelectedSessionId('dia1');
    }
    triggerToast('🗑️ Sessió eliminada de la planificació.');
  };

  const handleCreateSessionOnDate = (dateStr: string, customTitle?: string, templateDrills?: any[], time?: string): TrainingSession => {
    const allKnownKeys = new Set<string>(Object.keys(sessions));
    (latestStateRef.current.weeklyPlans || weeklyPlans || []).forEach(p => {
      if (p.sessions) Object.keys(p.sessions).forEach(k => allKnownKeys.add(k));
      Object.keys(p).forEach(k => {
        if (k.startsWith('dia')) allKnownKeys.add(k);
      });
    });
    if (activePlan?.sessions) {
      Object.keys(activePlan.sessions).forEach(k => allKnownKeys.add(k));
    }
    if (activePlan) {
      Object.keys(activePlan).forEach(k => {
        if (k.startsWith('dia')) allKnownKeys.add(k);
      });
    }

    const existingNums = Array.from(allKnownKeys)
      .map(k => {
        const match = k.match(/dia(\d+)/);
        return match ? parseInt(match[1], 10) : 0;
      })
      .filter(n => !isNaN(n));
    const nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;
    const newId = `dia${nextNum}`;
    const dateLabel = formatDateToCa(dateStr);
    const dateObj = new Date(dateStr + 'T12:00:00');
    const isWednesday = dateObj.getDay() === 3;
    const defaultTime = time || (selectedTeam === 'senior' ? '21:00' : (isWednesday ? '20:00' : '19:30'));
    const defaultDuration = (selectedTeam !== 'senior' && isWednesday) ? 60 : 75;
    const title = customTitle || (isWednesday && selectedTeam !== 'senior'
      ? `Sessió ${nextNum}: ${dateLabel} - Entrenament Dimecres (20:00 - 21:00)`
      : `Sessió ${nextNum}: ${dateLabel} (${selectedTeam === 'senior' ? 'Sènior' : 'Júnior A'})`);

    const newSession: TrainingSession = {
      id: newId,
      name: title,
      dayOfWeek: dateLabel.split(' ')[0] || 'Entrenament',
      scheduledTime: `${dateStr}T${defaultTime}`,
      totalDuration: templateDrills && templateDrills.length > 0
        ? templateDrills.reduce((acc: number, d: any) => acc + (d.duration || 10), 0)
        : defaultDuration,
      drills: templateDrills && templateDrills.length > 0 ? templateDrills : [],
      team: selectedTeam
    };

    setSessions(prev => ({
      ...prev,
      [newId]: newSession
    }));
    userSelectedSessionRef.current = true;
    setSelectedSessionId(newId);
    triggerToast(`🏀 Sessió S${nextNum} creada pel ${dateLabel}!`);
    return newSession;
  };

  const handleUnscheduleSession = (sessionId: string) => {
    const current = sessions[sessionId];
    if (current) {
      handleUpdateSession({
        ...current,
        scheduledTime: undefined
      });
      triggerToast(`📅 Sessió ${sessionId.toUpperCase()} desprogramada.`);
    }
  };

  const handleAutoGenerateMonthSessions = (monthDef: SeasonMonthDef) => {
    const monthDays = getMonthCalendarDays(monthDef.year, monthDef.monthIndex);
    // Training day indices: 0=Dil, 1=Dim, 2=Dmc, 3=Dij, 4=Div, 5=Dis, 6=Diu
    // Sènior: Dimarts (1) i Dijous (3) a les 21:00
    // Júnior A: Dimarts (1) i Dijous (3) a les 19:30, i tots els Dimecres (2) de 20:00 a 21:00
    const trainingDayIndices = selectedTeam === 'senior' ? [1, 3] : [1, 2, 3];

    const currentSessions = { ...sessions };
    const existingNums = Object.keys(currentSessions)
      .map(k => {
        const match = k.match(/dia(\d+)/);
        return match ? parseInt(match[1], 10) : 0;
      })
      .filter(n => !isNaN(n));
    let nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;

    let createdCount = 0;
    const newSessionsMap: Record<string, TrainingSession> = {};

    monthDays.filter(d => d.isCurrentMonth).forEach(d => {
      if (trainingDayIndices.includes(d.dayOfWeekIndex)) {
        // Check if there is already a session on this date
        const hasSession = (Object.values(currentSessions) as (TrainingSession | undefined)[]).some(s => s?.scheduledTime && s.scheduledTime.startsWith(d.dateStr));
        if (!hasSession) {
          const newId = `dia${nextNum}`;
          const dateLabel = formatDateToCa(d.dateStr);
          const isWednesday = d.dayOfWeekIndex === 2;
          const sessionTime = selectedTeam === 'senior' ? '21:00' : (isWednesday ? '20:00' : '19:30');
          const sessionDuration = (selectedTeam !== 'senior' && isWednesday) ? 60 : 75;
          const sessionTitle = isWednesday && selectedTeam !== 'senior'
            ? `Sessió ${nextNum}: ${dateLabel} - Entrenament Dimecres (20:00 - 21:00)`
            : `Sessió ${nextNum}: ${dateLabel} (${selectedTeam === 'senior' ? 'Sènior' : 'Júnior A'})`;

          const newSession: TrainingSession = {
            id: newId,
            name: sessionTitle,
            dayOfWeek: dateLabel.split(' ')[0] || 'Entrenament',
            scheduledTime: `${d.dateStr}T${sessionTime}`,
            totalDuration: sessionDuration,
            drills: [],
            team: selectedTeam
          };
          newSessionsMap[newId] = newSession;
          currentSessions[newId] = newSession;
          nextNum++;
          createdCount++;
        }
      }
    });

    if (createdCount === 0) {
      triggerToast(`ℹ️ Ja estan totes les sessions programades per a ${monthDef.name}.`);
      return;
    }

    setSessions(prev => ({
      ...prev,
      ...newSessionsMap
    }));

    const firstCreatedId = Object.keys(newSessionsMap)[0];
    if (firstCreatedId) {
      userSelectedSessionRef.current = true;
      setSelectedSessionId(firstCreatedId);
    }
    triggerToast(`🏀 S'han programat ${createdCount} entrenaments per a ${monthDef.name}!`);
  };

  // Back up configuration package via local json download
  const handleExportJson = () => {
    try {
      const fullState = buildNormalizedState();
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(fullState, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `planificacion_basket_${selectedTeam}_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      triggerToast('📥 S’ha descarregat la còpia de seguretat completa al teu dispositiu!');
    } catch (e) {
      triggerToast('Error en exportar el fitxer d’entrenament.');
    }
  };

  // Upload and restore full configuration package safely
  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      fileReader.readAsText(file, "UTF-8");
      fileReader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (!parsed || (!parsed.drills && !parsed.sessions && !parsed.weeklyPlans)) {
            triggerToast('⚠️ El fitxer escollit no té el format de planificació correcte.');
            return;
          }

          // 1. Process and merge drills safely (allowing imported drills back from deletion)
          let mergedDrills = [...drills];
          if (parsed.drills && Array.isArray(parsed.drills)) {
            const deletedSet = getDeletedDrillIds();
            parsed.drills.forEach((d: Drill) => {
              if (d && d.id) deletedSet.delete(d.id);
            });
            saveDeletedDrillIds(deletedSet);

            const drillMap = new Map<string, Drill>();
            // Base library
            drills.forEach(d => { if (d && d.id) drillMap.set(d.id, d); });
            // Imported drills (preserves user-created exercises)
            parsed.drills.forEach((d: Drill) => { if (d && d.id) drillMap.set(d.id, d); });
            mergedDrills = Array.from(drillMap.values());
            setDrills(mergedDrills);
          }

          // 2. Process weeklyPlans
          let importedPlans = weeklyPlans;
          if (parsed.weeklyPlans && Array.isArray(parsed.weeklyPlans) && parsed.weeklyPlans.length > 0) {
            importedPlans = ensureAllTeamsPresent(parsed.weeklyPlans.map(sanitizeWeeklyPlan));
            setWeeklyPlans(importedPlans);
          } else if (parsed.sessions && typeof parsed.sessions === 'object') {
            setSessions(parsed.sessions);
          }

          // 3. Team selection & plan selection
          const targetTeam: TeamType = parsed.selectedTeam || (importedPlans[0]?.team ?? selectedTeam);
          setSelectedTeam(targetTeam);

          const matchingTeamPlans = importedPlans.filter(p => targetTeam === 'senior' ? p.team === 'senior' : p.team !== 'senior');
          const targetPlanId = parsed.selectedWeeklyPlanId && importedPlans.some(p => p.id === parsed.selectedWeeklyPlanId)
            ? parsed.selectedWeeklyPlanId
            : (matchingTeamPlans[0]?.id || importedPlans[0]?.id || 'plan-default');
          setSelectedWeeklyPlanId(targetPlanId);

          // 4. Other state fields
          const importedProfile = parsed.coachProfile ? normalizeCoachProfile(parsed.coachProfile) : coachProfile;
          if (parsed.players && Array.isArray(parsed.players) && parsed.players.length > 0) {
            setPlayers(parsed.players);
          }
          if (parsed.sessionTemplates && Array.isArray(parsed.sessionTemplates)) {
            setSessionTemplates(parsed.sessionTemplates);
          }
          if (parsed.baremosConfig && Array.isArray(parsed.baremosConfig) && parsed.baremosConfig.length > 0) {
            setBaremosConfig(parsed.baremosConfig);
          }
          if (parsed.coachProfile) {
            setCoachProfile(importedProfile);
          }
          if (parsed.favoriteDrillIds && Array.isArray(parsed.favoriteDrillIds)) {
            setFavoriteDrillIds(parsed.favoriteDrillIds);
          }
          if (parsed.completions && Array.isArray(parsed.completions)) {
            setCompletions(parsed.completions);
          }

          // 5. Select active session (prioritize parsed selection or sync to today's date)
          const effectivePlan = importedPlans.find(p => p.id === targetPlanId) || matchingTeamPlans[0] || importedPlans[0];
          const planSessionsMap: Record<string, TrainingSession> = {};
          if (effectivePlan) {
            const allPlanSess = { ...(effectivePlan.sessions || {}), ...effectivePlan };
            Object.entries(allPlanSess).forEach(([k, v]) => {
              if (v && typeof v === 'object' && ('drills' in (v as any) || 'name' in (v as any))) {
                planSessionsMap[k] = v as TrainingSession;
              }
            });
          }
          const targetSessionId = parsed.selectedSessionId || findSessionForTodayOrClosest(planSessionsMap);
          userSelectedSessionRef.current = true;
          setSelectedSessionId(targetSessionId);

          // 6. Synchronous state update & snapshot persistence
          const nowIso = new Date().toISOString();
          const fullImportedState = {
            drills: mergedDrills,
            weeklyPlans: importedPlans,
            selectedTeam: targetTeam,
            selectedWeeklyPlanId: targetPlanId,
            selectedSessionId: targetSessionId,
            completions: parsed.completions || completions,
            favoriteDrillIds: parsed.favoriteDrillIds || favoriteDrillIds,
            coachProfile: importedProfile,
            players: (parsed.players && parsed.players.length > 0) ? parsed.players : players,
            sessionTemplates: parsed.sessionTemplates || sessionTemplates,
            baremosConfig: parsed.baremosConfig || baremosConfig,
            updatedAt: nowIso
          };

          latestStateRef.current = fullImportedState;
          lastLocalModificationTimestamp.current = Date.now();
          lastSavedTimeStrRef.current = nowIso;
          lastSavedDataJsonRef.current = JSON.stringify(fullImportedState);

          try {
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(fullImportedState));
            localStorage.setItem('basket_planner_permanent_backup', JSON.stringify(fullImportedState));
          } catch (e) {}

          // 7. Synchronize to cloud immediately
          if (syncCode) {
            setIsSyncing(true);
            saveToCloud(syncCode, fullImportedState)
              .then(savedTime => {
                setLastSynced(new Date(savedTime));
                lastSavedTimeStrRef.current = savedTime;
              })
              .catch(err => console.warn('Instant cloud save after import failed:', err))
              .finally(() => setIsSyncing(false));
          }

          triggerToast(`✅ S'ha restaurat la planificació (${mergedDrills.length} exercicis, ${importedPlans.length} plans)!`);
        } catch (error) {
          console.error('Import JSON error:', error);
          triggerToast('💥 Error de lectura o descodificació del fitxer JSON.');
        } finally {
          e.target.value = '';
        }
      };
    }
  };

  // Helper calculation details
  const activeSession = sessions[selectedSessionId] || sessions['dia1'] || { id: 'dia1', name: 'Sessió de Recuperació', dayOfWeek: 'Martes', totalDuration: 75, drills: [] };
  const timeScheduledObj = (activeSession.drills || []).reduce((acc, d) => acc + d.duration, 0);

  return (
    <div id="app-workspace" className="min-h-screen bg-slate-150 text-slate-900 font-sans flex flex-col antialiased">
      
      {/* MOBILE VIEW REDIRECT BANNER */}
      {!isSharedMobile && activeView !== 'mobile' && (
        <div id="mobile-redirect-banner" className="bg-gradient-to-r from-orange-500 to-amber-500 text-white px-4 py-2 text-center text-xs font-bold flex items-center justify-center gap-2 md:hidden shrink-0 shadow-sm relative z-50">
          <span>📱 Estàs fent servir un mòbil?</span>
          <button
            type="button"
            onClick={() => setActiveView('mobile')}
            className="bg-white text-orange-600 px-3 py-1 rounded-lg font-black uppercase text-[10px] shadow-sm tracking-wider hover:bg-orange-50 transition active:scale-95 cursor-pointer"
          >
            Obrir Modo Pista
          </button>
        </div>
      )}
      
      {/* GLOBAL GEOMETRIC BALANCE HEADER */}
      {!isSharedMobile && (
        <header id="global-header" className={`${activeView === 'mobile' ? 'hidden md:flex' : 'flex'} flex-col md:flex-row md:h-16 bg-white border-b border-slate-200 justify-between px-3.5 md:px-8 py-2.5 md:py-0 shrink-0 relative z-10 select-none gap-2.5 md:gap-0 md:items-center`}>
          
          {/* Row 1: Logo, Brand Title, Team Switcher & Profile Avatar */}
          <div className="flex items-center justify-between w-full md:w-auto gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 md:w-11 md:h-11 rounded-xl overflow-hidden relative shadow-md border border-orange-500/40 group shrink-0 bg-slate-900">
                <img 
                  src={coachPinetyLogo} 
                  alt="Coach Pinety Logo" 
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition transform group-hover:scale-105" 
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-sm md:text-xl font-black tracking-tighter text-slate-900 leading-none truncate">COACH PINETY</h1>
                  <span className="bg-orange-500/10 text-orange-600 text-[9px] font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0">v1.2</span>
                </div>
                <p className="text-[10px] md:text-xs text-slate-500 uppercase tracking-widest font-bold mt-0.5 leading-none truncate">
                  {selectedTeam === 'senior' ? 'Sènior Masculí' : 'Júnior A Masculí'}
                </p>
              </div>
            </div>

            {/* Team Switcher Pills in Header */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                id="header-team-btn-junior"
                onClick={() => handleSelectTeam('junior_a')}
                className={`px-2.5 py-1 text-[11px] font-black uppercase tracking-wider rounded-md transition cursor-pointer flex items-center gap-1 ${
                  selectedTeam === 'junior_a'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
                title="Canviar a equip Júnior A"
              >
                <span>🏀 Júnior A</span>
              </button>
              <button
                type="button"
                id="header-team-btn-senior"
                onClick={() => handleSelectTeam('senior')}
                className={`px-2.5 py-1 text-[11px] font-black uppercase tracking-wider rounded-md transition cursor-pointer flex items-center gap-1 ${
                  selectedTeam === 'senior'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
                title="Canviar a equip Sènior"
              >
                <span>🏆 Sènior</span>
              </button>
            </div>

            {/* Mobile Coach Avatar */}
            <div className="flex md:hidden items-center shrink-0">
              <button
                type="button"
                id="btn-coach-profile-avatar-mobile"
                onClick={() => setShowProfileModal(true)}
                className="relative cursor-pointer focus:outline-none"
                title="Editar Perfil d'Entrenador"
              >
                <img
                  src={coachProfile.avatar}
                  alt="Coach Profile Avatar"
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border-2 border-orange-500 shadow-xs"
                />
                <span className="absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
              </button>
            </div>
          </div>

          {/* Row 2 on Mobile (Action rows) / Inline controls on Desktop */}
          <div className="w-full md:w-auto pt-2 md:pt-0 border-t border-slate-150 md:border-none space-y-1.5 md:space-y-0">
            {/* Mobile action grid */}
            <div className="grid grid-cols-2 gap-1.5 md:hidden w-full">
              <button
                id="btn-header-junior-stats-mobile"
                onClick={() => setShowJuniorStatsModal(true)}
                title="Estadístiques Júnior A (App Connectada)"
                className="col-span-2 py-2 px-3 bg-gradient-to-r from-orange-600 via-amber-600 to-orange-600 hover:from-orange-500 hover:to-amber-500 active:scale-95 transition text-[11px] font-black rounded-md text-white flex items-center justify-center gap-1.5 uppercase tracking-wider shadow-sm cursor-pointer border border-orange-400/40"
              >
                <BarChart3 size={14} className="shrink-0 text-white" />
                <span className="truncate">📊 Estadístiques Júnior A (App Connectada)</span>
              </button>

              <button
                id="btn-header-sync-mobile"
                onClick={handleOpenSyncModal}
                title="Sincronització Núvol"
                className="py-1.5 px-2 bg-amber-500 hover:bg-amber-600 active:scale-95 transition text-[11px] font-extrabold rounded-md text-white flex items-center justify-center gap-1 uppercase tracking-wider shadow-xs cursor-pointer"
              >
                <Cloud size={13} className={`shrink-0 ${isSyncing ? "animate-pulse" : ""}`} />
                <span className="truncate">Núvol Sync</span>
              </button>

              <button
                id="btn-header-force-save-mobile"
                onClick={handleForceSaveSession}
                title="Grabar i desar immediatament en memòria i núvol"
                className="py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 transition text-[11px] font-black rounded-md text-white flex items-center justify-center gap-1 uppercase tracking-wider shadow-xs cursor-pointer"
              >
                <Save size={13} className="shrink-0" />
                <span className="truncate">Desar Sessió</span>
              </button>
            </div>

            {/* Mobile Row 2: Export / Import JSON Quick Backup Buttons */}
            <div className="grid grid-cols-2 gap-1.5 md:hidden w-full">
              <button
                id="btn-header-export-mobile"
                onClick={handleExportJson}
                title="Descarregar Còpia de Seguretat (JSON) al mòbil"
                className="py-1.5 px-2 bg-slate-800 hover:bg-slate-700 active:scale-95 transition text-[10px] font-bold rounded-md text-slate-100 flex items-center justify-center gap-1.5 uppercase tracking-wider shadow-xs cursor-pointer"
              >
                <Download size={12} className="text-orange-400 shrink-0" />
                <span className="truncate">Exportar JSON</span>
              </button>

              <label
                id="lbl-header-import-mobile"
                title="Restaurar Còpia de Seguretat (JSON) des del mòbil"
                className="py-1.5 px-2 bg-white border border-slate-300 hover:bg-slate-50 active:scale-95 transition text-[10px] font-bold rounded-md text-slate-800 flex items-center justify-center gap-1.5 uppercase tracking-wider shadow-xs cursor-pointer text-center"
              >
                <Upload size={12} className="text-orange-600 shrink-0" />
                <span className="truncate">Importar JSON</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportJson}
                  className="hidden"
                />
              </label>
            </div>

            {/* Desktop Action Row */}
            <div className="hidden md:flex items-center gap-2 md:gap-3">
              <button
                id="btn-header-junior-stats"
                onClick={() => setShowJuniorStatsModal(true)}
                title="Estadístiques i Box-Score Júnior A de l'aplicació connectada"
                className="py-1.5 md:py-2 px-3.5 bg-gradient-to-r from-orange-600 via-amber-600 to-orange-600 hover:from-orange-500 hover:to-amber-500 active:scale-95 transition text-xs font-black rounded-md text-white flex items-center gap-1.5 shadow-sm cursor-pointer uppercase tracking-wider border border-orange-400/40"
              >
                <BarChart3 size={14} className="text-white shrink-0" />
                <span>Estadístiques Júnior A 📊</span>
              </button>

              <span className="text-[11px] font-bold text-orange-600 uppercase tracking-wider bg-orange-50 px-2.5 py-1 rounded-sm">
                Temporada 26/27
              </span>
              <span className="bg-slate-100 px-3 py-1 rounded-full text-xs text-slate-600 font-medium">
                Sessió de Pista
              </span>

              <button
                id="btn-header-sync"
                onClick={handleOpenSyncModal}
                title="Sincronització automàtica Firestore"
                className="py-1.5 md:py-2 px-3.5 bg-amber-500 hover:bg-amber-600 active:scale-95 transition text-xs font-bold rounded-md text-white flex items-center gap-1.5 shadow-sm cursor-pointer uppercase tracking-wider"
              >
                <Cloud size={13} className={isSyncing ? "animate-pulse" : ""} />
                <span>Núvol Sync</span>
              </button>

              <button
                id="btn-header-force-save"
                onClick={handleForceSaveSession}
                title="Grabar i desar immediatament en memòria i núvol"
                className="py-1.5 md:py-2 px-3.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 transition text-xs font-black rounded-md text-white flex items-center gap-1.5 shadow-sm cursor-pointer uppercase tracking-wider"
              >
                <Save size={13} />
                <span>Desar Sessió</span>
              </button>

              <button
                id="btn-header-export"
                onClick={handleExportJson}
                title="Descarregar còpia del pla"
                className="p-1.5 md:p-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-md text-slate-600 hover:text-slate-900 cursor-pointer active:scale-95 transition shadow-xs"
              >
                <Download size={14} />
              </button>

              <label
                id="lbl-header-import-file"
                title="Pujar fitxer de planificació desat"
                className="p-1.5 md:p-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-md text-slate-600 hover:text-slate-950 cursor-pointer active:scale-95 transition shadow-xs"
              >
                <Upload size={14} />
                <input
                  id="file-import-input"
                  type="file"
                  accept=".json"
                  onChange={handleImportJson}
                  className="hidden"
                />
              </label>

              {/* User Profile Custom Avatar */}
              <div className="flex items-center gap-2 border-l border-slate-200 pl-2.5 md:pl-3.5">
                <button
                  type="button"
                  id="btn-coach-profile-avatar"
                  onClick={() => setShowProfileModal(true)}
                  className="relative group cursor-pointer focus:outline-none"
                  title="Editar Perfil d'Entrenador"
                >
                  <img
                    src={coachProfile.avatar}
                    alt="Coach Profile Avatar"
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover border-2 border-orange-500/80 shadow-xs hover:border-orange-600 transition duration-200"
                  />
                  <span className="absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  
                  {/* Profile dropdown tooltip on hover */}
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-md shadow-lg py-2 px-3 hidden group-hover:block transition duration-250 z-50 text-left">
                    <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Entrenador Actiu</p>
                    <p className="text-xs font-bold text-slate-800 mt-0.5 truncate" title={coachProfile.email}>{coachProfile.name}</p>
                    <p className="text-[9px] font-medium text-slate-500 mt-0.5 truncate">{coachProfile.email}</p>
                    <div className="border-t border-slate-100 my-1.5" />
                    <p className="text-[9px] font-black text-orange-600 uppercase tracking-widest bg-orange-50 px-1.5 py-0.5 rounded text-center mb-1">{coachProfile.level}</p>
                    <p className="text-[9px] text-center text-slate-400 hover:text-orange-500 transition font-bold uppercase tracking-wider mt-1">Prem per editar ✎</p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* QUICK SUB-INFOBANNER EXPLAINING COACH CONTROLS FOR FCBQ NIVEL A */}
      {!isSharedMobile && (
        <div id="sub-info-belt" className="bg-slate-50 border-b border-slate-200 py-2.5 px-6 md:px-8 shrink-0 text-xs hidden md:block">
          <div className="max-w-7xl mx-auto flex items-center justify-between text-slate-500 font-medium">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></span>
              <span>Microcicle d'Entrenament Real de <strong>75 minuts (1h 15m)</strong> adaptat a competició Nivel A</span>
            </span>
            <span className="text-[10px] font-mono text-slate-400 font-semibold uppercase tracking-wider">Pista Interactiva • Canvis Autodesats</span>
          </div>
        </div>
      )}

      {/* MAIN LAYOUT PAGE CONTENT VIEWPORT */}
      <main id="main-content-area" className={`flex-1 ${isSharedMobile || activeView === 'mobile' ? 'p-0 md:px-8 md:py-6 max-w-md md:max-w-7xl' : 'max-w-7xl px-4 py-6 md:px-8'} w-full mx-auto relative`}>
        
        {/* TAB WORKSPACE SEPARATION (planner, library database, mobile view slider) */}
        {!isSharedMobile && (
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 border-b border-slate-200 pb-4 mb-4">
            
            {/* Visual Tabs selector - Beautifully aligned squared geometric grid on mobile */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 p-1.5 bg-slate-200/60 rounded-lg select-none w-full sm:w-auto">
              <button
                id="tab-planner"
                onClick={() => setActiveView('planner')}
                className={`flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 rounded-md text-xs font-bold uppercase tracking-wider transition-all duration-150 cursor-pointer ${
                  activeView === 'planner' 
                    ? 'bg-white text-slate-900 shadow-xs border-b-2 border-orange-500' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Calendar size={14} className={activeView === 'planner' ? 'text-orange-500' : 'text-slate-500'} />
                <span className="truncate">Planificar</span>
              </button>

              <button
                id="tab-database"
                onClick={() => setActiveView('database')}
                className={`flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 rounded-md text-xs font-bold uppercase tracking-wider transition-all duration-150 cursor-pointer ${
                  activeView === 'database' 
                    ? 'bg-white text-slate-900 shadow-xs border-b-2 border-orange-500' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <BookOpen size={14} className={activeView === 'database' ? 'text-orange-500' : 'text-slate-500'} />
                <span className="truncate">Biblioteca</span>
              </button>

              <button
                id="tab-creator"
                onClick={() => {
                  setEditingDrill(null);
                  setActiveView('creator');
                }}
                className={`flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 rounded-md text-xs font-bold uppercase tracking-wider transition-all duration-150 cursor-pointer ${
                  activeView === 'creator' 
                    ? 'bg-white text-slate-900 shadow-xs border-b-2 border-orange-500' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Sparkles size={14} className={activeView === 'creator' ? 'text-orange-500' : 'text-slate-500'} />
                <span className="truncate">Creador</span>
              </button>

              <button
                id="tab-court-mode"
                onClick={() => setActiveView('mobile')}
                className={`flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 rounded-md text-xs font-black uppercase tracking-wider transition-all duration-150 cursor-pointer ${
                  activeView === 'mobile' 
                    ? 'bg-white text-slate-900 shadow-xs border-b-2 border-orange-500' 
                    : 'text-orange-600 hover:text-orange-850 hover:bg-orange-50'
                }`}
              >
                <Smartphone size={14} className="text-orange-500 animate-bounce" />
                <span className="truncate">Modo Pista</span>
              </button>

              <button
                id="tab-junior-stats"
                onClick={() => setShowJuniorStatsModal(true)}
                className="flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 rounded-md text-xs font-black uppercase tracking-wider transition-all duration-150 cursor-pointer text-amber-900 bg-amber-50 hover:bg-amber-100/90 border border-amber-300/80 shadow-2xs"
                title="Estadístiques i Box-Score Júnior A de l'aplicació connectada"
              >
                <BarChart3 size={14} className="text-amber-600 shrink-0" />
                <span className="truncate">Estadístiques Júnior A</span>
              </button>
            </div>

          </div>
        )}

        {/* WORKSPACE TAB RENDERING */}
        {activeView === 'planner' ? (
          <div className="space-y-6">
            
            {/* UNIFIED CALENDARI DE LA TEMPORADA & SESSIÓ ACTIVA CARD */}
            <div className="bg-white border border-slate-200 rounded-lg p-3.5 sm:p-4 shadow-xs space-y-3.5">
              
              {/* Header Row */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-150">
                <div className="flex items-center gap-2.5">
                  <div className="bg-orange-500/10 text-orange-600 p-2 rounded-lg flex items-center justify-center shrink-0">
                    <Calendar size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900">
                        Calendari de la Temporada & Sessió Activa
                      </h2>
                      <span className="text-[9px] font-mono font-black text-orange-600 bg-orange-50 border border-orange-200/80 px-2 py-0.5 rounded">
                        FCBQ STANDARD
                      </span>
                      <span className="text-[9px] font-mono font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                        SETEMBRE 2026 - JUNY 2027 (10 MESOS)
                      </span>
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5">
                      Planificació integral de sessions d'entrenament i partits de tota la temporada
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start lg:self-auto shrink-0 flex-wrap">
                  <button
                    type="button"
                    id="btn-calendar-junior-stats"
                    onClick={() => setShowJuniorStatsModal(true)}
                    className="py-1.5 px-3 bg-gradient-to-r from-orange-600 via-amber-600 to-orange-600 hover:from-orange-500 hover:to-amber-500 active:scale-95 text-white font-black rounded-md text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer shadow-xs border border-orange-400/40"
                    title="Obrir Estadístiques de l'App del Júnior A"
                  >
                    <BarChart3 size={13} className="text-white" />
                    <span>Estadístiques Júnior A 📊</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingMatch(null);
                      setSelectedMatchDateStr(new Date().toLocaleDateString('ca-ES'));
                      setSelectedMatchDateIndex(Date.now() % 100000);
                      setShowMatchModal(true);
                    }}
                    className="py-1.5 px-3 bg-amber-500 hover:bg-amber-600 active:scale-95 text-white font-extrabold rounded-md text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                    title="Obrir anotacions de partit en directe o post-partit"
                  >
                    <NotebookPen size={13} />
                    <span>Anotacions de Partit 🏀</span>
                  </button>

                  <button
                    type="button"
                    id="btn-calendar-roster"
                    onClick={() => setShowPlayerRosterModal(true)}
                    className="py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-extrabold rounded-md text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                    title="Gestionar plantilla de jugadors i barems"
                  >
                    <Users size={13} />
                    <span>Plantilla ({players.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsCalendarExpanded(!isCalendarExpanded)}
                    className="py-1.5 px-3 border border-slate-200 hover:bg-slate-50 rounded-md text-[10px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <span>{isCalendarExpanded ? "▲ Amagar Calendari" : "▼ Mostrar Calendari"}</span>
                  </button>
                </div>
              </div>

              {/* Integrated Active Session Selector Strip */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 bg-slate-50/90 border border-slate-200 p-2.5 rounded-lg">
                <div className="flex items-center gap-2 shrink-0 min-w-0 max-w-full">
                  <span className="text-[10px] uppercase font-mono font-black text-slate-500 px-1 select-none flex items-center gap-1 shrink-0">
                    <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></span>
                    Sessió Activa:
                  </span>
                  <span className="text-xs font-black text-orange-700 font-mono bg-orange-100/90 px-2.5 py-1 rounded border border-orange-200/80 shadow-2xs truncate">
                    {formatSessionShortBadge(selectedSessionId)} · {sessions[selectedSessionId]?.name || (selectedSessionId.match(/^dia(\d+)$/i) ? `Setm. ${Math.ceil(parseInt(selectedSessionId.replace('dia', ''), 10) / 2)}` : 'Sessió Especial')}
                  </span>
                </div>

                {/* Dynamic Session Switcher Buttons Strip */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto pt-1.5 sm:pt-0 border-t sm:border-t-0 border-slate-200/80">
                  {(Object.values(sessions) as TrainingSession[])
                    .sort((a, b) => {
                      if (a.scheduledTime && b.scheduledTime) {
                        return a.scheduledTime.localeCompare(b.scheduledTime);
                      }
                      if (a.scheduledTime && !b.scheduledTime) return -1;
                      if (!a.scheduledTime && b.scheduledTime) return 1;
                      const ma = a.id.match(/^dia(\d+)$/i);
                      const mb = b.id.match(/^dia(\d+)$/i);
                      if (ma && mb) return parseInt(ma[1], 10) - parseInt(mb[1], 10);
                      if (ma) return -1;
                      if (mb) return 1;
                      return a.id.localeCompare(b.id);
                    })
                    .map((itemSession) => {
                      const isScheduled = !!itemSession?.scheduledTime;
                      const isSelected = selectedSessionId === itemSession.id;
                      const sessBadge = formatSessionShortBadge(itemSession.id);
                      
                      let dateBadge = 'Pendent';
                      if (itemSession.scheduledTime) {
                        const dateOnly = itemSession.scheduledTime.split('T')[0];
                        const parts = dateOnly.split('-');
                        if (parts.length === 3) {
                          const mNames = ['Gen','Feb','Mar','Abr','Mai','Jun','Jul','Ago','Set','Oct','Nov','Des'];
                          dateBadge = `${parseInt(parts[2], 10)} ${mNames[parseInt(parts[1], 10) - 1]}`;
                        }
                      }

                      return (
                        <button
                          key={itemSession.id}
                          id={`btn-session-select-${itemSession.id}`}
                          onClick={() => {
                            userSelectedSessionRef.current = true;
                            setSelectedSessionId(itemSession.id);
                          }}
                          className={`px-2.5 py-1 rounded text-xs font-bold transition-all leading-tight shrink-0 text-center cursor-pointer ${
                            isSelected
                              ? 'bg-orange-500 text-white shadow-xs font-black ring-1 ring-orange-600'
                              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200/90'
                          }`}
                          title={`${itemSession.name} - ${isScheduled ? `Planificada pel ${itemSession.scheduledTime}` : 'Sense data programada'}`}
                        >
                          <div className="flex items-center justify-center gap-1">
                            <span>{sessBadge}</span>
                            {isScheduled && (
                              <span 
                                className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-emerald-200' : 'bg-emerald-500'}`} 
                                title="Sessió Planificada" 
                              />
                            )}
                          </div>
                          <div className={`text-[8px] font-mono tracking-tighter ${isSelected ? 'text-orange-100 font-medium' : isScheduled ? 'text-emerald-700 font-semibold' : 'text-slate-400'}`}>
                            {dateBadge}
                          </div>
                        </button>
                      );
                    })}

                  {/* Add New Session Button */}
                  <button
                    type="button"
                    onClick={() => {
                      const existingNums = Object.keys(sessions)
                        .map(k => {
                          const match = k.match(/dia(\d+)/);
                          return match ? parseInt(match[1], 10) : 0;
                        })
                        .filter(n => !isNaN(n));
                      const nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;
                      const newId = `dia${nextNum}`;
                      const newSess: TrainingSession = {
                        id: newId,
                        name: `Sessió ${nextNum}: Nova Sessió (${selectedTeam === 'senior' ? 'Sènior' : 'Júnior A'})`,
                        dayOfWeek: 'Entrenament',
                        totalDuration: 75,
                        drills: [],
                        team: selectedTeam
                      };
                      setSessions(prev => ({
                        ...prev,
                        [newId]: newSess
                      }));
                      userSelectedSessionRef.current = true;
                      setSelectedSessionId(newId);
                      triggerToast(`➕ Nova Sessió S${nextNum} afegida!`);
                    }}
                    className="px-2 py-1 bg-white hover:bg-orange-50 border border-dashed border-orange-300 hover:border-orange-500 text-orange-600 rounded text-xs font-black transition shrink-0 flex items-center gap-1 cursor-pointer"
                    title="Afegir nova sessió al banc de sessions"
                  >
                    <Plus size={12} />
                    <span>Nova</span>
                  </button>
                </div>
              </div>

              {/* EXPANDED FULL SEASON CALENDAR (SEPTEMBER TO JUNE) */}
              {isCalendarExpanded && (() => {
                const currentSeasonMonth = SEASON_MONTHS.find(m => m.key === selectedSeasonMonthKey) || SEASON_MONTHS[0];
                const currentMonthDays = getMonthCalendarDays(currentSeasonMonth.year, currentSeasonMonth.monthIndex);
                const currentMonthIndexInSeason = SEASON_MONTHS.findIndex(m => m.key === currentSeasonMonth.key);

                // Helper to find session on a date
                const findSessionForDate = (dateStr: string): TrainingSession | undefined => {
                  for (const sess of Object.values(sessions) as (TrainingSession | undefined)[]) {
                    if (sess?.scheduledTime && sess.scheduledTime.startsWith(dateStr)) {
                      return sess;
                    }
                  }
                  return undefined;
                };

                // Helper to find match annotation on a date
                const findMatchForDate = (dateStr: string): MatchAnnotation | undefined => {
                  if (!activePlan?.matchAnnotations) return undefined;
                  const annMap = activePlan.matchAnnotations as Record<string, MatchAnnotation | undefined>;
                  if (annMap[dateStr]) {
                    return annMap[dateStr];
                  }
                  for (const [key, ann] of Object.entries(annMap)) {
                    if (!ann) continue;
                    if (ann.matchDate && (ann.matchDate === dateStr || ann.matchDate === formatDateCaInput(dateStr))) {
                      return ann;
                    }
                    if (LEGACY_MATCH_INDEX_DATES[key] === dateStr) {
                      return ann;
                    }
                  }
                  return undefined;
                };

                // Calculate summary counts for current month
                const monthSessionCount = currentMonthDays.filter(d => d.isCurrentMonth && !!findSessionForDate(d.dateStr)).length;
                const monthMatchCount = currentMonthDays.filter(d => d.isCurrentMonth && !!findMatchForDate(d.dateStr)).length;

                return (
                  <div className="pt-3 border-t border-slate-100 space-y-3.5 animate-in fade-in duration-200">
                    
                    {/* Season Month Tabs & View Switcher */}
                    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 bg-slate-100/70 p-2 rounded-lg border border-slate-200">
                      
                      {/* 10 Season Month Navigation Strip (Setembre a Juny) */}
                      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
                        <button
                          type="button"
                          disabled={currentMonthIndexInSeason === 0}
                          onClick={() => {
                            if (currentMonthIndexInSeason > 0) {
                              setSelectedSeasonMonthKey(SEASON_MONTHS[currentMonthIndexInSeason - 1].key);
                            }
                          }}
                          className={`p-1.5 rounded text-slate-600 hover:bg-white hover:text-slate-900 border border-transparent hover:border-slate-200 transition ${
                            currentMonthIndexInSeason === 0 ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'
                          }`}
                          title="Mes anterior"
                        >
                          <ChevronLeft size={16} />
                        </button>

                        {SEASON_MONTHS.map((m) => {
                          const isActive = m.key === selectedSeasonMonthKey;
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => {
                                setSelectedSeasonMonthKey(m.key);
                                setCalendarViewMode('month');
                              }}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                                isActive
                                  ? 'bg-orange-500 text-white font-black shadow-xs ring-1 ring-orange-600'
                                  : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200/90'
                              }`}
                            >
                              <span>{m.shortName}</span>
                              <span className={`text-[8px] font-mono px-1 rounded ${isActive ? 'bg-orange-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                                {m.year === 2026 ? "'26" : "'27"}
                              </span>
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          disabled={currentMonthIndexInSeason === SEASON_MONTHS.length - 1}
                          onClick={() => {
                            if (currentMonthIndexInSeason < SEASON_MONTHS.length - 1) {
                              setSelectedSeasonMonthKey(SEASON_MONTHS[currentMonthIndexInSeason + 1].key);
                            }
                          }}
                          className={`p-1.5 rounded text-slate-600 hover:bg-white hover:text-slate-900 border border-transparent hover:border-slate-200 transition ${
                            currentMonthIndexInSeason === SEASON_MONTHS.length - 1 ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'
                          }`}
                          title="Mes següent"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>

                      {/* View Mode Toggle: Vista Mensual vs Temporada Completa */}
                      <div className="flex items-center gap-1 self-end md:self-auto shrink-0 bg-white p-0.5 rounded-md border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setCalendarViewMode('month')}
                          className={`px-2 py-1 rounded text-[10px] font-extrabold transition cursor-pointer flex items-center gap-1 ${
                            calendarViewMode === 'month'
                              ? 'bg-slate-900 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Calendar size={12} />
                          <span>Vista Mensual</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCalendarViewMode('season')}
                          className={`px-2 py-1 rounded text-[10px] font-extrabold transition cursor-pointer flex items-center gap-1 ${
                            calendarViewMode === 'season'
                              ? 'bg-slate-900 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <CalendarDays size={12} />
                          <span>Temporada Completa (Set - Jun)</span>
                        </button>
                      </div>
                    </div>

                    {calendarViewMode === 'month' ? (
                      /* MONTHLY CALENDAR DETAIL VIEW */
                      <div className="space-y-2">
                        {/* Month Subheader Banner */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 px-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-slate-900 uppercase tracking-tight">
                              🏀 {currentSeasonMonth.name}
                            </span>
                            <span className="text-[10px] font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded">
                              {currentSeasonMonth.term}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAutoGenerateMonthSessions(currentSeasonMonth)}
                              className="py-1 px-2.5 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-extrabold rounded-md text-[10px] uppercase tracking-wider flex items-center gap-1 transition cursor-pointer shadow-xs"
                              title={`Generar automàticament sessions per a ${currentSeasonMonth.name} (${selectedTeam === 'senior' ? 'Dimarts i Dijous a les 21:00' : 'Dimarts i Dijous a les 19:30, Dimecres de 20:00 a 21:00'})`}
                            >
                              <Sparkles size={12} />
                              <span>Auto-planificar Mes ⚡</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const todayKey = getTodayMonthKey();
                                if (SEASON_MONTHS.some(m => m.key === todayKey)) {
                                  setSelectedSeasonMonthKey(todayKey);
                                }
                                const todaySessId = findSessionForTodayOrClosest(sessions);
                                if (todaySessId) {
                                  userSelectedSessionRef.current = true;
                                  setSelectedSessionId(todaySessId);
                                }
                                triggerToast('📅 Calendari i sessió centrats al dia d’avui!');
                              }}
                              className="py-1 px-2.5 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-extrabold rounded-md text-[10px] uppercase tracking-wider flex items-center gap-1 transition cursor-pointer shadow-xs"
                              title="Sincronitzar el calendari i sessió al dia d’avui"
                            >
                              <Clock size={12} className="text-orange-400" />
                              <span>Anar a Avui 📍</span>
                            </button>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500">
                            <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200 font-bold text-slate-700">
                              {monthSessionCount} Sessions Programades
                            </span>
                            <span className="bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-bold text-amber-800">
                              {monthMatchCount} Partits Anotats
                            </span>
                          </div>
                        </div>

                        <p className="text-[9.5px] text-slate-500 font-medium px-1">
                          Fes clic a qualsevol dia per planificar l'entrenament (crear sessió, assignar-ne una, canviar hora o editar) o per anotar un partit.
                        </p>

                        {/* Calendar 7-column header */}
                        <div className="grid grid-cols-7 gap-1 md:gap-1.5">
                          {[
                            { label: 'Dil', isTrain: false, isMatch: false },
                            { label: selectedTeam === 'senior' ? 'Dim (Entr 21h)' : 'Dim (Entr 19:30)', isTrain: true, isMatch: false },
                            { label: selectedTeam === 'senior' ? 'Dmc' : 'Dmc (Entr 20-21h)', isTrain: selectedTeam !== 'senior', isMatch: false },
                            { label: selectedTeam === 'senior' ? 'Dij (Entr 21h)' : 'Dij (Entr 19:30)', isTrain: true, isMatch: false },
                            { label: 'Div', isTrain: false, isMatch: false },
                            { label: 'Dis (Partit)', isTrain: false, isMatch: true },
                            { label: 'Diu (Partit)', isTrain: false, isMatch: true },
                          ].map((dayHeader) => (
                            <div 
                              key={dayHeader.label} 
                              className={`text-center py-1 text-[8px] font-black uppercase tracking-wider font-mono rounded ${
                                dayHeader.isMatch 
                                  ? 'text-amber-700 bg-amber-50/70 border border-amber-200/50' 
                                  : dayHeader.isTrain
                                    ? 'text-orange-700 bg-orange-50/80 border border-orange-200/60 font-black'
                                    : 'text-slate-400 bg-slate-50'
                              }`}
                            >
                              {dayHeader.label}
                            </div>
                          ))}

                          {/* Month Day Cells */}
                          {currentMonthDays.map((day, i) => {
                            const isWeekend = day.dayOfWeekIndex >= 5;
                            const session = findSessionForDate(day.dateStr);
                            const matchItem = findMatchForDate(day.dateStr);
                            const hasMatchData = Boolean(matchItem);
                            const todayStr = getTodayDateStr();
                            const isToday = day.dateStr === todayStr;

                            let bgStyle = day.isCurrentMonth ? "bg-slate-50 text-slate-700 hover:bg-slate-100" : "bg-slate-100/50 text-slate-400 opacity-60";
                            let borderStyle = isToday ? "border-2 border-red-500 ring-2 ring-red-100" : "border border-slate-200";
                            let content = null;

                            if (session) {
                              const isSelected = selectedSessionId === session.id;
                              const isCompleted = completions.some(c => c.planId === activePlan.id && c.sessionId === session.id);
                              const sessionBadge = formatSessionShortBadge(session.id);
                              
                              bgStyle = isSelected 
                                ? "bg-orange-500 text-white shadow-xs relative scale-[1.01] z-5" 
                                : "bg-orange-50/90 text-slate-800 hover:bg-orange-100/95";
                              borderStyle = isSelected 
                                ? (isToday ? "border-2 border-red-500 ring-2 ring-orange-300 font-extrabold" : "border border-orange-600 font-extrabold ring-2 ring-orange-200")
                                : (isToday ? "border-2 border-red-500 ring-2 ring-red-200" : "border border-orange-300");
                              
                              content = (
                                <div className="mt-0.5 flex flex-col items-center gap-0.5">
                                  <div className="flex items-center gap-1">
                                    <span className={`text-[7px] uppercase tracking-tight font-black px-1 py-0.5 rounded ${isSelected ? 'bg-orange-750 text-white' : 'bg-orange-200 text-orange-900'}`}>
                                      🏀 {sessionBadge}
                                    </span>
                                    {isCompleted && (
                                      <span className="text-[8px] font-bold text-emerald-600" title="Sessió completada">✓</span>
                                    )}
                                  </div>
                                  <span className={`text-[6.5px] font-mono block truncate max-w-full leading-none opacity-90 ${isSelected ? 'text-white' : 'text-slate-600'}`}>
                                    {session.scheduledTime ? session.scheduledTime.split('T')[1]?.slice(0, 5) : '19:30'}
                                  </span>
                                </div>
                              );
                            } else if (isWeekend) {
                              bgStyle = hasMatchData
                                ? "bg-amber-500 text-white shadow-xs font-bold scale-[1.01] hover:bg-amber-600"
                                : "bg-amber-50/80 hover:bg-amber-100/95 text-amber-900";
                              borderStyle = hasMatchData
                                ? (isToday ? "border-2 border-red-500 ring-2 ring-amber-300 font-extrabold" : "border border-amber-600 ring-2 ring-amber-300 font-extrabold")
                                : (isToday ? "border-2 border-red-500 ring-2 ring-red-200" : "border border-amber-300 border-dashed");
                              content = (
                                <div className="mt-0.5 flex flex-col items-center">
                                  <span className={`text-[7px] uppercase tracking-tight font-black truncate max-w-full px-1 py-0.5 rounded ${hasMatchData ? 'bg-amber-950 text-amber-100' : 'bg-amber-200/90 text-amber-950'}`}>
                                    {matchItem?.opponent ? `🏆 vs ${matchItem.opponent}` : '🏆 PARTIT'}
                                  </span>
                                  <span className="text-[6.5px] font-mono font-bold mt-0.5 block leading-none">
                                    {matchItem?.ourScore !== undefined && matchItem?.opponentScore !== undefined
                                      ? `${matchItem.ourScore}-${matchItem.opponentScore}`
                                      : hasMatchData ? '📝 Anotat' : '📝 Anotar'}
                                  </span>
                                </div>
                              );
                            } else {
                              content = (
                                <div className="mt-0.5 flex flex-col items-center">
                                  <span className="text-[6.5px] font-mono text-slate-400 group-hover:text-orange-600 leading-none">
                                    Lliure
                                  </span>
                                </div>
                              );
                            }

                            return (
                              <div
                                key={day.dateStr + '-' + i}
                                onClick={() => {
                                  setPlanningDateStr(day.dateStr);
                                }}
                                className={`group p-1 min-h-[44px] sm:min-h-[50px] rounded transition-all duration-150 flex flex-col justify-between cursor-pointer ${bgStyle} ${borderStyle}`}
                                title={
                                  session 
                                    ? `Sessió ${session.id.toUpperCase()}: ${session.name}${isToday ? ' • AVUI' : ''} (Clic per gestionar o editar)`
                                    : matchItem 
                                      ? `Partit: vs ${matchItem.opponent}${isToday ? ' • AVUI' : ''} (Clic per gestionar)`
                                      : isWeekend 
                                        ? `Cap de setmana${isToday ? ' • AVUI' : ''}: Clic per planificar entrenament o anotar partit (${formatDateToCa(day.dateStr)})`
                                        : `Dia lliure${isToday ? ' • AVUI' : ''}: Clic per planificar entrenament o partit (${formatDateToCa(day.dateStr)})`
                                }
                              >
                                <div className="flex items-center justify-between w-full">
                                  <span className={`text-[8px] font-black font-mono ${day.isCurrentMonth ? '' : 'opacity-60'}`}>
                                    {day.displayLabel}
                                  </span>
                                  {isToday && (
                                    <span className="text-[6.5px] font-black uppercase tracking-tight bg-red-600 text-white px-1 py-0.2 rounded shadow-2xs animate-pulse">
                                      AVUI
                                    </span>
                                  )}
                                </div>
                                {content}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      /* FULL SEASON 10-MONTH GRID OVERVIEW (SETEMBRE A JUNY) */
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-black uppercase text-slate-800 tracking-wider flex items-center gap-1.5">
                            <CalendarDays size={14} className="text-orange-500" />
                            <span>Visió Global de la Temporada 2026 - 2027 (Setembre - Juny)</span>
                          </h3>
                          <span className="text-[10px] font-mono text-slate-500">
                            10 mesos oficials de competició FCBQ
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
                          {SEASON_MONTHS.map((m) => {
                            const monthDays = getMonthCalendarDays(m.year, m.monthIndex);
                            const sessCount = monthDays.filter(d => d.isCurrentMonth && !!findSessionForDate(d.dateStr)).length;
                            const matchCount = monthDays.filter(d => d.isCurrentMonth && !!findMatchForDate(d.dateStr)).length;
                            const isCurrentSelected = m.key === selectedSeasonMonthKey;

                            return (
                              <div
                                key={m.key}
                                onClick={() => {
                                  setSelectedSeasonMonthKey(m.key);
                                  setCalendarViewMode('month');
                                }}
                                className={`p-2.5 rounded-lg border transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
                                  isCurrentSelected
                                    ? 'bg-orange-50/70 border-orange-400 ring-2 ring-orange-200 shadow-xs'
                                    : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-orange-300'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-1 border-b border-slate-100 pb-1.5">
                                  <div>
                                    <div className="text-xs font-black text-slate-900 leading-tight">
                                      {m.name}
                                    </div>
                                    <div className="text-[8px] font-mono text-slate-500 truncate mt-0.5">
                                      {m.term}
                                    </div>
                                  </div>
                                  <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded font-black ${
                                    isCurrentSelected ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600'
                                  }`}>
                                    {m.shortName}
                                  </span>
                                </div>

                                {/* Mini Day Grid */}
                                <div className="grid grid-cols-7 gap-0.5">
                                  {monthDays.filter(d => d.isCurrentMonth).map((d) => {
                                    const hasSess = !!findSessionForDate(d.dateStr);
                                    const hasMatch = !!findMatchForDate(d.dateStr);
                                    const isWk = d.dayOfWeekIndex >= 5;

                                    let miniBg = "bg-slate-100 text-slate-600";
                                    if (hasSess) miniBg = "bg-orange-500 text-white font-bold";
                                    else if (hasMatch) miniBg = "bg-amber-500 text-white font-bold";
                                    else if (isWk) miniBg = "bg-amber-50 text-amber-800";

                                    return (
                                      <div
                                        key={d.dateStr}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setPlanningDateStr(d.dateStr);
                                        }}
                                        className={`h-4 text-[7px] font-mono flex items-center justify-center rounded-2xs cursor-pointer hover:ring-1 hover:ring-orange-400 transition ${miniBg}`}
                                        title={`${d.dateStr}${hasSess ? ' • Sessió' : ''}${hasMatch ? ' • Partit' : ''} (Clic per planificar)`}
                                      >
                                        {d.dayNumber}
                                      </div>
                                    );
                                  })}
                                </div>

                                <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[8.5px] font-mono">
                                  <span className="text-orange-700 font-bold">
                                    🏀 {sessCount} sess.
                                  </span>
                                  <span className="text-amber-800 font-bold">
                                    🏆 {matchCount} part.
                                  </span>
                                  <span className="text-slate-400 group-hover:text-slate-700 font-medium">
                                    Veure →
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  </div>
                );
              })()}
            </div>

            <SessionPlanner
              session={activeSession}
              drills={drills}
              onChangeSession={handleUpdateSession}
              onNavigateToMobile={() => setActiveView('mobile')}
              onPreviewDrill={setPreviewDrill}
              completions={completions}
              activePlan={activePlan}
              onToggleCompleteSession={(sessId) => handleToggleCompleteSession(activePlan.id, sessId)}
              onAddRepetition={(sessId) => handleAddRepetition(activePlan.id, sessId)}
              onRemoveRepetition={handleRemoveRepetition}
              onClearRepetitions={(sessId) => handleClearCompletions(activePlan.id, sessId)}
              onDuplicateSession={handleDuplicateSession}
              allSessions={sessions}
              onDeleteDrill={handleDeleteDrillFromDatabase}
              triggerToast={triggerToast}
              favoriteDrillIds={favoriteDrillIds}
              onToggleFavorite={handleToggleFavoriteDrill}
              sessionTemplates={sessionTemplates}
              onApplyTemplateToSession={handleApplyTemplateToSession}
              onSaveCurrentSessionAsTemplate={handleSaveCurrentSessionAsTemplate}
              onCreateTemplateFromScratch={handleCreateTemplateFromScratch}
              onDeleteTemplate={handleDeleteTemplate}
              onOpenMatchNotes={(dateIdx) => {
                setSelectedMatchDateIndex(dateIdx !== undefined ? dateIdx : 5);
                setShowMatchModal(true);
              }}
              onForceSaveSession={handleForceSaveSession}
            />
          </div>
        ) : activeView === 'database' ? (
          <DrillDatabase
            drills={drills}
            onAddDrill={handleAddDrillToDatabase}
            onAddDrillToSession={handleAddDrillToSession}
            allSessions={sessions}
            selectedSessionId={selectedSessionId}
            onEditDrill={(drill) => {
              setEditingDrill(drill);
              setActiveView('creator');
            }}
            onDeleteDrill={handleDeleteDrillFromDatabase}
            triggerToast={triggerToast}
            favoriteDrillIds={favoriteDrillIds}
            onToggleFavorite={handleToggleFavoriteDrill}
            onOpenCreator={(drill) => {
              setEditingDrill(drill || null);
              setActiveView('creator');
            }}
          />
        ) : activeView === 'creator' ? (
          <DrillCreator
            editingDrill={editingDrill}
            initialDrill={editingDrill}
            onSaveDrill={(savedDrill) => {
              if (editingDrill) {
                // Directly update the existing drill without creating a copy
                handleEditDrillInDatabase({
                  ...savedDrill,
                  id: editingDrill.id
                });
                triggerToast(`Exercici "${savedDrill.title}" actualitzat correctament!`);
              } else if (drills.some(d => d.id === savedDrill.id)) {
                handleEditDrillInDatabase(savedDrill);
                triggerToast(`Exercici "${savedDrill.title}" actualitzat correctament!`);
              } else {
                handleAddDrillToDatabase(savedDrill);
                triggerToast(`Exercici "${savedDrill.title}" creat a la biblioteca!`);
              }
              setEditingDrill(null);
              setActiveView('database');
            }}
            onCancel={() => {
              setEditingDrill(null);
              setActiveView('database');
            }}
            onNavigateToLibrary={() => {
              setEditingDrill(null);
              setActiveView('database');
            }}
          />
        ) : (
          <div className={`${isSharedMobile || activeView === 'mobile' ? 'p-0' : 'py-2'}`}>
            <MobileCourtView
              session={activeSession}
              allSessions={sessions}
              selectedSessionId={selectedSessionId}
              drills={drills}
              selectedTeam={selectedTeam}
              onSelectTeam={handleSelectTeam}
              onBackToPlanner={() => setActiveView('planner')}
              onNavigateView={setActiveView}
              onAddDrillToSession={handleAddDrillToSession}
              favoriteDrillIds={favoriteDrillIds}
              onToggleFavorite={handleToggleFavoriteDrill}
              onPreviewDrill={setPreviewDrill}
              isSharedMobile={isSharedMobile}
              onUpdateSession={handleUpdateSession}
              onSelectSessionId={(sessId) => {
                userSelectedSessionRef.current = true;
                setSelectedSessionId(sessId);
              }}
              onAddDrill={handleAddDrillToDatabase}
              completions={completions}
              onToggleCompleteSession={(sessId) => handleToggleCompleteSession(activePlan?.id || 'plan-default', sessId)}
              activePlanId={activePlan?.id || 'plan-default'}
              syncCode={syncCode}
              isLinked={isLinked}
              onOpenSync={handleOpenSyncModal}
              isSyncing={isSyncing}
              lastSynced={lastSynced}
              onForceSaveSession={handleForceSaveSession}
            />
          </div>
        )}
      </main>

      {/* FLOATING CLOUD SYNC POPUP (FIRESTORE) */}
      {showSyncModal && (() => {
        const syncUrl = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}?sync=${syncCode}` : '';
        return (
          <div id="sync-modal-backdrop" className="fixed inset-0 bg-slate-950/70 flex items-center justify-center p-4 z-50 backdrop-blur-xs select-none">
            <div className="bg-white border border-slate-100 rounded-3xl shadow-2xl p-6 max-w-md w-full relative space-y-4 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
              
              <button
                id="btn-close-sync-modal"
                onClick={() => setShowSyncModal(false)}
                className="absolute right-4 top-4 p-2 rounded-full hover:bg-slate-100 transition text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>

              <div className="text-center space-y-1.5">
                <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-2">
                  <Cloud size={24} className={isSyncing ? "animate-bounce" : ""} />
                </div>
                <h3 className="text-base font-bold text-slate-800">Sincronització al Núvol (Firestore)</h3>
                <p className="text-xs text-slate-450 leading-relaxed font-sans">
                  Sincronitza els teus exercicis creats, planificacions de temporada i històric automàticament i en temps real entre els teus dispositius.
                </p>
              </div>

              {/* ACTIVE SYNC CODE & QR CARD */}
              <div className="bg-amber-50/50 border border-amber-100 rounded-2xl p-4 text-center space-y-3">
                <span className="text-[10px] text-amber-700 font-extrabold uppercase tracking-widest font-mono block">El teu codi de sincronització actiu</span>
                
                <div className="text-2xl font-black text-amber-950 tracking-wider font-mono select-all">
                  {syncCode || 'Generant...'}
                </div>

                {syncCode && (
                  <div className="space-y-2 py-2">
                    <p className="text-[10px] text-slate-500 font-bold">
                      📸 Escaneja amb el mòbil per enllaçar a l'instant:
                    </p>
                    <div className="bg-white border border-slate-100 p-2 rounded-xl flex items-center justify-center aspect-square max-w-40 mx-auto shadow-sm">
                      <img
                        id="img-sync-qr"
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(syncUrl)}`}
                        alt="QR d'enllaç de sincronització"
                        className="w-full h-full object-contain mix-blend-multiply"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <button
                    onClick={() => {
                      if (typeof navigator !== 'undefined') {
                        navigator.clipboard.writeText(syncUrl);
                        triggerToast('📋 Enllaç copiat! Envia’l per WhatsApp/Email o obre’l al mòbil.');
                      }
                    }}
                    className="w-full py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    Copiar enllaç directe de sincronització
                  </button>

                  {lastSynced && (
                    <div className="text-[9px] text-emerald-600 font-semibold flex items-center justify-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                      Desat darrer cop: {lastSynced.toLocaleTimeString()}
                    </div>
                  )}
                </div>

                {syncError && (
                  <div className="bg-red-50 border border-red-200 rounded-2xl p-3 text-left space-y-1.5 mt-2">
                    <span className="text-[10px] text-red-750 font-extrabold uppercase tracking-widest font-mono flex items-center gap-1">
                      ⚠️ Alerta de Sincronització
                    </span>
                    <p className="text-[10px] text-red-650 leading-normal font-sans font-semibold">
                      La connexió amb la base de dades no s'ha pogut establir o està offline:
                    </p>
                    <div className="bg-red-100/50 rounded p-1.5 font-mono text-[9px] text-red-800 break-all select-all">
                      {syncError}
                    </div>
                    <p className="text-[9px] text-slate-500 leading-normal">
                      💡 <strong>Consell:</strong> Comprova que tinguis connexió a internet al mòbil. L'aplicació continuarà funcionant correctament desant tot en local, i es sincronitzarà automàticament quan recuperi la connexió.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 mt-2 pt-1 border-t border-amber-100/50">
                  <button
                    id="btn-force-save-cloud"
                    onClick={handleForceSaveToCloud}
                    disabled={isSyncing || !syncCode}
                    className="py-1.5 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold text-[10px] uppercase tracking-widest rounded-xl transition flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw size={11} className={isSyncing ? "animate-spin" : ""} />
                    Sincronitzar ara
                  </button>
                  <button
                    id="btn-unlink-sync"
                    onClick={handleUnlinkSyncCode}
                    className="py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-650 hover:text-slate-900 font-extrabold text-[10px] uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-1 cursor-pointer"
                  >
                    Desvincular actiu
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-105 pt-4 space-y-3">
                <h4 className="text-xs font-bold text-slate-700">Enllaçar un altre dispositiu o recuperar dades</h4>
                
                {/* DETAILED PAIRING ASSISTANT TIP CARD */}
                <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-3 text-[10px] text-amber-900 leading-relaxed space-y-1">
                  <p className="font-bold">💡 Vols veure els exercicis de l'ordinador al teu mòbil?</p>
                  <ol className="list-decimal list-inside space-y-0.5 text-amber-800 font-sans">
                    <li>Obre el planificador al teu <span className="font-semibold">ordinador</span>.</li>
                    <li>Prem la icona del <span className="font-semibold">núvol groc/taronja</span> (dalt a la dreta).</li>
                    <li>Anota el codi de 4 lletres que hi apareix (Ex: <strong className="font-mono">ABCD</strong>).</li>
                    <li>Escriu aquest codi de l'ordinador aquí sota i prem <span className="font-semibold">Enllaçar</span>.</li>
                  </ol>
                </div>

                <p className="text-[10px] text-slate-450 leading-relaxed font-sans">
                  Escriu el codi de sincronització de l'altre dispositiu per connectar-los. Pots escriure el codi sencer (Ex: <strong>PINETY-ABCD</strong>) o només les darreres 4 lletres (Ex: <strong>ABCD</strong>):
                </p>
                
                <div className="flex gap-2">
                  <input
                    id="input-sync-code"
                    type="text"
                    placeholder="Ex: PINETY-JUNIORA o ABCD"
                    value={inputSyncCode}
                    onChange={(e) => setInputSyncCode(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-mono flex-1 focus:outline-none focus:ring-1 focus:ring-amber-500 uppercase"
                  />
                  <button
                    id="btn-sync-submit"
                    onClick={() => handleLoadCloudData(inputSyncCode)}
                    disabled={isSyncing}
                    className="px-4 bg-amber-600 text-white font-bold text-xs rounded-xl shadow-xs hover:bg-amber-700 transition active:scale-95 flex items-center justify-center cursor-pointer py-2 shrink-0 disabled:opacity-50"
                  >
                    {isSyncing ? 'Sincronitzant...' : 'Enllaçar'}
                  </button>
                </div>

                <button
                  id="btn-use-default-sync-code"
                  type="button"
                  onClick={() => handleLoadCloudData(DEFAULT_SYNC_CODE)}
                  disabled={isSyncing}
                  className="w-full py-2 bg-emerald-50 hover:bg-emerald-100 active:scale-95 text-emerald-800 font-bold text-[11px] rounded-xl transition border border-emerald-200/80 flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs mt-2"
                >
                  💚 Sincronitzar amb el Codi Central ({DEFAULT_SYNC_CODE})
                </button>

                <button
                  id="btn-restore-sessions"
                  type="button"
                  onClick={handleRestoreDefaultSessions}
                  className="w-full py-2 bg-amber-50 hover:bg-amber-100 active:scale-95 text-amber-900 font-bold text-[11px] rounded-xl transition border border-amber-200/80 flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  🔄 Restaurar Totes les Sessions i Exercicis Anteriors
                </button>

                {/* BACKUP EXPORT / IMPORT JSON SECTION */}
                <div className="border-t border-slate-150 pt-3 mt-3 space-y-2">
                  <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest font-mono block text-left">
                    💾 Còpia de Seguretat Ràpida (Arxiu JSON)
                  </span>
                  <p className="text-[10px] text-slate-500 leading-relaxed font-sans text-left">
                    Descarrega o restaura totes les teves sessions i els 19 exercicis directament com a fitxer al teu mòbil o ordinador:
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      id="btn-modal-export-json"
                      type="button"
                      onClick={handleExportJson}
                      className="py-2 px-2 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-bold text-[10px] uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Download size={13} className="text-orange-400 shrink-0" />
                      <span>Descarregar JSON</span>
                    </button>
                    <label
                      id="lbl-modal-import-json"
                      className="py-2 px-2 bg-white hover:bg-slate-50 border border-slate-300 active:scale-95 text-slate-800 font-bold text-[10px] uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs text-center"
                    >
                      <Upload size={13} className="text-orange-600 shrink-0" />
                      <span>Restaurar JSON</span>
                      <input
                        type="file"
                        accept=".json"
                        onChange={handleImportJson}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>

            </div>
          </div>
        );
      })()}

      {/* FLOATING CONFIRM PLAN DELETE MODAL */}
      {planIdToDelete && (() => {
        const planToDelete = weeklyPlans.find(p => p.id === planIdToDelete);
        return (
          <div id="delete-plan-modal-backdrop" className="fixed inset-0 bg-slate-950/70 flex items-center justify-center p-4 z-50 backdrop-blur-xs select-none">
            <div className="bg-[#fdfbf7] border-2 border-slate-200 rounded-3xl shadow-2xl p-6 max-w-sm w-full relative space-y-4 text-center animate-in fade-in zoom-in duration-150">
              <span className="text-3xl block">⚠️</span>
              <h3 className="text-base font-black text-slate-800 uppercase tracking-wider">Eliminar planificació de temporada?</h3>
              <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                Estàs completament segur que vols eliminar definitivament la planificació <span className="text-rose-600 font-extrabold">"{planToDelete?.name}"</span>?<br/>
                Tots els seus entrenaments i observacions es perdran per sempre.
              </p>
              <div className="flex items-center gap-3 justify-center pt-2">
                <button
                  type="button"
                  id="btn-confirm-delete-plan-yes"
                  onClick={confirmDeleteWeeklyPlan}
                  className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer shadow-xs"
                >
                  Sí, eliminar
                </button>
                <button
                  type="button"
                  id="btn-confirm-delete-plan-no"
                  onClick={() => setPlanIdToDelete(null)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer"
                >
                  No, mantenir
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* FLOATING CREATE PLAN MODAL */}
      {showCreatePlanModal && (
        <div id="create-plan-modal-backdrop" className="fixed inset-0 bg-slate-950/70 flex items-center justify-center p-4 z-50 backdrop-blur-xs select-none">
          <div className="bg-white border-2 border-slate-200 rounded-3xl shadow-2xl p-6 max-w-sm w-full relative space-y-4 animate-in fade-in zoom-in duration-150">
            <h3 className="text-base font-black text-slate-800 uppercase tracking-wider text-center">Nova Planificació</h3>
            <p className="text-xs text-slate-500 font-medium text-center">
              Introdueix el nom de la nova planificació per a l'equip {selectedTeam === 'senior' ? 'Sènior' : 'Júnior A'}:
            </p>
            <input
              type="text"
              value={newPlanNameInput}
              onChange={(e) => setNewPlanNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') confirmCreateWeeklyPlan();
              }}
              className="w-full px-3 py-2 text-sm font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
              autoFocus
            />
            <div className="flex items-center gap-3 justify-center pt-1">
              <button
                type="button"
                onClick={confirmCreateWeeklyPlan}
                className="flex-1 px-4 py-2.5 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer shadow-xs"
              >
                Crear Pla
              </button>
              <button
                type="button"
                onClick={() => setShowCreatePlanModal(false)}
                className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer"
              >
                Cancel·lar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING RETRO DYNAMIC TOAST ALERTS */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 border border-slate-750 text-white rounded-none px-4 py-3 shadow-2xl flex items-center gap-3 max-w-sm animate-bounce" style={{ borderLeft: '4px solid #f97316' }}>
          <div className="flex-1">
            <span className="text-[9px] font-black text-orange-400 uppercase tracking-widest block mb-0.5">NOTIFICACIÓ</span>
            <span className="text-xs font-bold leading-normal text-slate-100">{toastMessage}</span>
          </div>
          <button 
            type="button"
            onClick={() => setToastMessage(null)} 
            className="text-slate-400 hover:text-white text-[9px] font-black uppercase border border-slate-700 px-2 py-1 rounded-none ml-2 shrink-0 transition"
          >
            OK
          </button>
        </div>
      )}

      {/* FLOATING COACH PROFILE EDITOR POPUP */}
      {showProfileModal && (
        <CoachProfileModal
          profile={coachProfile}
          onSave={(updatedProfile) => {
            setCoachProfile(updatedProfile);
            setShowProfileModal(false);
            triggerToast('✅ Canvis al perfil de l’entrenador actualitzats!');
          }}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {/* MATCH ANNOTATIONS MODAL */}
      {showMatchModal && (
        <MatchAnnotationsModal
          isOpen={showMatchModal}
          onClose={() => {
            setShowMatchModal(false);
            setEditingMatch(null);
            setSelectedMatchDateStr(undefined);
          }}
          activePlan={activePlan}
          allWeeklyPlans={weeklyPlans}
          selectedTeam={selectedTeam}
          onSelectTeam={handleSelectTeam}
          initialDateIndex={selectedMatchDateIndex}
          initialDateStr={selectedMatchDateStr}
          initialMatch={editingMatch}
          onSaveAnnotation={handleSaveMatchAnnotation}
          onDeleteAnnotation={handleDeleteMatchAnnotation}
          triggerToast={triggerToast}
          players={players}
          onCreateSessionFromMatch={handleCreateSessionFromMatch}
        />
      )}

      {/* JUNIOR A STATS MODAL (APP 074a2bc9-59ce-468c-af9e-bc747b6122da) */}
      {showJuniorStatsModal && (
        <JuniorStatsModal
          isOpen={showJuniorStatsModal}
          onClose={() => setShowJuniorStatsModal(false)}
          juniorPlan={weeklyPlans.find(p => p.team === 'junior_a' || p.id === 'plan-default') || activePlan}
          players={players}
          allWeeklyPlans={weeklyPlans}
          onGenerateSpecificPlan={handleGeneratePlanFromJuniorStats}
          triggerToast={triggerToast}
          onSaveAnnotation={handleSaveMatchAnnotation}
          liveStatsLastReceived={liveStatsLastReceived}
          statsChannelCode={DEFAULT_STATS_SYNC_CODE}
          onManualRefreshStats={handleManualRefreshStats}
          onOpenMatchNotes={(match) => {
            setShowJuniorStatsModal(false);
            if (match) {
              setEditingMatch(match);
              setSelectedMatchDateStr(match.matchDate);
              setSelectedMatchDateIndex(match.dateIndex || 5);
            }
            setShowMatchModal(true);
          }}
        />
      )}

      {/* DAY PLANNING MODAL */}
      {planningDateStr && (
        <DayPlanningModal
          isOpen={!!planningDateStr}
          onClose={() => setPlanningDateStr(null)}
          dateStr={planningDateStr}
          sessions={sessions}
          selectedSessionId={selectedSessionId}
          selectedTeam={selectedTeam}
          activePlan={activePlan}
          matchAnnotation={findMatchForDate(planningDateStr)}
          sessionTemplates={sessionTemplates}
          drills={drills}
          onSelectSession={(sessId) => {
            userSelectedSessionRef.current = true;
            setSelectedSessionId(sessId);
          }}
          onUpdateSession={handleUpdateSession}
          onCreateSession={(date, title, templateDrills, time) => {
            return handleCreateSessionOnDate(date, title, templateDrills, time);
          }}
          onUnscheduleSession={handleUnscheduleSession}
          onDeleteSession={handleDeleteSession}
          onOpenMatchModal={(dStr, existingMatch) => {
            setEditingMatch(existingMatch || null);
            setSelectedMatchDateStr(dStr);
            setSelectedMatchDateIndex(existingMatch?.dateIndex || dStr);
            setShowMatchModal(true);
          }}
          triggerToast={triggerToast}
        />
      )}

      {/* PLAYER ROSTER & BAREMOS MODAL */}
      <PlayerRosterModal
        isOpen={showPlayerRosterModal}
        onClose={() => setShowPlayerRosterModal(false)}
        players={players}
        onAddPlayer={handleAddPlayer}
        onUpdatePlayer={handleUpdatePlayer}
        onDeletePlayer={handleDeletePlayer}
        baremosConfig={baremosConfig}
        onUpdateBaremosConfig={setBaremosConfig}
        triggerToast={triggerToast}
      />

      {/* FOOTER GENERAL BRANDING CREDITS */}
      <footer id="general-foot-tag" className="bg-slate-900 border-t border-slate-800 py-3.5 text-center text-xs text-slate-500 shrink-0">
        <p className="text-slate-450">© 2026 CoachBoard Junior A • Federación Catalana de Baloncesto (FCBQ) Nivel A Standards</p>
      </footer>

      {/* DETAILED BOOKLET DRILL MANUAL OVERLAY */}
      {previewDrill && (
        <DrillManualBooklet 
          drill={previewDrill} 
          onClose={() => setPreviewDrill(null)} 
          onAddToSession={(targetSessId, note) => {
            handleAddDrillToSession(previewDrill.id, targetSessId, note);
          }}
          allSessions={sessions}
          selectedSessionId={selectedSessionId}
        />
      )}
    </div>
  );
}
