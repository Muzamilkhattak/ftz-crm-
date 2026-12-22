'use client';

import { useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';

interface PipelineStage {
  stage: string;
  count: number;
  color: string;
}

function FunnelSegment({
  position,
  width,
  height,
  color,
  opacity = 0.8,
}: {
  position: [number, number, number];
  width: number;
  height: number;
  color: string;
  opacity?: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.rotation.z += 0.002;
    }
  });

  const geometry = new THREE.ConeGeometry(width, height, 32);

  return (
    <mesh ref={meshRef} position={position}>
      <coneGeometry args={[width, height, 32]} />
      <meshPhongMaterial color={color} emissive={color} emissiveIntensity={0.4} wireframe={false} />
    </mesh>
  );
}

function CountText({ position, text }: { position: [number, number, number]; text: string }) {
  return (
    <mesh position={position}>
      <planeGeometry args={[1, 0.3]} />
      <meshBasicMaterial transparent color="#ffffff" />
    </mesh>
  );
}

function PipelineScene({ data }: { data: PipelineStage[] }) {
  const maxCount = Math.max(...data.map((d) => d.count));

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0, 8]} />
      <OrbitControls autoRotate autoRotateSpeed={3} />

      {/* Lighting */}
      <ambientLight intensity={0.6} />
      <pointLight position={[5, 5, 5]} intensity={1} />
      <pointLight position={[-5, -5, 5]} intensity={0.7} />
      <spotLight position={[0, 10, 10]} angle={0.3} penumbra={1} intensity={0.8} />

      {/* Grid */}
      <gridHelper args={[15, 15]} position={[0, -4, 0]} />

      {/* Axes */}
      <axesHelper args={[3]} />

      {/* Funnel Stages */}
      {data.map((item, index) => {
        const y = 2 - index * 1.5;
        const widthRatio = item.count / maxCount;
        const width = 2 * widthRatio;
        const height = 1.2;

        return (
          <group key={item.stage}>
            <FunnelSegment
              position={[0, y, 0]}
              width={Math.max(width, 0.2)}
              height={height}
              color={item.color}
              opacity={0.8}
            />
            {/* Stage Label */}
            <mesh position={[0, y - 0.9, 0]}>
              <planeGeometry args={[2, 0.4]} />
              <meshBasicMaterial color="#1e293b" />
            </mesh>
          </group>
        );
      })}

      {/* Background */}
      <mesh position={[0, 0, -3]} scale={[20, 20, 1]}>
        <planeGeometry />
        <meshBasicMaterial color="#0f172a" />
      </mesh>
    </>
  );
}

export function Chart3DPipelineFunnel({ data = [] }: { data: PipelineStage[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-[400px] items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--surface)]">
        <p className="text-[var(--muted-foreground)]">No pipeline data available</p>
      </div>
    );
  }

  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="mb-4 text-[16px] font-semibold text-[var(--foreground)]">
        3D Pipeline Funnel
      </h2>
      <div className="h-[400px] w-full rounded-lg bg-gradient-to-b from-slate-900 to-slate-800">
        <Canvas>
          <PipelineScene data={data} />
        </Canvas>
      </div>
    </div>
  );
}
