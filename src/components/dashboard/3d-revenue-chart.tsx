'use client';

import { useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Float } from '@react-three/drei';
import * as THREE from 'three';

interface RevenueData {
  month: string;
  revenue: number;
  previous: number;
}

function Bar({ position, height, color }: { position: [number, number, number]; height: number; color: string }) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.rotation.y += 0.005;
    }
  });

  return (
    <mesh ref={meshRef} position={position}>
      <boxGeometry args={[0.6, height / 100, 0.6]} />
      <meshPhongMaterial color={color} emissive={color} emissiveIntensity={0.3} />
    </mesh>
  );
}

function RevenueChartScene({ data }: { data: RevenueData[] }) {
  const maxRevenue = Math.max(...data.map((d) => d.revenue));

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 2, 5]} />
      <OrbitControls autoRotate autoRotateSpeed={2} />
      
      {/* Lighting */}
      <ambientLight intensity={0.5} />
      <pointLight position={[10, 10, 10]} intensity={1} />
      <pointLight position={[-10, -10, 10]} intensity={0.5} />

      {/* Grid */}
      <gridHelper args={[10, 10]} position={[0, -0.5, 0]} />

      {/* Axes Helper */}
      <axesHelper args={[3]} />

      {/* Data Bars */}
      {data.map((item, index) => {
        const x = (index - data.length / 2) * 1.2;
        const height = (item.revenue / maxRevenue) * 3;
        const color = item.revenue >= item.previous ? '#3b82f6' : '#ef4444';

        return (
          <Float key={item.month} speed={1.5} rotationIntensity={0.2} floatIntensity={0.3}>
            <Bar
              position={[x, height / 2, 0]}
              height={height}
              color={color}
            />
          </Float>
        );
      })}

      {/* Background */}
      <mesh position={[0, 0, -2]} scale={[20, 20, 1]}>
        <planeGeometry />
        <meshBasicMaterial color="#0f172a" />
      </mesh>
    </>
  );
}

export function Chart3DRevenue({ data = [] }: { data: RevenueData[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-[400px] items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--surface)]">
        <p className="text-[var(--muted-foreground)]">No data available</p>
      </div>
    );
  }

  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="mb-4 text-[16px] font-semibold text-[var(--foreground)]">
        3D Revenue Trends
      </h2>
      <div className="h-[400px] w-full rounded-lg bg-gradient-to-b from-slate-900 to-slate-800">
        <Canvas>
          <RevenueChartScene data={data} />
        </Canvas>
      </div>
    </div>
  );
}
