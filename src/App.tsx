import { useEffect, useState } from 'react';

type Mode = 'focus' | 'short' | 'long';

const durations: Record<Mode, number> = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
const labels: Record<Mode, string> = { focus: 'Foco', short: 'Pausa curta', long: 'Pausa longa' };

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remainder = (seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

export default function App() {
  const [mode, setMode] = useState<Mode>('focus');
  const [remaining, setRemaining] = useState(durations.focus);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState(0);

  useEffect(() => {
    document.title = `${formatTime(remaining)} · ${labels[mode]} | Pomodoro`;
    if (!running || remaining === 0) return;
    const timeout = window.setTimeout(() => {
      if (remaining === 1) {
        setRemaining(0);
        setRunning(false);
        if (mode === 'focus') setSessions((count) => count + 1);
      } else {
        setRemaining((time) => time - 1);
      }
    }, 1000);
    return () => window.clearTimeout(timeout);
  }, [mode, remaining, running]);

  function selectMode(nextMode: Mode) {
    setMode(nextMode);
    setRemaining(durations[nextMode]);
    setRunning(false);
  }

  function reset() {
    setRunning(false);
    setRemaining(durations[mode]);
  }

  function toggleTimer() {
    if (remaining === 0) {
      setRemaining(durations[mode]);
      setRunning(true);
      return;
    }
    setRunning((value) => !value);
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Pomodoro, início"><span className="brand-mark">P</span> pomodoro</a>
        <span className="session-count">{sessions} {sessions === 1 ? 'sessão concluída' : 'sessões concluídas'}</span>
      </header>

      <section className="timer-card" aria-labelledby="timer-heading">
        <p className="eyebrow">SEU TEMPO, COM INTENÇÃO</p>
        <h1 id="timer-heading">Um passo de cada vez.</h1>
        <div className="mode-picker" role="group" aria-label="Tipo de intervalo">
          {(Object.keys(labels) as Mode[]).map((key) => (
            <button key={key} className={mode === key ? 'mode active' : 'mode'} onClick={() => selectMode(key)} aria-pressed={mode === key}>
              {labels[key]}
            </button>
          ))}
        </div>

        <div className="clock" role="timer" aria-live="off">{formatTime(remaining)}</div>
        <p className="mode-caption">{mode === 'focus' ? 'Concentre-se em uma tarefa.' : 'Descanse antes do próximo ciclo.'}</p>
        <div className="controls">
          <button className="start-button" onClick={toggleTimer}>
            {running ? 'Pausar' : remaining === 0 ? 'Recomeçar' : 'Começar'}
          </button>
          <button className="reset-button" onClick={reset} aria-label="Reiniciar cronômetro">Reiniciar</button>
        </div>
        <p className="hint">Trabalhe por 25 minutos e faça uma pausa. Repita no seu ritmo.</p>
      </section>
      <footer>Feito para ajudar você a manter o foco.</footer>
    </main>
  );
}
