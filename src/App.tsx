import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, CalendarDays, Check, Clock3, Coffee, Moon, Play, RotateCcw, Settings2, Sun, Volume2, VolumeX, X } from 'lucide-react';

type Mode = 'focus' | 'short' | 'long';
type Theme = 'dark' | 'light';
type Durations = Record<Mode, number>;
type Session = { id: string; completedAt: string; duration: number; task: string };
type Preferences = { durations: Durations; dailyGoal: number; theme: Theme; sound: boolean; notifications: boolean };

const DEFAULT_PREFERENCES: Preferences = {
  durations: { focus: 25, short: 5, long: 15 }, dailyGoal: 4, theme: 'dark', sound: true, notifications: false,
};
const labels: Record<Mode, string> = { focus: 'Foco', short: 'Pausa curta', long: 'Pausa longa' };
const STORAGE = { preferences: 'pomodoro.preferences.v1', sessions: 'pomodoro.sessions.v1', task: 'pomodoro.task.v1' };

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE.preferences) || 'null') as Partial<Preferences> | null;
    if (!saved) return DEFAULT_PREFERENCES;
    return {
      ...DEFAULT_PREFERENCES,
      ...saved,
      durations: { ...DEFAULT_PREFERENCES.durations, ...saved.durations },
      dailyGoal: Math.min(24, Math.max(1, Number(saved.dailyGoal) || DEFAULT_PREFERENCES.dailyGoal)),
      theme: saved.theme === 'light' ? 'light' : 'dark',
    };
  } catch { return DEFAULT_PREFERENCES; }
}

function readSessions(): Session[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE.sessions) || '[]');
    return Array.isArray(saved) ? saved.filter((item): item is Session => item && typeof item.id === 'string' && typeof item.completedAt === 'string' && typeof item.duration === 'number') : [];
  } catch { return []; }
}

function dayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export default function App() {
  const [preferences, setPreferences] = useState(readPreferences);
  const [mode, setMode] = useState<Mode>('focus');
  const [remaining, setRemaining] = useState(() => readPreferences().durations.focus * 60);
  const [running, setRunning] = useState(false);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [sessions, setSessions] = useState(readSessions);
  const [task, setTask] = useState(() => localStorage.getItem(STORAGE.task) || '');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(true);
  const audioRef = useRef<AudioContext | null>(null);

  const todayCount = useMemo(() => sessions.filter((session) => dayKey(new Date(session.completedAt)) === dayKey(new Date())).length, [sessions]);
  const weekCount = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return sessions.filter((session) => new Date(session.completedAt).getTime() >= weekAgo).length;
  }, [sessions]);
  const progress = Math.min(100, (todayCount / preferences.dailyGoal) * 100);
  const activeDuration = preferences.durations[mode] * 60;

  useEffect(() => { localStorage.setItem(STORAGE.preferences, JSON.stringify(preferences)); document.documentElement.dataset.theme = preferences.theme; }, [preferences]);
  useEffect(() => { localStorage.setItem(STORAGE.sessions, JSON.stringify(sessions)); }, [sessions]);
  useEffect(() => { localStorage.setItem(STORAGE.task, task); }, [task]);

  useEffect(() => {
    document.title = `${formatTime(remaining)} · ${labels[mode]} | Pomodoro`;
    if (!running || endsAt === null) return;
    const update = () => {
      const secondsLeft = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemaining(secondsLeft);
      if (secondsLeft > 0) return;
      setRunning(false);
      setEndsAt(null);
      if (mode === 'focus') {
        const record: Session = { id: `${Date.now()}`, completedAt: new Date().toISOString(), duration: preferences.durations.focus, task: task.trim() };
        setSessions((current) => [record, ...current]);
      }
      if (preferences.sound) playChime();
      if (preferences.notifications && 'Notification' in window && Notification.permission === 'granted') {
        new Notification(mode === 'focus' ? 'Foco concluído!' : 'Pausa concluída!', { body: mode === 'focus' ? 'Ótimo trabalho. Faça uma pausa.' : 'Sua pausa terminou. Vamos voltar?', icon: '/favicon.svg' });
      }
    };
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [endsAt, mode, preferences, remaining, running, task]);

  function playChime() {
    try {
      const context = audioRef.current || new AudioContext();
      audioRef.current = context;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = 660;
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.8);
      oscillator.connect(gain); gain.connect(context.destination);
      oscillator.start(); oscillator.stop(context.currentTime + 0.82);
    } catch { /* Audio may be unavailable in a restricted browser. */ }
  }

  function chooseMode(nextMode: Mode) {
    setMode(nextMode); setRemaining(preferences.durations[nextMode] * 60); setRunning(false); setEndsAt(null);
  }

  function toggleTimer() {
    if (running) {
      setRemaining(Math.max(0, Math.ceil(((endsAt || Date.now()) - Date.now()) / 1000)));
      setRunning(false); setEndsAt(null); return;
    }
    const startFrom = remaining === 0 ? activeDuration : remaining;
    setRemaining(startFrom); setEndsAt(Date.now() + startFrom * 1000); setRunning(true);
    if (preferences.sound && !audioRef.current) { try { audioRef.current = new AudioContext(); } catch { /* Optional sound. */ } }
  }

  function resetTimer() { setRunning(false); setEndsAt(null); setRemaining(activeDuration); }

  function toggleTheme() { setPreferences((current) => ({ ...current, theme: current.theme === 'dark' ? 'light' : 'dark' })); }

  async function toggleNotifications() {
    if (!('Notification' in window)) return;
    let permission = Notification.permission;
    if (permission === 'default') permission = await Notification.requestPermission();
    setPreferences((current) => ({ ...current, notifications: permission === 'granted' ? !current.notifications : false }));
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || settingsOpen || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === 'Space') { event.preventDefault(); toggleTimer(); }
      if (event.key.toLowerCase() === 'r') resetTimer();
      if (event.key === '1') chooseMode('focus');
      if (event.key === '2') chooseMode('short');
      if (event.key === '3') chooseMode('long');
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Pomodoro, início"><span className="brand-mark">P</span> pomodoro</a>
        <div className="top-actions">
          <span className="session-count"><Check size={15} /> {todayCount} {todayCount === 1 ? 'sessão hoje' : 'sessões hoje'}</span>
          <button className="icon-button" onClick={toggleTheme} aria-label={preferences.theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'} title="Alternar tema">{preferences.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button className="icon-button" onClick={() => setSettingsOpen(true)} aria-label="Abrir configurações" title="Configurações"><Settings2 size={18} /></button>
        </div>
      </header>

      <div className="dashboard">
        <section className="timer-card" aria-labelledby="timer-heading">
          <p className="eyebrow">SEU TEMPO, COM INTENÇÃO</p>
          <h1 id="timer-heading">Um passo de cada vez.</h1>
          <label className="task-field"><span>FOCO DE AGORA</span><input value={task} onChange={(event) => setTask(event.target.value)} placeholder="No que você vai trabalhar?" maxLength={100} /></label>
          <div className="mode-picker" role="group" aria-label="Tipo de intervalo">
            {(Object.keys(labels) as Mode[]).map((key) => (
              <button key={key} className={mode === key ? 'mode active' : 'mode'} onClick={() => chooseMode(key)} aria-pressed={mode === key}>
                {key === 'focus' ? <Clock3 size={14} /> : <Coffee size={14} />}{labels[key]}
              </button>
            ))}
          </div>
          <div className="clock" role="timer" aria-live="off">{formatTime(remaining)}</div>
          <p className="mode-caption">{mode === 'focus' ? task.trim() || 'Concentre-se em uma tarefa.' : 'Descanse antes do próximo ciclo.'}</p>
          <div className="controls">
            <button className="start-button" onClick={toggleTimer}>{running ? <><span className="pause-glyph">Ⅱ</span> Pausar</> : <><Play size={16} fill="currentColor" /> {remaining === 0 ? 'Começar próxima' : remaining < activeDuration ? 'Retomar' : 'Começar'}</>}</button>
            <button className="reset-button" onClick={resetTimer} aria-label="Reiniciar cronômetro"><RotateCcw size={14} /> Reiniciar <kbd>R</kbd></button>
          </div>
          <p className="hint">Espaço para pausar ou retomar <span>·</span> 1, 2, 3 para trocar de modo</p>
        </section>

        <aside className="stats-column" aria-label="Resumo de produtividade">
          <section className="stat-card goal-card">
            <div className="card-heading"><span className="stat-icon"><Check size={17} /></span><span>Meta diária</span><button className="text-button" onClick={() => setSettingsOpen(true)}>Editar</button></div>
            <p className="goal-value">{todayCount}<span> / {preferences.dailyGoal} sessões</span></p>
            <div className="progress-track" role="progressbar" aria-label="Progresso da meta diária" aria-valuemin={0} aria-valuemax={preferences.dailyGoal} aria-valuenow={Math.min(todayCount, preferences.dailyGoal)}><span style={{ width: `${progress}%` }} /></div>
            <p className="muted-text">{todayCount >= preferences.dailyGoal ? 'Meta concluída. Parabéns!' : `Faltam ${preferences.dailyGoal - todayCount} ${preferences.dailyGoal - todayCount === 1 ? 'sessão' : 'sessões'} para sua meta.`}</p>
          </section>

          <section className="stat-card week-card">
            <div className="card-heading"><span className="stat-icon"><CalendarDays size={17} /></span><span>Últimos 7 dias</span></div>
            <p className="goal-value">{weekCount}<span> sessões concluídas</span></p>
            <p className="muted-text">Cada sessão conta. Continue no seu ritmo.</p>
          </section>

          <section className="stat-card history-card">
            <button className="card-heading history-toggle" onClick={() => setShowHistory((value) => !value)} aria-expanded={showHistory}><span className="stat-icon"><Clock3 size={17} /></span><span>Histórico recente</span><span className="history-total">{sessions.length}</span></button>
            {showHistory && (sessions.length === 0 ? <p className="empty-history">Suas sessões concluídas aparecerão aqui.</p> : <ul className="history-list">{sessions.slice(0, 5).map((session) => <li key={session.id}><span className="history-dot" /><div className="history-copy"><strong>{session.task || 'Sessão de foco'}</strong><span>{new Date(session.completedAt).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></div><span className="history-duration">{session.duration} min</span></li>)}</ul>)}
          </section>
        </aside>
      </div>
      <footer><span>Feito para ajudar você a manter o foco.</span><span className="footer-tools"><span><Volume2 size={14} /> Som {preferences.sound ? 'ativo' : 'desativado'}</span><button className="footer-toggle" onClick={() => setPreferences((current) => ({ ...current, sound: !current.sound }))} aria-label={preferences.sound ? 'Desativar som' : 'Ativar som'}>{preferences.sound ? <VolumeX size={15} /> : <Volume2 size={15} />}</button><button className="footer-toggle" onClick={toggleNotifications} aria-label={preferences.notifications ? 'Desativar notificações' : 'Ativar notificações'} title="Notificações">{preferences.notifications ? <Bell size={15} /> : <BellOff size={15} />}</button></span></footer>

      {settingsOpen && <SettingsDialog preferences={preferences} onClose={() => setSettingsOpen(false)} onSave={(next) => { setPreferences(next); setRemaining(next.durations[mode] * 60); setRunning(false); setEndsAt(null); }} />}
    </main>
  );
}

function SettingsDialog({ preferences, onClose, onSave }: { preferences: Preferences; onClose: () => void; onSave: (preferences: Preferences) => void }) {
  const [draft, setDraft] = useState(preferences);
  function updateDuration(mode: Mode, value: string) {
    const number = Math.min(120, Math.max(1, Number(value) || 1));
    setDraft((current) => ({ ...current, durations: { ...current.durations, [mode]: number } }));
  }
  useEffect(() => {
    function onEscape(event: KeyboardEvent) { if (event.key === 'Escape') onClose(); }
    window.addEventListener('keydown', onEscape); return () => window.removeEventListener('keydown', onEscape);
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
    <div className="dialog-header"><div><p className="eyebrow">AJUSTE AO SEU RITMO</p><h2 id="settings-title">Configurações</h2></div><button className="icon-button" onClick={onClose} aria-label="Fechar configurações"><X size={18} /></button></div>
    <div className="settings-section"><h3><Clock3 size={16} /> Duração dos intervalos</h3><div className="duration-grid">{(['focus', 'short', 'long'] as Mode[]).map((key) => <label key={key}>{labels[key]}<span className="number-input"><input type="number" min={1} max={120} value={draft.durations[key]} onChange={(event) => updateDuration(key, event.target.value)} /><span>min</span></span></label>)}</div><p className="settings-note">Escolha de 1 a 120 minutos para cada intervalo.</p></div>
    <div className="settings-section"><h3><Check size={16} /> Sua meta diária</h3><label className="goal-setting">Sessões de foco por dia <span className="number-input"><input type="number" min={1} max={24} value={draft.dailyGoal} onChange={(event) => setDraft((current) => ({ ...current, dailyGoal: Math.min(24, Math.max(1, Number(event.target.value) || 1)) }))} /><span>sessões</span></span></label></div>
    <div className="dialog-actions"><button className="cancel-button" onClick={onClose}>Cancelar</button><button className="start-button save-button" onClick={() => { onSave(draft); onClose(); }}>Salvar alterações</button></div>
  </section></div>;
}
