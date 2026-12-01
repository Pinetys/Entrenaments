import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDoc, getDocFromServer, onSnapshot } from 'firebase/firestore';
import { MatchAnnotation } from '../types';

const firebaseConfig = {
  apiKey: "AIzaSyAxpJxHal2pfwthSxfqB4YIwl0-gcFmRIc",
  authDomain: "majestic-bison-gb34d.firebaseapp.com",
  projectId: "majestic-bison-gb34d",
  storageBucket: "majestic-bison-gb34d.firebasestorage.app",
  messagingSenderId: "299494806548",
  appId: "1:299494806548:web:23286ad228c4792e868301"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, "ai-studio-planificadordeba-e08a4fe8-1e14-4fe1-a1da-a05b4b2b9893");

// One-time startup connection check (catches offline / misconfigured client early)
(async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("[CloudSync] Firestore offline: please check Firebase configuration.");
    }
  }
})();

export interface CoachProfile {
  name: string;
  email: string;
  team: string;
  level: string;
  avatar: string;
}

export const DEFAULT_SYNC_CODE = 'PINETY-JUNIORA';
export const DEFAULT_STATS_SYNC_CODE = 'PINETY-JUNIOR-STATS';

export interface SyncData {
  drills: any[];
  weeklyPlans: any[];
  selectedTeam?: 'junior_a' | 'senior';
  selectedWeeklyPlanId: string;
  selectedSessionId: string;
  completions: any[];
  favoriteDrillIds: string[];
  updatedAt: string;
  syncCode: string;
  coachProfile?: CoachProfile;
  players?: any[];
  sessionTemplates?: any[];
  baremosConfig?: any[];
  chunkedDrills?: boolean;
  drillsChunkCount?: number;
  drillsHash?: string;
}

// Keep chunks comfortably below Firestore's 1 MiB (1,048,576 bytes) document limit
const MAX_DRILL_CHUNK_BYTES = 380_000;

// In-memory caches to avoid re-uploading or re-downloading unchanged drills on every session update
const drillsMemoryCache = new Map<string, { hash: string; drills: any[] }>();
const lastUploadedDrillsHashByCode = new Map<string, string>();
const inFlightSaveByCode = new Map<string, Promise<string>>();
const recentLocalWritesByCode = new Map<string, Set<string>>();

function registerLocalWriteTimestamp(cleanCode: string, updatedAt: string) {
  let set = recentLocalWritesByCode.get(cleanCode);
  if (!set) {
    set = new Set<string>();
    recentLocalWritesByCode.set(cleanCode, set);
  }
  set.add(updatedAt);
  // Keep bounded memory
  if (set.size > 30) {
    const first = set.values().next().value;
    if (first) set.delete(first);
  }
}

function hashString(str: string): string {
  let h1 = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h1 ^= str.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `${str.length}:${(h1 >>> 0).toString(16)}`;
}

// Strip redundant top-level dia*/sess-* copies from weeklyPlans before storing in cloud
// (sanitizeWeeklyPlan restores them in memory automatically on load, cutting weeklyPlans size in half)
export function compactWeeklyPlansForCloud(plans: any[]): any[] {
  if (!Array.isArray(plans)) return [];
  return plans.map(plan => {
    if (!plan || typeof plan !== 'object') return plan;
    const compacted: Record<string, any> = {};
    const sessionsObj: Record<string, any> = (plan.sessions && typeof plan.sessions === 'object')
      ? { ...plan.sessions }
      : {};

    Object.entries(plan).forEach(([key, val]) => {
      if ((key.startsWith('dia') || key.startsWith('sess-')) && val && typeof val === 'object') {
        if (!sessionsObj[key]) {
          sessionsObj[key] = val;
        }
        return; // omit duplicate top-level session copy
      }
      compacted[key] = val;
    });

    compacted.sessions = sessionsObj;
    return compacted;
  });
}

function splitDrillsIntoChunks(drills: any[]): any[][] {
  if (!Array.isArray(drills) || drills.length === 0) return [];
  const chunks: any[][] = [];
  let currentChunk: any[] = [];
  let currentBytes = 2; // "[]"

  for (const drill of drills) {
    const serialized = JSON.stringify(drill);
    const itemBytes = serialized.length + 1;
    if (currentChunk.length > 0 && currentBytes + itemBytes > MAX_DRILL_CHUNK_BYTES) {
      chunks.push(currentChunk);
      currentChunk = [drill];
      currentBytes = 2 + itemBytes;
    } else {
      currentChunk.push(drill);
      currentBytes += itemBytes;
    }
  }
  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }
  return chunks;
}

async function fetchDrillChunksFromFirestore(cleanCode: string, chunkCount: number, expectedHash?: string): Promise<any[] | null> {
  if (expectedHash) {
    const cached = drillsMemoryCache.get(cleanCode);
    if (cached && cached.hash === expectedHash) {
      return cached.drills;
    }
  }
  if (chunkCount <= 0) return [];

  const chunkRefs = Array.from({ length: chunkCount }, (_, i) =>
    doc(db, 'syncs', `${cleanCode}__DRILLS_${i}`)
  );
  const snapshots = await Promise.all(chunkRefs.map(ref => getDoc(ref)));
  const assembled: any[] = [];
  for (const snap of snapshots) {
    if (!snap.exists()) {
      return null; // Incomplete chunk set
    }
    const chunkData = snap.data();
    if (Array.isArray(chunkData?.drills)) {
      assembled.push(...chunkData.drills);
    }
  }

  const computedHash = expectedHash || hashString(JSON.stringify(assembled));
  drillsMemoryCache.set(cleanCode, { hash: computedHash, drills: assembled });
  lastUploadedDrillsHashByCode.set(cleanCode, computedHash);
  return assembled;
}

// Function to generate a random 6-character alphanumeric code
export function generateSyncCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Readable chars (no O/0, I/1)
  let code = 'PINETY-';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Save application state to Firestore using chunked drills + compacted plans
export async function saveToCloud(syncCode: string, data: Omit<SyncData, 'updatedAt' | 'syncCode'>): Promise<string> {
  const cleanCode = (syncCode || DEFAULT_SYNC_CODE).trim().toUpperCase();

  // Wait briefly if another save for the same syncCode is currently in flight so writes stay ordered
  const previousSave = inFlightSaveByCode.get(cleanCode);
  const runSave = async (): Promise<string> => {
    if (previousSave) {
      try { await previousSave; } catch {}
    }

    const updatedAt = new Date().toISOString();
    registerLocalWriteTimestamp(cleanCode, updatedAt);

    const cleanDrills = JSON.parse(JSON.stringify(data.drills || []));
    const drillsJson = JSON.stringify(cleanDrills);
    const drillsHash = hashString(drillsJson);
    const drillChunks = splitDrillsIntoChunks(cleanDrills);

    const compactedPlans = compactWeeklyPlansForCloud(data.weeklyPlans || []);
    const mainFirestorePayload = JSON.parse(JSON.stringify({
      ...data,
      drills: [], // Stored separately in chunk docs so routine session saves stay ~10-20 KB
      weeklyPlans: compactedPlans,
      chunkedDrills: true,
      drillsChunkCount: drillChunks.length,
      drillsHash,
      syncCode: cleanCode,
      updatedAt
    }));

    // 1. Save to Firestore (only upload drill chunks if drills actually changed!)
    let firestoreError: any = null;
    const firestorePromise = (async () => {
      try {
        const drillsAlreadySynced = lastUploadedDrillsHashByCode.get(cleanCode) === drillsHash;
        if (!drillsAlreadySynced && drillChunks.length > 0) {
          await Promise.all(
            drillChunks.map((chunkDrills, idx) =>
              setDoc(doc(db, 'syncs', `${cleanCode}__DRILLS_${idx}`), {
                syncCode: cleanCode,
                chunkIndex: idx,
                drillsHash,
                drills: chunkDrills,
                updatedAt
              })
            )
          );
          lastUploadedDrillsHashByCode.set(cleanCode, drillsHash);
        }
        drillsMemoryCache.set(cleanCode, { hash: drillsHash, drills: cleanDrills });

        const docRef = doc(db, 'syncs', cleanCode);
        await setDoc(docRef, mainFirestorePayload);
      } catch (err: any) {
        firestoreError = err;
        console.warn('[CloudSync] Firestore setDoc error:', err);
      }
    })();

    // 2. Save compact backup to server API cache (if running with local Node backend)
    const serverPromise = (async () => {
      try {
        const fullCompactData = JSON.parse(JSON.stringify({
          ...data,
          drills: cleanDrills,
          weeklyPlans: compactedPlans,
          syncCode: cleanCode,
          updatedAt
        }));
        const resp = await fetch('/api/sync-state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ syncCode: cleanCode, data: fullCompactData })
        });
        const contentType = resp.headers.get('content-type') || '';
        if (!resp.ok || !contentType.includes('application/json')) {
          return false;
        }
        const resJson = await resp.json().catch(() => null);
        return Boolean(resJson?.success);
      } catch {
        return false;
      }
    })();

    const [, serverOk] = await Promise.all([firestorePromise, serverPromise]);

    // If Firestore failed (e.g. quota exceeded or size limit) and no server backup succeeded, surface error
    if (firestoreError && !serverOk) {
      const msg = firestoreError?.message || String(firestoreError);
      if (msg.toLowerCase().includes('quota') || firestoreError?.code === 'resource-exhausted') {
        throw new Error('Quota de Firestore excedida temporalment.');
      }
      throw firestoreError;
    }

    return updatedAt;
  };

  const promise = runSave().finally(() => {
    if (inFlightSaveByCode.get(cleanCode) === promise) {
      inFlightSaveByCode.delete(cleanCode);
    }
  });
  inFlightSaveByCode.set(cleanCode, promise);
  return promise;
}

// Reassemble SyncData whether stored in chunked or legacy single-document format
async function hydrateSyncDocFromFirestore(cleanCode: string, raw: SyncData): Promise<SyncData> {
  if (raw.chunkedDrills && typeof raw.drillsChunkCount === 'number') {
    const chunkedDrills = await fetchDrillChunksFromFirestore(cleanCode, raw.drillsChunkCount, raw.drillsHash);
    if (chunkedDrills !== null) {
      return {
        ...raw,
        drills: chunkedDrills
      };
    }
  }
  if (Array.isArray(raw.drills) && raw.drills.length > 0) {
    const hash = hashString(JSON.stringify(raw.drills));
    drillsMemoryCache.set(cleanCode, { hash, drills: raw.drills });
  }
  return raw;
}

// Retrieve application state from Firestore or backend fallback (without redundant re-POSTing)
export async function loadFromCloud(syncCode: string): Promise<SyncData | null> {
  const cleanCode = (syncCode || DEFAULT_SYNC_CODE).trim().toUpperCase();
  
  // 1. Try Firestore direct
  try {
    const docRef = doc(db, 'syncs', cleanCode);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const raw = snap.data() as SyncData;
      return await hydrateSyncDocFromFirestore(cleanCode, raw);
    }
  } catch (err) {
    console.warn("[CloudSync] Firestore getDoc error, checking server backup API:", err);
  }

  // 2. Fallback to server API
  try {
    const resp = await fetch(`/api/sync-state?code=${encodeURIComponent(cleanCode)}`);
    const contentType = resp.headers.get('content-type') || '';
    if (resp.ok && contentType.includes('application/json')) {
      const resJson = await resp.json();
      if (resJson && resJson.data) {
        return resJson.data as SyncData;
      }
    }
  } catch (e) {
    console.warn("[CloudSync] Server API backup fetch error:", e);
  }

  return null;
}

// Subscribe to real-time changes of the sync document (reuses cached drills when drillsHash is unchanged)
export function subscribeToCloud(syncCode: string, callback: (data: SyncData | null) => void) {
  const cleanCode = (syncCode || DEFAULT_SYNC_CODE).trim().toUpperCase();
  const docRef = doc(db, 'syncs', cleanCode);
  let latestSnapshotSeq = 0;

  return onSnapshot(docRef, async (snap) => {
    // Ignore local optimistic pending writes triggered by our own setDoc
    if (snap.metadata.hasPendingWrites) {
      return;
    }

    const seq = ++latestSnapshotSeq;

    if (snap.exists()) {
      const raw = snap.data() as SyncData;
      // Ignore our own writes echoed back from server
      if (raw?.updatedAt && recentLocalWritesByCode.get(cleanCode)?.has(raw.updatedAt)) {
        return;
      }

      try {
        const hydrated = await hydrateSyncDocFromFirestore(cleanCode, raw);
        if (seq !== latestSnapshotSeq) return; // Discard stale snapshot resolved out of order
        callback(hydrated);
      } catch (err) {
        if (seq !== latestSnapshotSeq) return;
        console.warn('[CloudSync] Failed to hydrate chunked drills in snapshot:', err);
        callback(raw);
      }
    } else {
      callback(null);
    }
  }, (err) => {
    console.error("[CloudSync] subscribeToCloud error:", err);
    // On subscription error, try polling server API once
    loadFromCloud(cleanCode).then(data => {
      if (data) callback(data);
    }).catch(() => {});
  });
}

// Format and validate incoming raw match data
export function sanitizeMatchData(raw: any): MatchAnnotation {
  const now = new Date().toISOString();
  return {
    id: raw.id || `match-junior_a-${raw.dateIndex || Date.now()}`,
    dateIndex: raw.dateIndex !== undefined ? raw.dateIndex : Date.now() % 100000,
    team: raw.team || 'junior_a',
    matchDate: raw.matchDate || raw.date || new Date().toLocaleDateString('ca-ES'),
    opponent: raw.opponent || raw.rival || 'CB Manresa Júnior A',
    isHome: raw.isHome !== false,
    ourScore: raw.ourScore !== undefined ? Number(raw.ourScore) : (raw.points || 0),
    opponentScore: raw.opponentScore !== undefined ? Number(raw.opponentScore) : 0,
    generalNotes: raw.generalNotes || raw.notes || '',
    tacticalKeyPoints: Array.isArray(raw.tacticalKeyPoints) ? raw.tacticalKeyPoints : [],
    teamStats: {
      lostPasses: raw.teamStats?.lostPasses || raw.lostPasses || raw.turnovers || 0,
      otherTurnovers: raw.teamStats?.otherTurnovers || 0,
      fg2Made: raw.teamStats?.fg2Made || raw.fg2Made || 0,
      fg2Missed: raw.teamStats?.fg2Missed || raw.fg2Missed || 0,
      fg3Made: raw.teamStats?.fg3Made || raw.fg3Made || 0,
      fg3Missed: raw.teamStats?.fg3Missed || raw.fg3Missed || 0,
      ftMade: raw.teamStats?.ftMade || raw.ftMade || 0,
      ftMissed: raw.teamStats?.ftMissed || raw.ftMissed || 0,
      offRebounds: raw.teamStats?.offRebounds || raw.offRebounds || 0,
      defRebounds: raw.teamStats?.defRebounds || raw.defRebounds || 0,
      steals: raw.teamStats?.steals || raw.steals || 0,
      fouls: raw.teamStats?.fouls || raw.fouls || 0,
      blocks: raw.teamStats?.blocks || raw.blocks || 0
    },
    playerStats: Array.isArray(raw.playerStats) ? raw.playerStats : (Array.isArray(raw.players) ? raw.players : []),
    updatedAt: raw.updatedAt || now
  };
}

// Structure stored in syncs/PINETY-JUNIOR-STATS
export interface MatchStatsCloudPayload {
  channelCode: string;
  matches: MatchAnnotation[];
  lastMatch?: MatchAnnotation;
  updatedAt: string;
}

// Save match stats to cloud (Firestore + server API fallback)
export async function saveMatchStatsToCloud(match: MatchAnnotation, channelCode: string = DEFAULT_STATS_SYNC_CODE): Promise<string> {
  const cleanCode = (channelCode || DEFAULT_STATS_SYNC_CODE).trim().toUpperCase();
  const sanitized = sanitizeMatchData(match);
  const now = new Date().toISOString();

  // 1. Get current matches from cloud to append/update
  let currentMatches: MatchAnnotation[] = [];
  try {
    currentMatches = await loadMatchStatsFromCloud(cleanCode);
  } catch (e) {}

  const updatedMatches = [
    sanitized,
    ...currentMatches.filter(m => m.id !== sanitized.id && m.dateIndex?.toString() !== sanitized.dateIndex?.toString())
  ];

  const payload: MatchStatsCloudPayload = {
    channelCode: cleanCode,
    matches: updatedMatches,
    lastMatch: sanitized,
    updatedAt: now
  };

  const cleanPayload = JSON.parse(JSON.stringify(payload));

  // Firestore write
  const firestorePromise = (async () => {
    try {
      const docRef = doc(db, 'syncs', cleanCode);
      await setDoc(docRef, cleanPayload, { merge: true });
    } catch (err) {
      console.warn('[MatchStatsSync] Firestore write failed:', err);
    }
  })();

  // Server backup write
  let serverOk = false;
  const serverPromise = (async () => {
    try {
      const resp = await fetch('/api/sync-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelCode: cleanCode, match: sanitized })
      });
      const contentType = resp.headers.get('content-type') || '';
      if (resp.ok && contentType.includes('application/json')) {
        const json = await resp.json().catch(() => null);
        serverOk = Boolean(json?.success);
      }
    } catch (err) {
      console.warn('[MatchStatsSync] Server backup write failed:', err);
    }
  })();

  await Promise.allSettled([firestorePromise, serverPromise]);
  return now;
}

// Load match stats from cloud
export async function loadMatchStatsFromCloud(channelCode: string = DEFAULT_STATS_SYNC_CODE): Promise<MatchAnnotation[]> {
  const cleanCode = (channelCode || DEFAULT_STATS_SYNC_CODE).trim().toUpperCase();

  // 1. Try Firestore direct
  try {
    const docRef = doc(db, 'syncs', cleanCode);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      if (data && Array.isArray(data.matches)) {
        return data.matches.map(sanitizeMatchData);
      } else if (data && data.lastMatch) {
        return [sanitizeMatchData(data.lastMatch)];
      }
    }
  } catch (e) {
    console.warn('[MatchStatsSync] Firestore load failed, trying server API:', e);
  }

  // 2. Try Server API
  try {
    const resp = await fetch(`/api/sync-match?channelCode=${encodeURIComponent(cleanCode)}`);
    const contentType = resp.headers.get('content-type') || '';
    if (resp.ok && contentType.includes('application/json')) {
      const json = await resp.json();
      if (json && Array.isArray(json.matches)) {
        return json.matches.map(sanitizeMatchData);
      }
    }
  } catch (e) {
    console.warn('[MatchStatsSync] Server API fetch failed:', e);
  }

  return [];
}

// Subscribe to live match statistics updates in real time
export function subscribeToMatchStats(
  channelCode: string = DEFAULT_STATS_SYNC_CODE, 
  callback: (matches: MatchAnnotation[]) => void
): () => void {
  const cleanCode = (channelCode || DEFAULT_STATS_SYNC_CODE).trim().toUpperCase();
  const docRef = doc(db, 'syncs', cleanCode);

  return onSnapshot(docRef, (snap) => {
    if (snap.exists()) {
      const data = snap.data();
      if (data && Array.isArray(data.matches) && data.matches.length > 0) {
        callback(data.matches.map(sanitizeMatchData));
      } else if (data && data.lastMatch) {
        callback([sanitizeMatchData(data.lastMatch)]);
      }
    }
  }, (err) => {
    console.warn('[MatchStatsSync] Live subscription error:', err);
    // On subscription fallback, poll server once
    loadMatchStatsFromCloud(cleanCode).then(matches => {
      if (matches.length > 0) callback(matches);
    }).catch(() => {});
  });
}

