/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, Gamepad2, Skull } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactPlayer from 'react-player';

// --- Constants & Types ---

const GRID_SIZE = 20;
const INITIAL_SNAKE = [{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }];
const INITIAL_DIRECTION = { x: 0, y: -1 };
const BASE_SPEED = 150;

// Web Audio Synth for SFX
const playSynthSFX = (type: 'eat' | 'death' | 'start', volume: number) => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume * 0.3, now);

    if (type === 'eat') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(1200, now + 0.05);
      osc.frequency.exponentialRampToValueAtTime(1600, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'death') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (type === 'start') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(400, now);
      gain.gain.setValueAtTime(volume * 0.2, now);
      gain.gain.setValueAtTime(0.01, now + 0.05);
      osc.frequency.setValueAtTime(600, now + 0.1);
      gain.gain.setValueAtTime(volume * 0.2, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  } catch (e) {
    console.warn('AudioContext failed:', e);
  }
};

interface Point {
  x: number;
  y: number;
}

interface Track {
  id: number;
  title: string;
  artist: string;
  duration: string;
  url: string;
  genre: string;
}

const TRACKS: Track[] = [
  {
    id: 1,
    title: "Blinding Lights",
    artist: "The Weeknd",
    duration: "3:22",
    url: "https://www.youtube.com/watch?v=ucRKHsae4Qw",
    genre: "Synthpop"
  },
  {
    id: 2,
    title: "Resonance",
    artist: "HOME",
    duration: "3:32",
    url: "https://www.youtube.com/watch?v=VOLKJJvfAbg",
    genre: "Synthwave"
  },
  {
    id: 3,
    title: "Nightcall",
    artist: "Kavinsky",
    duration: "4:18",
    url: "https://www.youtube.com/watch?v=GX9x62kFsVU",
    genre: "Outrun"
  }
];

const Player = ReactPlayer as any;

export default function App() {
  // --- Game State ---
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [direction, setDirection] = useState<Point>(INITIAL_DIRECTION);
  const [food, setFood] = useState<Point>({ x: 5, y: 5 });
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameRunning, setGameRunning] = useState(false);
  const [highScore, setHighScore] = useState(0);

  // --- Audio State ---
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const playerRef = useRef<any>(null);

  const currentTrack = TRACKS[currentTrackIndex];

  // --- Game Logic ---
  const generateFood = useCallback((currentSnake: Point[]) => {
    let newFood;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
      if (!currentSnake.some(seg => seg.x === newFood!.x && seg.y === newFood!.y)) break;
    }
    return newFood;
  }, []);

  const resetGame = () => {
    setSnake(INITIAL_SNAKE);
    setDirection(INITIAL_DIRECTION);
    setFood(generateFood(INITIAL_SNAKE));
    setScore(0);
    setGameOver(false);
    setGameRunning(true);
    playSynthSFX('start', volume);
  };

  const moveSnake = useCallback(() => {
    if (gameOver || !gameRunning) return;

    setSnake(prevSnake => {
      const head = prevSnake[0];
      const newHead = {
        x: (head.x + direction.x + GRID_SIZE) % GRID_SIZE,
        y: (head.y + direction.y + GRID_SIZE) % GRID_SIZE
      };

      if (prevSnake.some(seg => seg.x === newHead.x && seg.y === newHead.y)) {
        setGameOver(true);
        setGameRunning(false);
        playSynthSFX('death', volume);
        if (score > highScore) setHighScore(score);
        return prevSnake;
      }

      const newSnake = [newHead, ...prevSnake];

      if (newHead.x === food.x && newHead.y === food.y) {
        setScore(s => s + 10);
        setFood(generateFood(newSnake));
        playSynthSFX('eat', volume);
      } else {
        newSnake.pop();
      }

      return newSnake;
    });
  }, [direction, food, gameOver, gameRunning, generateFood, score, highScore, volume]);

  useEffect(() => {
    const handleKeydown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowUp': if (direction.y !== 1) setDirection({ x: 0, y: -1 }); break;
        case 'ArrowDown': if (direction.y !== -1) setDirection({ x: 0, y: 1 }); break;
        case 'ArrowLeft': if (direction.x !== 1) setDirection({ x: -1, y: 0 }); break;
        case 'ArrowRight': if (direction.x !== -1) setDirection({ x: 1, y: 0 }); break;
        case ' ': if (gameOver) resetGame(); else setGameRunning(p => !p); break;
      }
    };
    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  }, [direction, gameOver, volume]);

  useEffect(() => {
    const interval = setInterval(moveSnake, Math.max(50, BASE_SPEED - (score / 10) * 2));
    return () => clearInterval(interval);
  }, [moveSnake, score]);

  const skipTrack = (dir: number) => {
    setCurrentTrackIndex(prev => (prev + dir + TRACKS.length) % TRACKS.length);
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const formatTime = (time: number) => {
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-screen w-full p-8 gap-6 font-sans">
      {/* @ts-ignore */}
      <div className="hidden">
        <Player
          ref={playerRef}
          url={currentTrack.url}
          playing={isPlaying}
          volume={volume}
          onProgress={(progress: any) => setCurrentTime(progress.playedSeconds)}
          onDuration={(d: any) => setDuration(d)}
          onEnded={() => skipTrack(1)}
        />
      </div>

      {/* Header */}
      <div className="flex justify-between items-end border-b border-cyan-900/50 pb-4">
        <div className="flex flex-col">
          <h1 className="text-5xl font-black italic tracking-tighter neon-cyan">SYNTH-SNAKE</h1>
          <p className="text-xs uppercase tracking-[0.3em] opacity-50">Neural Audio & Visual Synthesis v2.0</p>
        </div>
        
        <div className="flex gap-12">
          <div className="text-right">
            <div className="text-[10px] uppercase opacity-40">Current Score</div>
            <div className="text-3xl font-mono neon-pink">
              {score.toString().padStart(5, '0')}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase opacity-40">Local Best</div>
            <div className="text-3xl font-mono opacity-80">
              {highScore.toString().padStart(5, '0')}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 gap-6 overflow-hidden">
        {/* Sidebar */}
        <div className="w-64 flex flex-col gap-4">
          <div className="glass p-4 rounded-xl flex-1 backdrop-blur-md">
            <h2 className="text-xs font-bold uppercase mb-4 opacity-70 border-b border-white/10 pb-2">Audio Queue</h2>
            <div className="space-y-4">
              {TRACKS.map((track, idx) => (
                <div 
                  key={track.id}
                  onClick={() => { setCurrentTrackIndex(idx); setIsPlaying(true); }}
                  className={`p-3 rounded-lg cursor-pointer transition-all duration-300 ${
                    idx === currentTrackIndex 
                      ? 'border-l-2 border-pink-500 bg-pink-500/10' 
                      : 'hover:bg-white/5 opacity-80'
                  }`}
                >
                  <div className="text-sm font-bold">{track.title}</div>
                  <div className="text-[10px] opacity-60">{track.artist} • {track.duration}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass p-4 rounded-xl h-48 flex items-center justify-center backdrop-blur-md">
            <div className="w-full space-y-4">
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] opacity-50 uppercase">
                  <span>Sync Rate</span>
                  <span>{Math.min(99, 80 + (score % 20))}%</span>
                </div>
                <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(99, 80 + (score % 20))}%` }}
                    className="h-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[10px] opacity-50 uppercase">
                  <span>Game Speed</span>
                  <span>{(1 + score / 100).toFixed(1)}x</span>
                </div>
                <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, 40 + score / 2)}%` }}
                    className="h-full bg-pink-500 shadow-[0_0_8px_#ec4899]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <Gamepad2 size={14} className="text-cyan-400" />
                <span className="text-[10px] opacity-50 uppercase tracking-widest font-bold">Status: {gameRunning ? 'Nominal' : 'Paused'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Game Area */}
        <div className="flex-1 neon-border rounded-2xl relative overflow-hidden bg-black grid-pattern flex items-center justify-center cursor-none group">
          <div className="absolute top-4 right-4 bg-black/80 px-3 py-1 rounded border border-white/20 text-[10px] font-mono text-cyan-400 z-10">
            SYSTEM_LINK: {gameRunning ? 'ACTIVE' : 'STANDBY'}
          </div>

          {!gameRunning && !gameOver && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40 backdrop-blur-sm">
              <button 
                onClick={() => { setGameRunning(true); playSynthSFX('start', volume); }}
                className="px-8 py-3 rounded border border-cyan-400 text-cyan-400 uppercase tracking-widest hover:bg-cyan-400/20 transition-all font-bold"
              >
                Engage Neural Link
              </button>
            </div>
          )}

          {gameOver && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 backdrop-blur-md">
              <Skull size={48} className="text-pink-500 mb-4 animate-pulse" />
              <h3 className="text-4xl font-black italic text-white mb-2 tracking-tighter text-center px-4 uppercase">
                Ngl dude, Skill Issue :c
              </h3>
              <p className="text-pink-500 font-mono text-sm mb-6 uppercase tracking-widest">Score: {score.toString().padStart(5, '0')}</p>
              <button 
                onClick={resetGame}
                className="px-10 py-4 rounded-full bg-pink-500 text-white font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_20px_#ff00ff]"
              >
                Re-Sync
              </button>
            </div>
          )}

          {/* Snake Canvas */}
          <div className="w-[500px] h-[500px] relative border border-white/5 bg-black/20">
            <AnimatePresence>
              <motion.div
                key={`food-${food.x}-${food.y}`}
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                style={{
                  left: `${(food.x / GRID_SIZE) * 100}%`,
                  top: `${(food.y / GRID_SIZE) * 100}%`,
                  width: `${100 / GRID_SIZE}%`,
                  height: `${100 / GRID_SIZE}%`,
                }}
                className="absolute bg-pink-500 rounded-full shadow-[0_0_15px_#ff00ff] z-10"
              />

              {snake.map((seg, i) => (
                <div
                  key={`${i}-${seg.x}-${seg.y}`}
                  style={{
                    left: `${(seg.x / GRID_SIZE) * 100}%`,
                    top: `${(seg.y / GRID_SIZE) * 100}%`,
                    width: `${100 / GRID_SIZE}%`,
                    height: `${100 / GRID_SIZE}%`,
                    opacity: 1 - (i / snake.length) * 0.5
                  }}
                  className={`absolute neon-lime rounded-sm transition-all duration-100 ${i === 0 ? 'z-20' : 'z-15'}`}
                />
              ))}
            </AnimatePresence>
          </div>

          <div className="absolute bottom-4 left-4 flex gap-1 opacity-40">
            {[...Array(8)].map((_, i) => (
              <motion.div
                key={i}
                animate={{ height: isPlaying ? [10, 40, 20, 50, 15][i % 5] : 5 }}
                transition={{ repeat: Infinity, duration: 0.5 + Math.random(), ease: "easeInOut" }}
                className="w-1 bg-cyan-400"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Player Controls */}
      <div className="h-28 glass rounded-2xl flex items-center px-8 justify-between mt-auto backdrop-blur-xl">
        <div className="flex items-center gap-4 w-1/4">
          <motion.div 
            animate={{ rotate: isPlaying ? 360 : 0 }}
            transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
            className="w-14 h-14 bg-gradient-to-br from-pink-500 to-cyan-500 rounded-xl shadow-lg border border-white/20 flex items-center justify-center"
          >
            <div className="w-4 h-4 bg-black rounded-full border border-white/20" />
          </motion.div>
          <div>
            <div className="text-sm font-bold">{currentTrack.title}</div>
            <div className="text-xs opacity-50">{currentTrack.artist}</div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-3 flex-1">
          <div className="flex items-center gap-8">
            <button onClick={() => skipTrack(-1)} className="opacity-50 hover:opacity-100 transition-opacity p-2">
              <SkipBack className="text-white" size={24} />
            </button>
            <button 
              onClick={() => setIsPlaying(!isPlaying)}
              className="w-14 h-14 rounded-full border-2 border-cyan-400 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(0,243,255,0.3)] hover:bg-cyan-400/20 transition-all active:scale-90"
            >
              {isPlaying ? <Pause size={28} /> : <Play size={28} className="translate-x-0.5" />}
            </button>
            <button onClick={() => skipTrack(1)} className="opacity-50 hover:opacity-100 transition-opacity p-2">
              <SkipForward className="text-white" size={24} />
            </button>
          </div>

          <div className="w-full max-w-[500px] space-y-1">
            <div className="flex justify-between text-[10px] font-mono opacity-50">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
            <div 
              className="h-1.5 bg-white/10 rounded-full relative cursor-pointer"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const percent = (e.clientX - rect.left) / rect.width;
                if (playerRef.current) playerRef.current.seekTo(percent * duration, 'seconds');
              }}
            >
              <div 
                className="absolute top-0 left-0 h-full bg-cyan-400 rounded-full shadow-[0_0_10px_#22d3ee]"
                style={{ width: `${(currentTime / (duration || 1)) * 100}%` }}
              />
              <div 
                className="absolute top-[-5px] w-4 h-4 bg-white rounded-full border-2 border-cyan-400 shadow-[0_0_10px_white]"
                style={{ left: `calc(${(currentTime / (duration || 1)) * 100}% - 8px)` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-6 w-1/4">
          <div className="flex items-center gap-3">
            <Volume2 size={16} className="opacity-50" />
            <div className="w-24 h-1 bg-white/20 rounded-full overflow-hidden relative group cursor-pointer">
              <input 
                type="range" min="0" max="1" step="0.01" value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="absolute inset-0 w-full opacity-0 cursor-pointer z-10"
              />
              <div className="h-full bg-white transition-all" style={{ width: `${volume * 100}%` }} />
            </div>
          </div>
          <div className="text-[10px] font-mono border border-white/20 px-3 py-1.5 rounded bg-white/5 tracking-wider">
            44.1kHz / 24bit <span className="opacity-30 mx-2">|</span> YT_HI_RES
          </div>
        </div>
      </div>
    </div>
  );
}

