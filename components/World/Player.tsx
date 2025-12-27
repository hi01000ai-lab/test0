
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useRef, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../../store';
import { LANE_WIDTH, GameStatus, P1_COLOR, P2_COLOR } from '../../types';
import { audio } from '../System/Audio';

const GRAVITY = 50;
const JUMP_FORCE = 16;

const TORSO_GEO = new THREE.CylinderGeometry(0.25, 0.15, 0.6, 4);
const JETPACK_GEO = new THREE.BoxGeometry(0.3, 0.4, 0.15);
const GLOW_STRIP_GEO = new THREE.PlaneGeometry(0.05, 0.2);
const HEAD_GEO = new THREE.BoxGeometry(0.25, 0.3, 0.3);
const ARM_GEO = new THREE.BoxGeometry(0.12, 0.6, 0.12);
const JOINT_SPHERE_GEO = new THREE.SphereGeometry(0.07);
const HIPS_GEO = new THREE.CylinderGeometry(0.16, 0.16, 0.2);
const LEG_GEO = new THREE.BoxGeometry(0.15, 0.7, 0.15);
const SHADOW_GEO = new THREE.CircleGeometry(0.5, 32);

interface PlayerProps {
    index: 1 | 2;
}

export const Player: React.FC<PlayerProps> = ({ index }) => {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  const { status, laneCount, takeDamage, p1, p2, activateImmortality } = useStore();
  const playerData = index === 1 ? p1 : p2;
  const { lives, hasDoubleJump, isImmortalityActive } = playerData;

  const [lane, setLane] = React.useState(index === 1 ? -1 : 1);
  const targetX = useRef(0);
  
  const isJumping = useRef(false);
  const velocityY = useRef(0);
  const jumpsPerformed = useRef(0); 
  const spinRotation = useRef(0);

  const isInvincible = useRef(false);
  const lastDamageTime = useRef(0);

  const { armorMaterial, jointMaterial, glowMaterial, shadowMaterial } = useMemo(() => {
      const baseColor = index === 1 ? P1_COLOR : P2_COLOR;
      const armorColor = isImmortalityActive ? '#ffd700' : baseColor;
      const glowColor = isImmortalityActive ? '#ffffff' : baseColor;
      
      return {
          armorMaterial: new THREE.MeshStandardMaterial({ color: armorColor, roughness: 0.3, metalness: 0.8 }),
          jointMaterial: new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.7, metalness: 0.5 }),
          glowMaterial: new THREE.MeshBasicMaterial({ color: glowColor }),
          shadowMaterial: new THREE.MeshBasicMaterial({ color: '#000000', opacity: 0.3, transparent: true })
      };
  }, [isImmortalityActive, index]);

  useEffect(() => {
      if (status === GameStatus.PLAYING) {
          isJumping.current = false;
          jumpsPerformed.current = 0;
          velocityY.current = 0;
          spinRotation.current = 0;
          setLane(index === 1 ? -1 : 1);
      }
  }, [status, index]);
  
  const triggerJump = () => {
    if (lives <= 0) return;
    const maxJumps = hasDoubleJump ? 2 : 1;
    if (!isJumping.current) {
        audio.playJump(false);
        isJumping.current = true;
        jumpsPerformed.current = 1;
        velocityY.current = JUMP_FORCE;
    } else if (jumpsPerformed.current < maxJumps) {
        audio.playJump(true);
        jumpsPerformed.current += 1;
        velocityY.current = JUMP_FORCE;
        spinRotation.current = 0;
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (status !== GameStatus.PLAYING || lives <= 0) return;
      const maxLane = Math.floor(laneCount / 2);

      if (index === 1) {
        if (e.key === 'ArrowLeft') setLane(l => Math.max(l - 1, -maxLane));
        else if (e.key === 'ArrowRight') setLane(l => Math.min(l + 1, maxLane));
        else if (e.key === 'ArrowUp') triggerJump();
        else if (e.key === 'Enter') activateImmortality(1);
      } else {
        if (e.key.toLowerCase() === 'a') setLane(l => Math.max(l - 1, -maxLane));
        else if (e.key.toLowerCase() === 'd') setLane(l => Math.min(l + 1, maxLane));
        else if (e.key.toLowerCase() === 'w') triggerJump();
        else if (e.key === ' ') activateImmortality(2);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [status, laneCount, hasDoubleJump, lives, index]);

  useFrame((state, delta) => {
    if (!groupRef.current || lives <= 0) {
        if (groupRef.current) groupRef.current.visible = false;
        return;
    }
    if (status !== GameStatus.PLAYING && status !== GameStatus.SHOP) return;

    targetX.current = lane * LANE_WIDTH;
    groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetX.current, delta * 15);

    if (isJumping.current) {
        groupRef.current.position.y += velocityY.current * delta;
        velocityY.current -= GRAVITY * delta;
        if (groupRef.current.position.y <= 0) {
            groupRef.current.position.y = 0;
            isJumping.current = false;
            jumpsPerformed.current = 0;
            velocityY.current = 0;
            if (bodyRef.current) bodyRef.current.rotation.x = 0;
        }
        if (jumpsPerformed.current === 2 && bodyRef.current) {
             spinRotation.current -= delta * 15;
             if (spinRotation.current < -Math.PI * 2) spinRotation.current = -Math.PI * 2;
             bodyRef.current.rotation.x = spinRotation.current;
        }
    }

    const xDiff = targetX.current - groupRef.current.position.x;
    groupRef.current.rotation.z = -xDiff * 0.2; 
    groupRef.current.rotation.x = isJumping.current ? 0.1 : 0.05; 

    const time = state.clock.elapsedTime * 25; 
    if (!isJumping.current) {
        if (leftArmRef.current) leftArmRef.current.rotation.x = Math.sin(time) * 0.7;
        if (rightArmRef.current) rightArmRef.current.rotation.x = Math.sin(time + Math.PI) * 0.7;
        if (leftLegRef.current) leftLegRef.current.rotation.x = Math.sin(time + Math.PI) * 1.0;
        if (rightLegRef.current) rightLegRef.current.rotation.x = Math.sin(time) * 1.0;
        if (bodyRef.current) bodyRef.current.position.y = 1.1 + Math.abs(Math.sin(time)) * 0.1;
    }

    if (shadowRef.current) {
        const h = groupRef.current.position.y;
        const s = Math.max(0.2, 1 - (h / 2.5) * 0.5);
        shadowRef.current.scale.set(s, s, s);
    }

    if (isInvincible.current) {
        if (Date.now() - lastDamageTime.current > 1500) {
            isInvincible.current = false;
            groupRef.current.visible = true;
        } else {
            groupRef.current.visible = Math.floor(Date.now() / 50) % 2 === 0;
        }
    } else {
        groupRef.current.visible = true;
    }
  });

  useEffect(() => {
     const checkHit = (e: any) => {
        if (e.detail?.playerIndex !== index) return;
        if (isInvincible.current || isImmortalityActive || lives <= 0) return;
        audio.playDamage();
        takeDamage(index);
        isInvincible.current = true;
        lastDamageTime.current = Date.now();
     };
     window.addEventListener('player-hit', checkHit);
     return () => window.removeEventListener('player-hit', checkHit);
  }, [takeDamage, isImmortalityActive, lives, index]);

  return (
    <group ref={groupRef} name={`Player${index}Group`} position={[lane * LANE_WIDTH, 0, 0]}>
      <group ref={bodyRef} position={[0, 1.1, 0]}> 
        <mesh castShadow position={[0, 0.2, 0]} geometry={TORSO_GEO} material={armorMaterial} />
        <mesh position={[0, 0.2, -0.2]} geometry={JETPACK_GEO} material={jointMaterial} />
        <mesh position={[-0.08, 0.1, -0.28]} geometry={GLOW_STRIP_GEO} material={glowMaterial} />
        <mesh position={[0.08, 0.1, -0.28]} geometry={GLOW_STRIP_GEO} material={glowMaterial} />
        <mesh castShadow position={[0, 0.6, 0]} geometry={HEAD_GEO} material={armorMaterial} />
        <group position={[0.32, 0.4, 0]}>
            <group ref={rightArmRef}>
                <mesh position={[0, -0.25, 0]} castShadow geometry={ARM_GEO} material={armorMaterial} />
                <mesh position={[0, -0.55, 0]} geometry={JOINT_SPHERE_GEO} material={glowMaterial} />
            </group>
        </group>
        <group position={[-0.32, 0.4, 0]}>
            <group ref={leftArmRef}>
                 <mesh position={[0, -0.25, 0]} castShadow geometry={ARM_GEO} material={armorMaterial} />
                 <mesh position={[0, -0.55, 0]} geometry={JOINT_SPHERE_GEO} material={glowMaterial} />
            </group>
        </group>
        <mesh position={[0, -0.15, 0]} geometry={HIPS_GEO} material={jointMaterial} />
        <group position={[0.12, -0.25, 0]} ref={rightLegRef}><mesh position={[0, -0.35, 0]} castShadow geometry={LEG_GEO} material={armorMaterial} /></group>
        <group position={[-0.12, -0.25, 0]} ref={leftLegRef}><mesh position={[0, -0.35, 0]} castShadow geometry={LEG_GEO} material={armorMaterial} /></group>
      </group>
      <mesh ref={shadowRef} position={[0, 0.02, 0]} rotation={[-Math.PI/2, 0, 0]} geometry={SHADOW_GEO} material={shadowMaterial} />
    </group>
  );
};
