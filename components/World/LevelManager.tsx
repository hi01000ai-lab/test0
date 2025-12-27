
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useRef, useEffect, useState, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Text3D, Center } from '@react-three/drei';
import { v4 as uuidv4 } from 'uuid';
import { useStore } from '../../store';
import { GameObject, ObjectType, LANE_WIDTH, SPAWN_DISTANCE, REMOVE_DISTANCE, GameStatus, GEMINI_COLORS } from '../../types';
import { audio } from '../System/Audio';

const OBSTACLE_HEIGHT = 1.6;
const OBSTACLE_GEOMETRY = new THREE.ConeGeometry(0.9, OBSTACLE_HEIGHT, 6);
const OBSTACLE_GLOW_GEO = new THREE.ConeGeometry(0.9, OBSTACLE_HEIGHT, 6);
const OBSTACLE_RING_GEO = new THREE.RingGeometry(0.6, 0.9, 6);
const GEM_GEOMETRY = new THREE.IcosahedronGeometry(0.3, 0);
const ALIEN_BODY_GEO = new THREE.CylinderGeometry(0.6, 0.3, 0.3, 8);
const ALIEN_DOME_GEO = new THREE.SphereGeometry(0.4, 16, 16, 0, Math.PI * 2, 0, Math.PI/2);
const ALIEN_EYE_GEO = new THREE.SphereGeometry(0.1);
const MISSILE_CORE_GEO = new THREE.CylinderGeometry(0.08, 0.08, 3.0, 8);
const MISSILE_RING_GEO = new THREE.TorusGeometry(0.15, 0.02, 16, 32);
const SHADOW_LETTER_GEO = new THREE.PlaneGeometry(2, 0.6);
const SHADOW_GEM_GEO = new THREE.CircleGeometry(0.6, 32);
const SHADOW_ALIEN_GEO = new THREE.CircleGeometry(0.8, 32);
const SHADOW_MISSILE_GEO = new THREE.PlaneGeometry(0.15, 3);
const SHADOW_DEFAULT_GEO = new THREE.CircleGeometry(0.8, 6);
const SHOP_FRAME_GEO = new THREE.BoxGeometry(1, 7, 1);
const SHOP_BACK_GEO = new THREE.BoxGeometry(1, 5, 1.2);
const SHOP_OUTLINE_GEO = new THREE.BoxGeometry(1, 7.2, 0.8);
const SHOP_FLOOR_GEO = new THREE.PlaneGeometry(1, 4);

const PARTICLE_COUNT = 600;
const BASE_LETTER_INTERVAL = 150; 
const MISSILE_SPEED = 30;
const FONT_URL = "https://cdn.jsdelivr.net/npm/three/examples/fonts/helvetiker_bold.typeface.json";

const ParticleSystem: React.FC = () => {
    const mesh = useRef<THREE.InstancedMesh>(null);
    const dummy = useMemo(() => new THREE.Object3D(), []);
    const particles = useMemo(() => new Array(PARTICLE_COUNT).fill(0).map(() => ({
        life: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Vector3(), rotVel: new THREE.Vector3(), color: new THREE.Color()
    })), []);

    useEffect(() => {
        const handleExplosion = (e: CustomEvent) => {
            const { position, color } = e.detail;
            let spawned = 0;
            const burstAmount = 40; 
            for(let i = 0; i < PARTICLE_COUNT; i++) {
                const p = particles[i];
                if (p.life <= 0) {
                    p.life = 1.0 + Math.random() * 0.5; 
                    p.pos.set(position[0], position[1], position[2]);
                    const theta = Math.random() * Math.PI * 2;
                    const phi = Math.acos(2 * Math.random() - 1);
                    const speed = 2 + Math.random() * 10;
                    p.vel.set(Math.sin(phi) * Math.cos(theta), Math.sin(phi) * Math.sin(theta), Math.cos(phi)).multiplyScalar(speed);
                    p.rot.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
                    p.rotVel.set(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5).multiplyScalar(5);
                    p.color.set(color);
                    spawned++;
                    if (spawned >= burstAmount) break;
                }
            }
        };
        window.addEventListener('particle-burst', handleExplosion as any);
        return () => window.removeEventListener('particle-burst', handleExplosion as any);
    }, [particles]);

    useFrame((state, delta) => {
        if (!mesh.current) return;
        particles.forEach((p, i) => {
            if (p.life > 0) {
                p.life -= delta * 1.5;
                p.pos.addScaledVector(p.vel, delta);
                p.vel.y -= delta * 5; 
                dummy.position.copy(p.pos);
                const scale = Math.max(0, p.life * 0.25);
                dummy.scale.set(scale, scale, scale);
                dummy.rotation.set(p.rot.x, p.rot.y, p.rot.z);
                dummy.updateMatrix();
                mesh.current!.setMatrixAt(i, dummy.matrix);
                mesh.current!.setColorAt(i, p.color);
            } else {
                dummy.scale.set(0,0,0);
                dummy.updateMatrix();
                mesh.current!.setMatrixAt(i, dummy.matrix);
            }
        });
        mesh.current.instanceMatrix.needsUpdate = true;
        if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    });

    return (
        <instancedMesh ref={mesh} args={[undefined, undefined, PARTICLE_COUNT]}>
            <octahedronGeometry args={[0.5, 0]} />
            <meshBasicMaterial toneMapped={false} transparent opacity={0.9} />
        </instancedMesh>
    );
};

export const LevelManager: React.FC = () => {
  const { status, speed, collectGem, collectLetter, laneCount, setDistance, openShop, level, p1, p2 } = useStore();
  const objectsRef = useRef<GameObject[]>([]);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const player1Ref = useRef<THREE.Object3D | null>(null);
  const player2Ref = useRef<THREE.Object3D | null>(null);
  const distanceTraveled = useRef(0);
  const nextLetterDistance = useRef(BASE_LETTER_INTERVAL);

  useEffect(() => {
    if (status === GameStatus.MENU || status === GameStatus.GAME_OVER) {
        objectsRef.current = [];
        distanceTraveled.current = 0;
        nextLetterDistance.current = BASE_LETTER_INTERVAL;
        setRenderTrigger(t => t + 1);
    }
  }, [status]);

  useFrame((state, delta) => {
    if (status !== GameStatus.PLAYING) return;
    const safeDelta = Math.min(delta, 0.05);
    const dist = speed * safeDelta;
    distanceTraveled.current += dist;

    if (!player1Ref.current) player1Ref.current = state.scene.getObjectByName('Player1Group') || null;
    if (!player2Ref.current) player2Ref.current = state.scene.getObjectByName('Player2Group') || null;

    const p1Pos = new THREE.Vector3();
    const p2Pos = new THREE.Vector3();
    if (player1Ref.current) player1Ref.current.getWorldPosition(p1Pos);
    if (player2Ref.current) player2Ref.current.getWorldPosition(p2Pos);

    let hasChanges = false;
    const currentObjects = objectsRef.current;
    const keptObjects: GameObject[] = [];

    for (const obj of currentObjects) {
        const prevZ = obj.position[2];
        let moveAmount = dist;
        if (obj.type === ObjectType.MISSILE) moveAmount += MISSILE_SPEED * safeDelta;
        obj.position[2] += moveAmount;

        if (obj.active) {
            const zThreshold = 2.0;
            const players = [
                { pos: p1Pos, index: 1, active: p1.lives > 0 },
                { pos: p2Pos, index: 2, active: p2.lives > 0 }
            ];

            for (const p of players) {
                if (!p.active) continue;
                const inZZone = (prevZ < p.pos.z + zThreshold) && (obj.position[2] > p.pos.z - zThreshold);
                const dx = Math.abs(obj.position[0] - p.pos.x);

                if (inZZone && dx < 1.0) {
                    if (obj.type === ObjectType.OBSTACLE || obj.type === ObjectType.MISSILE || obj.type === ObjectType.ALIEN) {
                        const pBottom = p.pos.y;
                        const pTop = p.pos.y + 1.8;
                        let oBottom = obj.position[1] - 0.5;
                        let oTop = obj.position[1] + 0.5;
                        if (obj.type === ObjectType.OBSTACLE) { oBottom = 0; oTop = OBSTACLE_HEIGHT; }
                        
                        if (pBottom < oTop && pTop > oBottom) {
                            window.dispatchEvent(new CustomEvent('player-hit', { detail: { playerIndex: p.index } }));
                            obj.active = false;
                            hasChanges = true;
                        }
                    } else if (obj.type === ObjectType.GEM) {
                        collectGem(p.index as any, obj.points || 50);
                        audio.playGemCollect();
                        obj.active = false;
                        hasChanges = true;
                        window.dispatchEvent(new CustomEvent('particle-burst', { detail: { position: obj.position, color: obj.color } }));
                    } else if (obj.type === ObjectType.LETTER) {
                        collectLetter(p.index as any, obj.targetIndex!);
                        audio.playLetterCollect();
                        obj.active = false;
                        hasChanges = true;
                        window.dispatchEvent(new CustomEvent('particle-burst', { detail: { position: obj.position, color: obj.color } }));
                    }
                }
            }
        }

        if (obj.position[2] < REMOVE_DISTANCE && obj.position[2] > -200) keptObjects.push(obj);
        else hasChanges = true;
    }

    // Spawning
    let furthestZ = keptObjects.length > 0 ? Math.min(...keptObjects.map(o => o.position[2])) : -20;
    if (furthestZ > -SPAWN_DISTANCE) {
        const spawnZ = furthestZ - (15 + speed * 0.2);
        const lane = Math.floor(Math.random() * laneCount) - Math.floor(laneCount / 2);
        const typeRoll = Math.random();
        
        if (distanceTraveled.current > nextLetterDistance.current) {
            const target = ['G','E','M','I','N','I'];
            const idx = Math.floor(Math.random() * target.length);
            keptObjects.push({ id: uuidv4(), type: ObjectType.LETTER, position: [lane * LANE_WIDTH, 1.2, spawnZ], active: true, value: target[idx], targetIndex: idx, color: GEMINI_COLORS[idx] });
            nextLetterDistance.current += BASE_LETTER_INTERVAL;
        } else if (typeRoll > 0.3) {
            keptObjects.push({ id: uuidv4(), type: ObjectType.OBSTACLE, position: [lane * LANE_WIDTH, OBSTACLE_HEIGHT / 2, spawnZ], active: true, color: '#ff0054' });
        } else {
            keptObjects.push({ id: uuidv4(), type: ObjectType.GEM, position: [lane * LANE_WIDTH, 1.2, spawnZ], active: true, color: '#00ffff', points: 50 });
        }
        hasChanges = true;
    }

    if (hasChanges) {
        objectsRef.current = keptObjects;
        setRenderTrigger(t => t + 1);
    }
  });

  return (
    <group>
      <ParticleSystem />
      {objectsRef.current.map(obj => obj.active && <GameEntity key={obj.id} data={obj} />)}
    </group>
  );
};

const GameEntity: React.FC<{ data: GameObject }> = React.memo(({ data }) => {
    const visualRef = useRef<THREE.Group>(null);
    useFrame((state, delta) => {
        if (visualRef.current && data.type !== ObjectType.OBSTACLE) {
            visualRef.current.rotation.y += delta * 2;
            visualRef.current.position.y = data.position[1] + Math.sin(state.clock.elapsedTime * 4) * 0.1;
        }
    });

    return (
        <group position={[data.position[0], 0, data.position[2]]}>
            <group ref={visualRef} position={[0, data.position[1], 0]}>
                {data.type === ObjectType.OBSTACLE && (
                    <mesh geometry={OBSTACLE_GEOMETRY}><meshStandardMaterial color="#330011" metalness={0.8} /></mesh>
                )}
                {data.type === ObjectType.GEM && (
                    <mesh geometry={GEM_GEOMETRY}><meshStandardMaterial color={data.color} emissive={data.color} emissiveIntensity={2} /></mesh>
                )}
                {data.type === ObjectType.LETTER && (
                    <Center><Text3D font={FONT_URL} size={0.8} height={0.2}>{data.value}<meshStandardMaterial color={data.color} /></Text3D></Center>
                )}
            </group>
        </group>
    );
});
