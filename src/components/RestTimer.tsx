"use client";

import { SkipForward, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type RestState = { endsAt: number; seconds: number };

const soundKey = "coreup.rest.sound";
// Se o celular ficou bloqueado e o descanso acabou faz tempo, avisar com som só atrapalha.
const lateToleranceMs = 5000;
let audio: AudioContext | null = null;

// O navegador só libera som depois de um toque, então isto roda no clique que conclui a série.
export function prepareRestSound() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
  } catch {
    audio = null;
  }
}

function playBeep() {
  if (!audio) {
    return;
  }

  [0, 0.22, 0.44].forEach((delay, index) => {
    const oscillator = audio!.createOscillator();
    const gain = audio!.createGain();
    const start = audio!.currentTime + delay;
    oscillator.frequency.value = index === 2 ? 1175 : 880;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.3, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
    oscillator.connect(gain).connect(audio!.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.2);
  });
}

function readSound() {
  try {
    return window.localStorage.getItem(soundKey) !== "off";
  } catch {
    return true;
  }
}

function formatClock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function RestTimer({
  rest,
  now,
  onAdjust,
  onFinish
}: {
  rest: RestState;
  now: number;
  onAdjust: (seconds: number) => void;
  onFinish: () => void;
}) {
  const [sound, setSound] = useState(readSound);
  const finished = useRef(false);
  const remaining = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  const progress = Math.min(1, Math.max(0, remaining / Math.max(1, rest.seconds)));

  useEffect(() => {
    if (remaining > 0) {
      finished.current = false;
      return;
    }

    if (finished.current) {
      return;
    }

    finished.current = true;

    if (Date.now() - rest.endsAt < lateToleranceMs) {
      navigator.vibrate?.([250, 120, 250]);
      if (sound) playBeep();
    }

    onFinish();
  }, [onFinish, remaining, rest.endsAt, sound]);

  function toggleSound() {
    const next = !sound;
    setSound(next);

    try {
      window.localStorage.setItem(soundKey, next ? "on" : "off");
    } catch {
      // Sem armazenamento local a escolha vale só para este treino.
    }
  }

  return (
    <div className="mb-3 border-b border-white/[0.08] pb-3">
      <div className="flex items-center gap-2">
        <div aria-label={`Descanso: faltam ${remaining} segundos`} className="min-w-0 flex-1" role="timer">
          <p className="text-xs text-white/60">Descanso</p>
          <p className="text-2xl font-semibold leading-tight tabular-nums">{formatClock(remaining)}</p>
        </div>
        <button
          aria-label="Diminuir 15 segundos"
          className="h-10 rounded-xl border border-white/10 px-2.5 text-sm tabular-nums text-white/85 transition hover:bg-white/[0.06]"
          onClick={() => onAdjust(-15)}
          type="button"
        >
          −15s
        </button>
        <button
          aria-label="Aumentar 15 segundos"
          className="h-10 rounded-xl border border-white/10 px-2.5 text-sm tabular-nums text-white/85 transition hover:bg-white/[0.06]"
          onClick={() => onAdjust(15)}
          type="button"
        >
          +15s
        </button>
        <button
          aria-label="Som do descanso"
          aria-pressed={sound}
          className="grid size-10 shrink-0 place-items-center rounded-xl text-white/70 transition hover:bg-white/[0.06] hover:text-white"
          onClick={toggleSound}
          title={sound ? "Desligar som" : "Ligar som"}
          type="button"
        >
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
        <button
          aria-label="Pular descanso"
          className="grid size-10 shrink-0 place-items-center rounded-xl text-accent transition hover:bg-white/[0.06]"
          onClick={onFinish}
          title="Pular descanso"
          type="button"
        >
          <SkipForward size={18} />
        </button>
      </div>
      <div aria-hidden="true" className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.08]">
        <div className="bar-fill h-full rounded-full transition-[width] duration-1000 ease-linear" style={{ width: `${progress * 100}%` }} />
      </div>
    </div>
  );
}
