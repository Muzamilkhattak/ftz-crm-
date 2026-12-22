'use client';

import { useRef, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';

interface Deal3D {
  id: string;
  name: string;
  value: number;
  probability: number;
  daysInStage: number;
  color: string;
}

function Particle({
  position,
  size,
  color,
  id,
}: {
  position: [number, number, number];
  size: number;
  color: string;
  id: string;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const originalPosition = useRef(position);
  const offset = useRef({
    x: Math.random() * 0.5,
    y: Math.random() * 0.5,
    z: Math.random() * 0.5,
    speed: Math.random() * 0.5 + 0.3,
  });

  useFrame(({ clock }) => {
    if (meshRef.current) {
      const time = clock.getElapsedTime();
      meshRef.current.position.x = originalPosition.current[0] + Math.sin(time * offset.current.speed) * offset.current.x;
      meshRef.current.position.y = originalPosition.current[1] + Math.cos(time * offset.current.speed) * offset.current.y;
      meshRef.current.position.z = originalPosition.current[2] + Math.sin(time * offset.current.speed * 0.7) * offset.current.z;
      meshRef.current.rotation.x += 0.01;
      meshRef.current.rotation.y += 0.02;
    }
  });

  return (
    <mesh ref={meshRef} position={position}>
      <sphereGeometry args={[size, 32, 32]} />
      <meshPhongMaterial
        color={color}
        emissive={color}
        emissiveIntensity={0.5}
        flatShading={false}
      />
    </mesh>
  );
}

function ConnectionLine({
  from,
  to,
  color,
}: {
  from: [number, number, number];
  to: [number, number, number];
  color: string;
}) {
  const lineRef = useRef<THREE.Line>(null);

  useFrame(({ clock }) => {
    if (lineRef.current && lineRef.current.material instanceof THREE.LineBasicMaterial) {
      const opacity = 0.3 + Math.sin(clock.getElapsedTime() * 2) * 0.2;
      (lineRef.current.material as THREE.LineBasicMaterial).opacity = opacity;
    }
  });

  const points = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const geometry = new THREE.BufferGeometry().setFromPoints(points);

  return (
    <primitive object={new THREE.Line(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.3 }))} />
  );
}

function DealsScatterScene({ data }: { data: Deal3D[] }) {
  const maxValue = Math.max(...data.map((d) => d.value), 1);
  const maxProb = Math.max(...data.map((d) => d.probability), 1);

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0, 15]} />
      <OrbitControls autoRotate autoRotateSpeed={1.5} />

      {/* Lighting */}
      <ambientLight intensity={0.5} />
      <pointLight position={[10, 10, 10]} intensity={1} />
      <pointLight position={[-10, -10, 10]} intensity={0.7} />
      <pointLight position={[0, 0, 15]} intensity={0.5} color="#6366f1" />

      {/* Grid */}
      <gridHelper args={[20, 20]} position={[0, 0, 0]} />

      {/* Axes */}
      <axesHelper args={[5]} />

      {/* Data Points */}
      {data.map((deal, index) => {
        const x = (deal.daysInStage - 15) * 0.3;
        const y = (deal.probability - 50) * 0.1;
        const z = (deal.value / maxValue - 0.5) * 10;
        const size = (deal.value / maxValue) * 0.4 + 0.1;
        const position: [number, number, number] = [x, y, z];

        return (
          <group key={deal.id}>
            <Particle
              position={position}
              size={size}
              color={deal.color}
              id={deal.id}
            />
            {/* Connect to center occasionally */}
            {index % 3 === 0 && (
              <ConnectionLine
                from={position}
                to={[0, 0, 0]}
                color={deal.color}
              />
            )}
          </group>
        );
      })}

      {/* Central reference point */}
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[0.2, 32, 32]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>

      {/* Background */}
      <mesh position={[0, 0, -10]} scale={[50, 50, 1]}>
        <planeGeometry />
        <meshBasicMaterial color="#0f172a" />
      </mesh>
    </>
  );
}

export function Chart3DDealsScatter({ data = [] }: { data: Deal3D[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-[400px] items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--surface)]">
        <p className="text-[var(--muted-foreground)]">No deals data available</p>
      </div>
    );
  }

  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="mb-4 text-[16px] font-semibold text-[var(--foreground)]">
        3D Deals Scatter (Value × Probability × Days)
      </h2>
      <div className="h-[400px] w-full rounded-lg bg-gradient-to-b from-slate-900 to-slate-800">
        <Canvas>
          <DealsScatterScene data={data} />
        </Canvas>
      </div>
    </div>
  );
}
