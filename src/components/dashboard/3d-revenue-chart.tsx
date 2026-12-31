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

function Bar({
  position,
  height,
  color,
}: {
  position: [number, number, number];
  height: number;
  color: string;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const safeHeight = Math.max(height, 0.25);

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.rotation.y += 0.008;
    }
  });

  return (
    <mesh ref={meshRef} position={position}>
      <boxGeometry args={[0.65, safeHeight, 0.65]} />
      <meshPhongMaterial
        color={color}
        emissive={color}
        emissiveIntensity={0.35}
        shininess={90}
      />
    </mesh>
  );
}

function RevenueChartScene({ data }: { data: RevenueData[] }) {
  const maxVal = Math.max(
    ...data.map((d) => Math.max(d.revenue, d.previous)),
    1,
  );

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 2.4, 7]} />
      <OrbitControls autoRotate autoRotateSpeed={1.8} enableZoom={false} />

      {/* Lighting */}
      <ambientLight intensity={0.65} />
      <pointLight position={[10, 10, 10]} intensity={1.2} />
      <pointLight position={[-10, -5, 10]} intensity={0.6} color="#60a5fa" />

      {/* Grid */}
      <gridHelper args={[12, 12, '#334155', '#1e293b']} position={[0, -0.05, 0]} />

      {/* Data Bars */}
      {data.map((item, index) => {
        const x = (index - (data.length - 1) / 2) * 1.25;
        const height = Math.max((item.revenue / maxVal) * 3.2, 0.25);
        const color = item.revenue >= item.previous ? '#3b82f6' : '#f59e0b';

        return (
          <Float
            key={`${item.month}-${index}`}
            speed={1.6}
            rotationIntensity={0.12}
            floatIntensity={0.22}
          >
            <Bar
              position={[x, height / 2, 0]}
              height={height}
              color={color}
            />
          </Float>
        );
      })}
    </>
  );
}

export function Chart3DRevenue({
  data = [],
  title = '3D Activity & Completion Trends',
}: {
  data: RevenueData[];
  title?: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-[340px] items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <p className="text-[var(--muted-foreground)]">No data available</p>
      </div>
    );
  }

  return (
    <div className="fx-tracing-outline rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[16px] font-semibold text-[var(--foreground)]">
          {title}
        </h2>
        <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-sky-400">
          3D Interactive
        </span>
      </div>
      <div className="h-[320px] w-full overflow-hidden rounded-xl bg-gradient-to-b from-slate-950 via-slate-900 to-slate-800">
        <Canvas>
          <RevenueChartScene data={data} />
        </Canvas>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        {data.map((d, i) => (
          <div key={`${d.month}-${i}`} className="flex flex-col items-center rounded-lg bg-slate-50 px-2.5 py-1">
            <span className="font-semibold text-slate-700">{d.month}</span>
            <span className="text-[11px] text-blue-600">✓ {d.revenue} done</span>
          </div>
        ))}
      </div>
    </div>
  );
}
