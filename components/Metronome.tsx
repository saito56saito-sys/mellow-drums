
"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Square, Minus, Plus } from "lucide-react";

export default function Metronome() {
  const [bpm, setBpm] = useState(100);
  const [beatsPerBar, setBeatsPerBar] = useState(4);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeBeat, setActiveBeat] = useState(-1);

  const audioRef = useRef<AudioContext | null>(null);
  const schedulerRef = useRef<number | null>(null);
  const nextNoteTimeRef = useRef(0);
  const beatRef = useRef(0);
  const bpmRef = useRef(bpm);
  const beatsRef = useRef(beatsPerBar);
  const visualTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  bpmRef.current = bpm;
  beatsRef.current = beatsPerBar;

  function playClick(time: number, isAccent: boolean) {
    const audio = audioRef.current;
    if (!audio) return;

    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = isAccent ? 1500 : 1000;

    gain.gain.setValueAtTime(isAccent ? 0.5 : 0.25, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);

    oscillator.connect(gain);
    gain.connect(audio.destination);

    oscillator.start(time);
    oscillator.stop(time + 0.05);
  }

  function scheduleNote(time: number, beat: number) {
    playClick(time, beat === 0);

    const audio = audioRef.current;
    if (!audio) return;

    const delay = Math.max(0, (time - audio.currentTime) * 1000);

    const timer = setTimeout(() => {
      setActiveBeat(beat);
      visualTimersRef.current = visualTimersRef.current.filter(
        (item) => item !== timer
      );
    }, delay);

    visualTimersRef.current.push(timer);
  }

  async function startMetronome() {
    if (isPlaying) return;

    const AudioContextClass = window.AudioContext;
    const audio = new AudioContextClass();
    audioRef.current = audio;

    await audio.resume();

    beatRef.current = 0;
    nextNoteTimeRef.current = audio.currentTime + 0.05;
    setActiveBeat(-1);
    setIsPlaying(true);

    function scheduler() {
      const currentAudio = audioRef.current;
      if (!currentAudio) return;

      while (
        nextNoteTimeRef.current <
        currentAudio.currentTime + 0.1
      ) {
        const beat = beatRef.current;

        scheduleNote(nextNoteTimeRef.current, beat);

        nextNoteTimeRef.current += 60 / bpmRef.current;
        beatRef.current = (beat + 1) % beatsRef.current;
      }
    }

    scheduler();
    schedulerRef.current = window.setInterval(scheduler, 25);
  }

  async function stopMetronome() {
    if (schedulerRef.current !== null) {
      window.clearInterval(schedulerRef.current);
      schedulerRef.current = null;
    }

    visualTimersRef.current.forEach(clearTimeout);
    visualTimersRef.current = [];

    if (audioRef.current) {
      await audioRef.current.close();
      audioRef.current = null;
    }

    setIsPlaying(false);
    setActiveBeat(-1);
  }

  useEffect(() => {
    return () => {
      if (schedulerRef.current !== null) {
        window.clearInterval(schedulerRef.current);
      }

      visualTimersRef.current.forEach(clearTimeout);

      if (audioRef.current) {
        void audioRef.current.close();
      }
    };
  }, []);

  function changeBpm(amount: number) {
    setBpm((current) => Math.min(240, Math.max(40, current + amount)));
  }

  return (
    <div className="mx-auto w-full max-w-xl rounded-3xl border border-pink-100 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 text-center">
        <p className="text-sm font-medium tracking-widest text-pink-400">
          M E T R O N O M E
        </p>
        <h2 className="mt-2 text-2xl font-bold text-gray-800">
          メトロノーム
        </h2>
        <p className="mt-1 text-sm text-gray-400">
          自分のペースで、ひとつずつ。
        </p>
      </div>

      <div className="mb-7 flex justify-center gap-3">
        {Array.from({ length: beatsPerBar }, (_, index) => (
          <div
            key={index}
            className={`h-4 w-4 rounded-full transition-all duration-100 ${
              activeBeat === index
                ? index === 0
                  ? "scale-125 bg-pink-500"
                  : "scale-125 bg-violet-400"
                : "bg-pink-100"
            }`}
          />
        ))}
      </div>

      <div className="mb-6 text-center">
        <div className="flex items-center justify-center gap-5">
          <button
            onClick={() => changeBpm(-1)}
            disabled={bpm <= 40}
            aria-label="BPMを1下げる"
            className="rounded-full bg-pink-50 p-3 text-pink-500 transition hover:bg-pink-100 disabled:opacity-40"
          >
            <Minus size={20} />
          </button>

          <div className="min-w-32">
            <div className="text-6xl font-bold tabular-nums text-gray-800">
              {bpm}
            </div>
            <div className="mt-1 text-sm tracking-widest text-gray-400">
              BPM
            </div>
          </div>

          <button
            onClick={() => changeBpm(1)}
            disabled={bpm >= 240}
            aria-label="BPMを1上げる"
            className="rounded-full bg-pink-50 p-3 text-pink-500 transition hover:bg-pink-100 disabled:opacity-40"
          >
            <Plus size={20} />
          </button>
        </div>

        <input
          type="range"
          min="40"
          max="240"
          value={bpm}
          onChange={(event) => setBpm(Number(event.target.value))}
          className="mt-6 w-full accent-pink-400"
          aria-label="テンポ"
        />

        <div className="mt-1 flex justify-between text-xs text-gray-400">
          <span>40</span>
          <span>240</span>
        </div>
      </div>

      <div className="mb-7">
        <label className="mb-3 block text-center text-sm font-medium text-gray-500">
          拍子
        </label>
        <div className="flex justify-center gap-2">
          {[2, 3, 4, 5, 6, 7].map((value) => (
            <button
              key={value}
              onClick={() => {
                setBeatsPerBar(value);
                beatRef.current = 0;
                setActiveBeat(-1);
              }}
              className={`h-10 w-10 rounded-xl text-sm font-semibold transition ${
                beatsPerBar === value
                  ? "bg-pink-400 text-white shadow-sm"
                  : "bg-pink-50 text-gray-500 hover:bg-pink-100"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
        <p className="mt-2 text-center text-xs text-gray-400">
          {beatsPerBar}/4 拍子
        </p>
      </div>

      <button
        onClick={isPlaying ? stopMetronome : startMetronome}
        className={`flex w-full items-center justify-center gap-2 rounded-2xl py-4 font-semibold text-white shadow-sm transition ${
          isPlaying
            ? "bg-violet-400 hover:bg-violet-500"
            : "bg-pink-400 hover:bg-pink-500"
        }`}
      >
        {isPlaying ? <Square size={18} /> : <Play size={20} />}
        {isPlaying ? "ストップ" : "スタート"}
      </button>

      <p className="mt-4 text-center text-xs text-gray-400">
        1拍目は少し高い音でお知らせするよ
      </p>
    </div>
  );
}
