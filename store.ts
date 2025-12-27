
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { create } from 'zustand';
import { GameStatus, RUN_SPEED_BASE } from './types';

interface PlayerState {
  score: number;
  lives: number;
  maxLives: number;
  gemsCollected: number;
  collectedLetters: number[];
  hasDoubleJump: boolean;
  hasImmortality: boolean;
  isImmortalityActive: boolean;
}

interface GameState {
  status: GameStatus;
  speed: number;
  level: number;
  laneCount: number;
  distance: number;
  
  p1: PlayerState;
  p2: PlayerState;

  // Actions
  startGame: () => void;
  restartGame: () => void;
  takeDamage: (playerIndex: 1 | 2) => void;
  collectGem: (playerIndex: 1 | 2, value: number) => void;
  collectLetter: (playerIndex: 1 | 2, index: number) => void;
  setDistance: (dist: number) => void;
  
  buyItem: (playerIndex: 1 | 2, type: 'DOUBLE_JUMP' | 'MAX_LIFE' | 'HEAL' | 'IMMORTAL', cost: number) => boolean;
  advanceLevel: () => void;
  openShop: () => void;
  closeShop: () => void;
  activateImmortality: (playerIndex: 1 | 2) => void;
}

const initialPlayerState = (): PlayerState => ({
  score: 0,
  lives: 3,
  maxLives: 3,
  gemsCollected: 0,
  collectedLetters: [],
  hasDoubleJump: false,
  hasImmortality: false,
  isImmortalityActive: false,
});

const GEMINI_TARGET = ['G', 'E', 'M', 'I', 'N', 'I'];
const MAX_LEVEL = 3;

export const useStore = create<GameState>((set, get) => ({
  status: GameStatus.MENU,
  speed: 0,
  level: 1,
  laneCount: 5, // Increase default lanes for 2 players
  distance: 0,
  
  p1: initialPlayerState(),
  p2: initialPlayerState(),

  startGame: () => set({ 
    status: GameStatus.PLAYING, 
    speed: RUN_SPEED_BASE,
    level: 1,
    laneCount: 5,
    distance: 0,
    p1: initialPlayerState(),
    p2: initialPlayerState(),
  }),

  restartGame: () => set({ 
    status: GameStatus.PLAYING, 
    speed: RUN_SPEED_BASE,
    level: 1,
    laneCount: 5,
    distance: 0,
    p1: initialPlayerState(),
    p2: initialPlayerState(),
  }),

  takeDamage: (playerIndex) => {
    const playerKey = playerIndex === 1 ? 'p1' : 'p2';
    const player = get()[playerKey];
    if (player.isImmortalityActive) return;

    if (player.lives > 1) {
      set({ [playerKey]: { ...player, lives: player.lives - 1 } });
    } else {
      set({ [playerKey]: { ...player, lives: 0 } });
      // If both dead, game over
      const otherPlayerKey = playerIndex === 1 ? 'p2' : 'p1';
      if (get()[otherPlayerKey].lives <= 0) {
        set({ status: GameStatus.GAME_OVER, speed: 0 });
      }
    }
  },

  collectGem: (playerIndex, value) => {
    const playerKey = playerIndex === 1 ? 'p1' : 'p2';
    const player = get()[playerKey];
    set({ 
      [playerKey]: { 
        ...player, 
        score: player.score + value, 
        gemsCollected: player.gemsCollected + 1 
      } 
    });
  },

  setDistance: (dist) => set({ distance: dist }),

  collectLetter: (playerIndex, index) => {
    const playerKey = playerIndex === 1 ? 'p1' : 'p2';
    const player = get()[playerKey];
    const { speed, level } = get();
    
    if (!player.collectedLetters.includes(index)) {
      const newLetters = [...player.collectedLetters, index];
      const speedIncrease = RUN_SPEED_BASE * 0.05; // Slightly slower increase for 2 players
      
      set({ 
        [playerKey]: { ...player, collectedLetters: newLetters },
        speed: speed + speedIncrease
      });

      if (newLetters.length === GEMINI_TARGET.length) {
        if (level < MAX_LEVEL) {
            get().advanceLevel();
        } else {
            set({
                status: GameStatus.VICTORY,
                [playerKey]: { ...player, score: player.score + 5000, collectedLetters: newLetters }
            });
        }
      }
    }
  },

  advanceLevel: () => {
      const { level, laneCount, speed } = get();
      set({
          level: level + 1,
          laneCount: Math.min(laneCount + 2, 9),
          status: GameStatus.PLAYING,
          speed: speed + RUN_SPEED_BASE * 0.3,
          p1: { ...get().p1, collectedLetters: [] },
          p2: { ...get().p2, collectedLetters: [] }
      });
  },

  openShop: () => set({ status: GameStatus.SHOP }),
  closeShop: () => set({ status: GameStatus.PLAYING }),

  buyItem: (playerIndex, type, cost) => {
      const playerKey = playerIndex === 1 ? 'p1' : 'p2';
      const player = get()[playerKey];
      
      if (player.score >= cost) {
          const updated = { ...player, score: player.score - cost };
          switch (type) {
              case 'DOUBLE_JUMP': updated.hasDoubleJump = true; break;
              case 'MAX_LIFE': updated.maxLives += 1; updated.lives += 1; break;
              case 'HEAL': updated.lives = Math.min(updated.lives + 1, updated.maxLives); break;
              case 'IMMORTAL': updated.hasImmortality = true; break;
          }
          set({ [playerKey]: updated });
          return true;
      }
      return false;
  },

  activateImmortality: (playerIndex) => {
      const playerKey = playerIndex === 1 ? 'p1' : 'p2';
      const player = get()[playerKey];
      if (player.hasImmortality && !player.isImmortalityActive) {
          set({ [playerKey]: { ...player, isImmortalityActive: true } });
          setTimeout(() => {
              const current = get()[playerKey];
              set({ [playerKey]: { ...current, isImmortalityActive: false } });
          }, 5000);
      }
  },
}));
