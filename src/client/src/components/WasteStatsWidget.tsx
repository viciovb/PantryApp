import React from 'react';
import { Leaf, Utensils, Trash2, TrendingUp, AlertOctagon, Check, Pencil } from 'lucide-react';
import { WasteStats, WasteLog } from '../types.js';

interface WasteStatsWidgetProps {
  stats: WasteStats | null;
  onRefresh?: () => void;
  onEditLog?: (log: WasteLog) => void;
  onDeleteLog?: (id: number) => void;
}

export const WasteStatsWidget: React.FC<WasteStatsWidgetProps> = ({
  stats,
  onEditLog,
  onDeleteLog
}) => {
  if (!stats) return null;

  const { totalLogged, consumedCount, wastedCount, savedRate, wasteRate, reasonsBreakdown, recentLogs } = stats;

  return (
    <div className="bg-white dark:bg-slate-800/90 rounded-3xl border border-slate-200/80 dark:border-slate-700/80 p-5 sm:p-6 shadow-sm space-y-6 transition-colors">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-700">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Leaf className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">
              Impatto & Anti-Spreco (Food Waste Tracker)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Monitora i consumi ed evita gli sprechi della tua dispensa
            </p>
          </div>
        </div>

        {totalLogged > 0 && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200/60 dark:border-emerald-800/60 self-start sm:self-auto">
            <span>Tasso di cibo consumato: {savedRate}%</span>
          </div>
        )}
      </div>

      {totalLogged === 0 ? (
        <div className="py-6 text-center">
          <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center mx-auto mb-2 text-emerald-600 dark:text-emerald-400">
            <Check className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Nessun alimento registrato come consumato o sprecato
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-sm mx-auto">
            Quando finisci o rimuovi un prodotto dalla dispensa, registra se è stato consumato o sprecato per monitorare le statistiche!
          </p>
        </div>
      ) : (
        <>
          {/* 3 Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {/* Consumed */}
            <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40">
              <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 mb-1">
                <span className="text-xs font-bold uppercase tracking-wider">Consumati</span>
                <Utensils className="w-4 h-4" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-slate-100">{consumedCount}</p>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                {savedRate}% dei prodotti totali
              </p>
            </div>

            {/* Wasted */}
            <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/40">
              <div className="flex items-center justify-between text-rose-600 dark:text-rose-400 mb-1">
                <span className="text-xs font-bold uppercase tracking-wider">Sprecati</span>
                <Trash2 className="w-4 h-4" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-slate-100">{wastedCount}</p>
              <p className="text-[11px] text-rose-700 dark:text-rose-400 mt-0.5">
                {wasteRate}% di tasso di spreco
              </p>
            </div>

            {/* Savings Score */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
                <span className="text-xs font-bold uppercase tracking-wider">Salvataggio</span>
                <TrendingUp className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-slate-100">{savedRate}%</p>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full mt-2 overflow-hidden">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(savedRate, 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Causes of waste and Recent activity */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {/* Reasons breakdown */}
            <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-700/60 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <AlertOctagon className="w-3.5 h-3.5 text-amber-500" />
                Cause di Spreco
              </h4>
              {reasonsBreakdown.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500 italic py-2">
                  Nessun prodotto sprecato registrato! 👏
                </p>
              ) : (
                <div className="space-y-1.5 pt-1">
                  {reasonsBreakdown.map((r, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">{r.reason}</span>
                      <span className="font-bold px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                        {r.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent logs */}
            <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-700/60 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Ultime Registrazioni
              </h4>
              {recentLogs.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500 italic py-2">
                  Nessuna attività recente.
                </p>
              ) : (
                <div className="space-y-1.5 pt-1 max-h-36 overflow-y-auto">
                  {recentLogs.slice(0, 4).map(log => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between text-xs p-1.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/50"
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span>{log.action === 'consumed' ? '🍽️' : '🗑️'}</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {log.name}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          ({log.quantity} {log.unit})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md ${
                            log.action === 'consumed'
                              ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60'
                              : 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60'
                          }`}
                        >
                          {log.action === 'consumed' ? 'Consumato' : log.reason || 'Spreco'}
                        </span>
                        {onEditLog && (
                          <button
                            type="button"
                            onClick={() => onEditLog(log)}
                            aria-label="Edit entry"
                            title="Edit entry"
                            className="p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-700/60 rounded-md transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        )}
                        {onDeleteLog && (
                          <button
                            type="button"
                            onClick={() => {
                              const confirmed = typeof window !== 'undefined' && typeof window.confirm === 'function'
                                ? window.confirm(`Delete activity log for "${log.name}"?`)
                                : true;
                              if (confirmed) {
                                onDeleteLog(log.id);
                              }
                            }}
                            aria-label="Delete entry"
                            title="Delete entry"
                            className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-700/60 rounded-md transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
