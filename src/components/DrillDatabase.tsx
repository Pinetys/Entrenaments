import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  Edit, 
  Filter, 
  Clock, 
  Users, 
  Wrench, 
  CheckCircle,
  Copy,
  BookOpen,
  Star
} from 'lucide-react';
import { Drill, TrainingSession } from '../types';
import { getDrillColorProfile } from '../lib/drillColors';
import TacticalBoard from './TacticalBoard';
import DrillManualBooklet from './DrillManualBooklet';
import { USER_CUSTOM_DRILLS } from '../data/userCustomDrills';

const EMPTY_BOARD = { paths: [], pins: [] };
const NOOP_CHANGE = () => {};

export const CALENDAR_SESSION_METADATA: Record<string, { label: string; dateStr: string; dayOfWeek: string; defaultTitle: string }> = {
  dia1: { label: 'S1', dateStr: 'Dimarts 1 de Setembre', dayOfWeek: 'Dimarts', defaultTitle: 'Pretemporada & Ritme' },
  dia2: { label: 'S2', dateStr: 'Dijous 3 de Setembre', dayOfWeek: 'Dijous', defaultTitle: 'Fonaments i Intensitat Defensiva' },
  dia3: { label: 'S3', dateStr: 'Dimarts 8 de Setembre', dayOfWeek: 'Dimarts', defaultTitle: 'Ritme de Transició i Tir' },
  dia4: { label: 'S4', dateStr: 'Dijous 10 de Setembre', dayOfWeek: 'Dijous', defaultTitle: 'Defensa de l’1v1 i Ajudes' },
  dia5: { label: 'S5', dateStr: 'Dimarts 15 de Setembre', dayOfWeek: 'Dimarts', defaultTitle: 'Construcció del Contraatac' },
  dia6: { label: 'S6', dateStr: 'Dijous 17 de Setembre', dayOfWeek: 'Dijous', defaultTitle: 'Defensa d’Ajudes Col·lectives' },
  dia7: { label: 'S7', dateStr: 'Dimarts 22 de Setembre', dayOfWeek: 'Dimarts', defaultTitle: 'Presió a Tot Camp' },
  dia8: { label: 'S8', dateStr: 'Dijous 24 de Setembre', dayOfWeek: 'Dijous', defaultTitle: 'Roda de Tir Prepartit i Ajustos' },
  dia9: { label: 'S9', dateStr: 'Dimarts 29 de Setembre', dayOfWeek: 'Dimarts', defaultTitle: 'Presió a Tot Camp' },
  dia10: { label: 'S10', dateStr: 'Dijous 1 d’Octubre', dayOfWeek: 'Dijous', defaultTitle: 'Roda de Tir Prepartit i Ajustos' },
  dia11: { label: 'S11', dateStr: 'Dimecres 2 de Setembre', dayOfWeek: 'Dimecres', defaultTitle: 'Fonaments i Espaiat (20:00 - 21:00)' },
  dia12: { label: 'S12', dateStr: 'Dimecres 9 de Setembre', dayOfWeek: 'Dimecres', defaultTitle: 'Transició Dinàmica & Sortida de Pressió (20:00 - 21:00)' },
  dia13: { label: 'S13', dateStr: 'Dimecres 16 de Setembre', dayOfWeek: 'Dimecres', defaultTitle: 'Defensa Shell i Moviment de Pilota (20:00 - 21:00)' },
  dia14: { label: 'S14', dateStr: 'Dimecres 23 de Setembre', dayOfWeek: 'Dimecres', defaultTitle: 'Ritme de Contraatac i 5v5 (20:00 - 21:00)' },
  dia15: { label: 'S15', dateStr: 'Dimecres 30 de Setembre', dayOfWeek: 'Dimecres', defaultTitle: 'Ajustos Tàctics & Roda de Tir (20:00 - 21:00)' },
};

export function formatSessionOptionName(sessId: string, sess?: Partial<TrainingSession>): { title: string; subtitle: string } {
  const meta = CALENDAR_SESSION_METADATA[sessId];
  const sessName = sess?.name?.trim();
  const isDia = /^dia(\d+)$/i.test(sessId);
  const prefix = isDia
    ? `Sessió ${sessId.replace(/^dia/i, '')}`
    : (sessId.startsWith('sess-post-match') ? 'Post-Partit' : 'Sessió Extra');

  // If the session object already has a descriptive name or custom title, prioritize it!
  if (sessName) {
    const displayTitle = sessName.startsWith(prefix) ? sessName : `${prefix}: ${sessName}`;
    const day = sess?.dayOfWeek || meta?.dayOfWeek || 'Entrenament';
    const date = meta?.dateStr ? ` • ${meta.dateStr}` : '';
    return {
      title: displayTitle,
      subtitle: `${day}${date}`
    };
  }

  if (!meta) {
    return {
      title: sess?.name || prefix,
      subtitle: sess?.dayOfWeek || 'Entrenament'
    };
  }

  return {
    title: `${prefix}: ${meta.dateStr} - ${meta.defaultTitle}`,
    subtitle: `${meta.dayOfWeek} • ${meta.dateStr}`
  };
}

// User-created drills database
export const PRE_POPULATED_DRILLS: Drill[] = USER_CUSTOM_DRILLS;

interface DrillDatabaseProps {
  drills: Drill[];
  onAddDrill: (drill: Drill) => void;
  onAddDrillToSession?: (drillId: string, targetSessionId?: string, customNotes?: string) => void;
  allSessions?: Record<string, TrainingSession>;
  selectedSessionId?: string;
  onEditDrill: (drill: Drill) => void;
  onDeleteDrill: (drillId: string) => void;
  triggerToast?: (msg: string) => void;
  favoriteDrillIds?: string[];
  onToggleFavorite?: (drillId: string) => void;
  onOpenCreator?: (drillToEdit?: Drill) => void;
}

export default function DrillDatabase({ 
  drills, 
  onAddDrill, 
  onAddDrillToSession,
  allSessions,
  selectedSessionId = 'dia1',
  onDeleteDrill, 
  triggerToast,
  favoriteDrillIds = [],
  onToggleFavorite,
  onOpenCreator
}: DrillDatabaseProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Tots');
  const [drillToDelete, setDrillToDelete] = useState<Drill | null>(null);
  const [selectedDrillForOverlay, setSelectedDrillForOverlay] = useState<Drill | null>(null);

  // Session selector modal state
  const [sessionSelectorDrill, setSessionSelectorDrill] = useState<Drill | null>(null);
  const [sessionTargetId, setSessionTargetId] = useState<string>(selectedSessionId);
  const [sessionSelectorNote, setSessionSelectorNote] = useState<string>('');

  // Standard categories
  const uniqueCategoriesInDrills = useMemo(() => {
    return ['Atac', 'Defensa', 'Transició', 'Físico', 'Competència', 'Escalfament'];
  }, []);

  const handleCloneDrill = (drill: Drill) => {
    try {
      const clonedDrill: Drill = {
        ...JSON.parse(JSON.stringify(drill)),
        id: `drill-cloned-${Date.now()}`,
        title: `${drill.title} (Còpia)`
      };
      onAddDrill(clonedDrill);
      if (triggerToast) {
        triggerToast(`S'ha clonat l'exercici "${drill.title}" de la biblioteca!`);
      }
    } catch (e) {
      console.error(e);
      if (triggerToast) triggerToast("No s'ha pogut duplicar l'exercici.");
    }
  };

  // Filters
  const filteredDrills = drills.filter(d => {
    const matchesSearch = d.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          d.description.toLowerCase().includes(searchQuery.toLowerCase());
    if (selectedCategory === 'Favorits') {
      return matchesSearch && favoriteDrillIds.includes(d.id);
    }
    if (selectedCategory !== 'Tots') {
      if (selectedCategory === 'Escalfament') {
        return matchesSearch && (d.category === 'Escalfament' || d.category === 'Técnica' || d.category === 'Tiro');
      }
      return matchesSearch && d.category === selectedCategory;
    }
    return matchesSearch; // 'Tots'
  });

  return (
    <div id="drill-database-view" className="space-y-6 max-w-7xl mx-auto">
      
      {/* HEADER BANNER & ACTION BAR */}
      <div className="bg-white border border-slate-200 rounded-sm p-4 md:p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="text-orange-500" size={22} />
            <h2 className="text-base md:text-xl font-black text-slate-900 uppercase tracking-tight">
              BIBLIOTECA D'EXERCICIS TÀCTICS
            </h2>
            <span className="bg-orange-100 text-orange-850 text-xs font-black px-2.5 py-0.5 rounded-full font-mono">
              {drills.length}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Catàleg complet d'exercicis per organitzar i seleccionar als teus entrenaments.
          </p>
        </div>

        {onOpenCreator && (
          <button
            id="btn-open-drill-creator"
            type="button"
            onClick={() => onOpenCreator()}
            className="w-full md:w-auto py-2.5 px-4 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-black rounded-sm text-xs tracking-wider uppercase flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
          >
            <Plus size={16} className="text-orange-400" />
            <span>+ Crear Nou Exercici</span>
          </button>
        )}
      </div>

      {/* FILTERING & SEARCH TOOLBAR */}
      <div className="bg-white border border-slate-200 rounded-sm p-4 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs">
        <div className="relative w-full md:max-w-xs">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <Search size={14} />
          </span>
          <input
            id="input-drill-search"
            type="text"
            placeholder="Cerca exercicis en català..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-slate-250 rounded-sm focus:outline-none focus:ring-1 focus:ring-orange-500 bg-slate-50 font-medium"
          />
        </div>

        {/* Category Chips Horizontal bar */}
        <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto overflow-x-auto select-none no-scrollbar">
          <span className="text-slate-400 text-[10px] font-black uppercase tracking-widest mr-1 flex items-center gap-1">
            <Filter size={11} />
            Filtrar:
          </span>
          {['Tots', 'Favorits', ...uniqueCategoriesInDrills].map((cat) => (
            <button
              id={`chip-${cat}`}
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              type="button"
              className={`px-3 py-1.5 rounded-sm text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white border border-slate-900 shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {cat === 'Tots' ? 'TOTS' : cat === 'Favorits' ? '⭐ FAVORITS' : cat.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="text-[10px] text-slate-400 font-extrabold font-mono uppercase tracking-widest pl-1">
        Mostrant {filteredDrills.length} de {drills.length} exercicis
      </div>

      {/* EXERCISES GRID */}
      <div id="drills-grid-container" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredDrills.length === 0 ? (
          <div className="col-span-full text-center py-16 bg-white border border-slate-200 rounded-sm shadow-xs">
            <BookOpen size={48} className="text-slate-300 mx-auto mb-3" />
            <p className="text-slate-800 font-bold uppercase text-sm">No s’han trobat exercicis</p>
            <p className="text-slate-500 text-xs mt-1">Crea un exercici nou fent clic a "+ Crear Nou Exercici".</p>
          </div>
        ) : (
          filteredDrills.map((drill) => {
            const colors = getDrillColorProfile(drill);
            return (
              <div
                id={`drill-card-${drill.id}`}
                key={drill.id}
                className={`bg-white border rounded-sm transition p-4 flex flex-col gap-3 group shadow-xs hover:shadow-md ${colors.cardClass}`}
              >
                {/* Header row: title, category badge, actions */}
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-sm text-[8px] font-black uppercase tracking-wider ${colors.badgeClass}`}>
                        {drill.category}
                      </span>
                      {drill.concept && (
                        <span className={`px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase tracking-wider ${colors.conceptClass}`}>
                          {drill.concept}
                        </span>
                      )}
                      {drill.isOver15 && (
                        <span className="px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-150 flex items-center gap-0.5 select-none font-mono" title="Aquest exercici només és per a majors de 15 anys">
                          🚫 +15 ANYS
                        </span>
                      )}
                    </div>
                    <h3 
                      onClick={() => setSelectedDrillForOverlay(drill)}
                      title="Clica per veure el quadern de pista"
                      className="text-sm md:text-base font-black text-slate-900 uppercase tracking-tight group-hover:text-orange-600 cursor-pointer transition-colors"
                    >
                      {drill.title}
                    </h3>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0 select-none">
                    <button
                      id={`btn-fav-drill-${drill.id}`}
                      onClick={() => onToggleFavorite && onToggleFavorite(drill.id)}
                      title={favoriteDrillIds.includes(drill.id) ? "Treure de preferits" : "Afegir a preferits"}
                      className={`p-1.5 rounded-sm transition cursor-pointer border ${
                        favoriteDrillIds.includes(drill.id)
                          ? 'bg-amber-50 text-amber-500 border-amber-200'
                          : 'hover:bg-amber-50 text-slate-400 hover:text-amber-500 border-transparent hover:border-amber-200'
                      }`}
                    >
                      <Star size={14} fill={favoriteDrillIds.includes(drill.id) ? "currentColor" : "none"} />
                    </button>
                    <button
                      id={`btn-clone-drill-${drill.id}`}
                      onClick={() => handleCloneDrill(drill)}
                      title="Duplicar / Clonar exercici"
                      className="p-1.5 rounded-sm hover:bg-orange-50 text-slate-400 hover:text-orange-600 transition cursor-pointer border border-transparent hover:border-orange-200"
                    >
                      <Copy size={14} />
                    </button>
                    {onOpenCreator && (
                      <button
                        id={`btn-edit-drill-${drill.id}`}
                        onClick={() => onOpenCreator(drill)}
                        title="Obrir al Creador d'Exercicis"
                        className="p-1.5 rounded-sm hover:bg-slate-100 text-slate-400 hover:text-slate-900 transition cursor-pointer border border-transparent hover:border-slate-300"
                      >
                        <Edit size={14} />
                      </button>
                    )}
                    <button
                      id={`btn-delete-drill-${drill.id}`}
                      onClick={() => setDrillToDelete(drill)}
                      title="Esborrar de la biblioteca"
                      className="p-1.5 rounded-sm hover:bg-rose-50 text-slate-400 hover:text-red-700 transition cursor-pointer border border-transparent hover:border-rose-200"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Tactical board graphic preview */}
                <div 
                  onClick={() => setSelectedDrillForOverlay(drill)}
                  className="w-full bg-white border border-slate-200 rounded shadow-xs overflow-hidden p-1 relative cursor-pointer group-hover:border-orange-300 transition"
                >
                  <TacticalBoard boardState={drill.boardState || EMPTY_BOARD} onChange={NOOP_CHANGE} readOnly={true} />
                  {drill.boardStates && drill.boardStates.length > 1 && (
                    <div className="absolute bottom-2 right-2 bg-slate-900/90 text-[9px] text-white font-extrabold uppercase px-2 py-0.5 rounded tracking-widest font-mono shadow-xs">
                      {drill.boardStates.length} Grafismes
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed font-medium line-clamp-3">
                  {drill.description}
                </p>

                {/* Footer metadata */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[10px] text-slate-500 font-extrabold uppercase tracking-wider">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      <Clock size={12} className="text-slate-400" />
                      {drill.duration}′
                    </span>
                    <span className="flex items-center gap-1">
                      <Users size={12} className="text-slate-400" />
                      {drill.playersNeeded || 'X'} Jugadors
                    </span>
                  </div>
                  {drill.materials.length > 0 && (
                    <span className="flex items-center gap-1 text-slate-400 font-mono truncate max-w-[150px]">
                      <Wrench size={11} />
                      {drill.materials.slice(0, 2).join(', ')}
                    </span>
                  )}
                </div>

                {drill.objectives && drill.objectives.length > 0 && (
                  <div className="border-t border-slate-100 pt-2 mt-1">
                    <span className="text-[9px] font-black text-slate-400 tracking-widest uppercase block mb-1">OBJECTIUS DE PISTA:</span>
                    <ul className="space-y-1 text-xs text-slate-600 font-medium">
                      {drill.objectives.slice(0, 2).map((obj, index) => (
                        <li key={index} className="flex items-start gap-1">
                          <CheckCircle size={12} className="text-emerald-500 shrink-0 mt-0.5 font-bold" />
                          <span>{obj}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* ADD TO SESSION ACTION BUTTON */}
                <div className="pt-2.5 border-t border-slate-100 mt-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setSessionSelectorDrill(drill);
                      setSessionTargetId(selectedSessionId);
                      setSessionSelectorNote('');
                    }}
                    className="w-full py-2 px-3 bg-orange-500 hover:bg-orange-600 active:scale-[0.98] text-slate-950 font-black text-xs uppercase tracking-wider rounded-lg transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={15} strokeWidth={3} />
                    <span>Afegir a la Sessió</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* DETALL D'EXERCICI OVERLAY BOOKLET */}
      {selectedDrillForOverlay && (
        <DrillManualBooklet 
          drill={selectedDrillForOverlay} 
          onClose={() => setSelectedDrillForOverlay(null)} 
          onAddToSession={(targetSessId, note) => {
            if (onAddDrillToSession) {
              onAddDrillToSession(selectedDrillForOverlay.id, targetSessId, note);
            }
          }}
          allSessions={allSessions}
          selectedSessionId={selectedSessionId}
        />
      )}

      {/* SESSION SELECTOR MODAL FROM CARD CLICK */}
      {sessionSelectorDrill && (
        <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4 backdrop-blur-xs select-none">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-black">
                  <Plus size={20} strokeWidth={3} />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
                    Afegir a l'Entrenament
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Selecciona a quina sessió de la setmana vols assignar aquest exercici
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSessionSelectorDrill(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition cursor-pointer"
              >
                <span className="font-bold">✕</span>
              </button>
            </div>

            {/* SELECTED DRILL SUMMARY BOX */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
              <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider">Exercici de la biblioteca:</span>
              <h4 className="text-xs font-black text-slate-900 uppercase">{sessionSelectorDrill.title}</h4>
              <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                <span className="bg-orange-100 text-orange-800 px-2 py-0.5 rounded text-[9px] uppercase font-black">
                  {sessionSelectorDrill.category}
                </span>
                <span>•</span>
                <span>⏱️ {sessionSelectorDrill.duration}′ minuts</span>
                <span>•</span>
                <span>👥 {sessionSelectorDrill.playersNeeded || 'X'} jugadors</span>
              </div>
            </div>

            {/* SESSIONS LIST */}
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider block">
                Sessió de Destí:
              </span>
              
              {allSessions ? (
                Object.entries(allSessions)
                  .sort(([idA], [idB]) => {
                    const numA = /^dia(\d+)$/i.test(idA) ? parseInt(idA.replace(/^dia/i, ''), 10) : 9999;
                    const numB = /^dia(\d+)$/i.test(idB) ? parseInt(idB.replace(/^dia/i, ''), 10) : 9999;
                    if (numA !== numB) return numA - numB;
                    return idA.localeCompare(idB);
                  })
                  .map(([sessId, sess]) => {
                  const isSelected = sessId === sessionTargetId;
                  const isCurrentActiveGlobal = sessId === selectedSessionId;
                  const drillCount = sess.drills?.length || 0;
                  const totalMin = sess.drills?.reduce((acc, curr) => acc + (curr.duration || 10), 0) || 0;
                  const formatted = formatSessionOptionName(sessId, sess);

                  return (
                    <button
                      key={sessId}
                      type="button"
                      onClick={() => setSessionTargetId(sessId)}
                      className={`w-full p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`text-xs font-black uppercase truncate ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                            {formatted.title}
                          </span>
                          {isCurrentActiveGlobal && (
                            <span className="text-[8px] font-black uppercase bg-orange-500 text-slate-950 px-1.5 py-0.2 rounded font-mono">
                              ACTIVA
                            </span>
                          )}
                        </div>
                        <span className={`text-[10px] block font-medium ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                          {formatted.subtitle} • {drillCount} exercicis ({totalMin} min)
                        </span>
                      </div>
                      {isSelected && <span className="text-orange-400 font-black text-sm">✓</span>}
                    </button>
                  );
                })
              ) : (
                <div className="p-3 bg-slate-50 text-center text-xs text-slate-500 font-bold rounded-xl">
                  S'afegirà a la sessió actualment seleccionada.
                </div>
              )}
            </div>

            {/* OPTIONAL CUSTOM NOTE */}
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-slate-500 tracking-wider block">
                Anotació Tàctica / Observacions (Opcional):
              </label>
              <input
                type="text"
                placeholder="Ex: Centrar-nos en la primera passada de sortida..."
                value={sessionSelectorNote}
                onChange={(e) => setSessionSelectorNote(e.target.value)}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium text-slate-800"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSessionSelectorDrill(null)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs uppercase tracking-wider rounded-xl transition cursor-pointer"
              >
                Cancel·lar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onAddDrillToSession && sessionSelectorDrill) {
                    onAddDrillToSession(sessionSelectorDrill.id, sessionTargetId, sessionSelectorNote);
                    setSessionSelectorDrill(null);
                  }
                }}
                className="px-5 py-2.5 bg-orange-500 hover:bg-orange-600 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Plus size={16} strokeWidth={3} />
                <span>Confirmar i Afegir</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION DIALOG FOR DRILL DELETION */}
      {drillToDelete && (
        <div className="fixed inset-0 bg-slate-950/75 flex items-center justify-center p-4 z-50 backdrop-blur-xs select-none">
          <div className="bg-white border border-slate-100 rounded-2xl shadow-2xl p-6 max-w-sm w-full space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-2">
                <Trash2 size={24} />
              </div>
              <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">Esborrar Exercici?</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Estàs segur que vols eliminar permanentment l'exercici <strong className="text-slate-800">"{drillToDelete.title}"</strong> de la biblioteca de l'equip?
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onDeleteDrill(drillToDelete.id);
                  setDrillToDelete(null);
                  if (triggerToast) {
                    triggerToast(`🗑️ S'ha eliminat "${drillToDelete.title}" de la biblioteca.`);
                  }
                }}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer"
              >
                Sí, esborrar
              </button>
              <button
                type="button"
                onClick={() => setDrillToDelete(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer"
              >
                Cancel·lar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
