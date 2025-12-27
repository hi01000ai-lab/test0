
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React from 'react';
import { Heart, Trophy, Diamond, Play } from 'lucide-react';
import { useStore } from '../../store';
import { GameStatus, P1_COLOR, P2_COLOR } from '../../types';
import { audio } from '../System/Audio';

const PlayerHUD: React.FC<{ index: 1 | 2; data: any }> = ({ index, data }) => {
    const color = index === 1 ? P1_COLOR : P2_COLOR;
    const isDead = data.lives <= 0;

    return (
        <div className={`flex flex-col ${index === 1 ? 'items-start' : 'items-end'} transition-opacity duration-500 ${isDead ? 'opacity-30' : 'opacity-100'}`}>
            <div className="flex items-center space-x-2 mb-1">
                <span className="font-cyber font-black text-xs md:text-sm" style={{ color }}>PLAYER {index}</span>
                {isDead && <span className="text-red-500 font-bold text-[10px] animate-pulse">ELIMINATED</span>}
            </div>
            <div className="text-2xl md:text-4xl font-bold font-cyber" style={{ color, textShadow: `0 0 10px ${color}` }}>
                {data.score.toLocaleString()}
            </div>
            <div className="flex space-x-1 mt-1">
                {[...Array(data.maxLives)].map((_, i) => (
                    <Heart 
                        key={i} 
                        size={16}
                        className={i < data.lives ? 'fill-current' : 'text-gray-800'} 
                        style={{ color: i < data.lives ? color : undefined }}
                    />
                ))}
            </div>
        </div>
    );
};

export const HUD: React.FC = () => {
  const { p1, p2, status, level, restartGame, startGame } = useStore();

  if (status === GameStatus.MENU) {
      return (
          <div className="absolute inset-0 flex items-center justify-center z-[100] bg-black/80 backdrop-blur-sm pointer-events-auto p-4">
              <div className="max-w-md w-full bg-gray-900 rounded-3xl overflow-hidden border border-cyan-500/30 shadow-2xl">
                  <div className="p-8 text-center">
                      <h1 className="text-4xl font-black text-white font-cyber mb-4 tracking-tighter">GEMINI VS</h1>
                      <div className="grid grid-cols-2 gap-4 mb-8">
                          <div className="p-4 bg-black/40 rounded-xl border border-cyan-500/20">
                              <p className="text-cyan-400 font-bold text-sm mb-2">P1 (BLUE)</p>
                              <p className="text-white text-xs">ARROWS to move<br/>ENTER for Skill</p>
                          </div>
                          <div className="p-4 bg-black/40 rounded-xl border border-pink-500/20">
                              <p className="text-pink-400 font-bold text-sm mb-2">P2 (PINK)</p>
                              <p className="text-white text-xs">WASD to move<br/>SPACE for Skill</p>
                          </div>
                      </div>
                      <button 
                        onClick={() => { audio.init(); startGame(); }}
                        className="w-full py-4 bg-white text-black font-black text-xl rounded-xl hover:scale-105 transition-transform flex items-center justify-center"
                      >
                          START BATTLE <Play className="ml-2 fill-black" />
                      </button>
                  </div>
              </div>
          </div>
      );
  }

  if (status === GameStatus.GAME_OVER || status === GameStatus.VICTORY) {
      const winner = p1.score > p2.score ? 'PLAYER 1' : p2.score > p1.score ? 'PLAYER 2' : 'DRAW';
      const winnerColor = p1.score > p2.score ? P1_COLOR : P2_COLOR;

      return (
          <div className="absolute inset-0 bg-black/95 z-[100] flex flex-col items-center justify-center text-white p-4">
              <h1 className="text-5xl md:text-7xl font-black font-cyber mb-2">{status === GameStatus.VICTORY ? 'VICTORY' : 'GAME OVER'}</h1>
              <p className="text-2xl font-bold mb-8" style={{ color: winnerColor }}>WINNER: {winner}</p>
              
              <div className="grid grid-cols-2 gap-8 w-full max-w-lg mb-12">
                  <div className="text-center p-6 bg-gray-900 rounded-2xl border-2" style={{ borderColor: P1_COLOR }}>
                      <p className="text-xs text-gray-400 mb-1">P1 SCORE</p>
                      <p className="text-3xl font-bold font-cyber" style={{ color: P1_COLOR }}>{p1.score}</p>
                  </div>
                  <div className="text-center p-6 bg-gray-900 rounded-2xl border-2" style={{ borderColor: P2_COLOR }}>
                      <p className="text-xs text-gray-400 mb-1">P2 SCORE</p>
                      <p className="text-3xl font-bold font-cyber" style={{ color: P2_COLOR }}>{p2.score}</p>
                  </div>
              </div>

              <button 
                onClick={restartGame}
                className="px-12 py-4 bg-cyan-500 text-white font-black text-xl rounded-full hover:shadow-[0_0_30px_#00ffff]"
              >
                  REMATCH
              </button>
          </div>
      );
  }

  return (
    <div className="absolute inset-0 pointer-events-none p-4 md:p-8 flex flex-col justify-between">
        <div className="flex justify-between items-start">
            <PlayerHUD index={1} data={p1} />
            <div className="bg-black/40 px-4 py-1 rounded-full border border-white/10 text-white font-bold font-mono text-sm">
                LVL {level}
            </div>
            <PlayerHUD index={2} data={p2} />
        </div>
    </div>
  );
};
