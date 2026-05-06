/**
 * MockLandingPage - Temporary landing page shown while AgentQ builds the application
 *
 */

import { Suspense, useRef, useMemo, useState, useEffect, useCallback } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Button } from "@/components/ui/button";
import { AlertCircle } from "lucide-react";

interface MockLandingPageProps {
  onSignIn?: () => void;
  isLoading?: boolean;
  loadingMessage?: string;
  error?: string | null;
  onClearError?: () => void;
}

// Generate points that form the letters "QB"
function generateQBPoints(count: number): Float32Array {
  const points: [number, number][] = [];
  const scale = 0.8;
  const spacing = 0.12;

  // Letter Q (centered at x = -1.2)
  const qCenterX = -1.0;
  const qCenterY = 0;
  const qRadius = 0.8;

  // Q - outer circle
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2;
    points.push([
      qCenterX + Math.cos(angle) * qRadius * scale,
      qCenterY + Math.sin(angle) * qRadius * scale
    ]);
  }

  // Q - diagonal tail
  for (let i = 0; i < 15; i++) {
    const t = i / 15;
    points.push([
      qCenterX + 0.3 * scale + t * 0.5 * scale,
      qCenterY - 0.3 * scale - t * 0.5 * scale
    ]);
  }

  // Letter B (centered at x = 0.8)
  const bCenterX = 0.7;
  const bLeft = bCenterX - 0.4 * scale;

  // B - vertical line
  for (let i = 0; i < 30; i++) {
    const t = (i / 30) * 2 - 1;
    points.push([bLeft, t * 0.8 * scale]);
  }

  // B - top bump
  for (let i = 0; i < 25; i++) {
    const angle = (i / 25) * Math.PI - Math.PI / 2;
    points.push([
      bCenterX + Math.cos(angle) * 0.35 * scale,
      0.4 * scale + Math.sin(angle) * 0.35 * scale
    ]);
  }

  // B - bottom bump (slightly larger)
  for (let i = 0; i < 25; i++) {
    const angle = (i / 25) * Math.PI - Math.PI / 2;
    points.push([
      bCenterX + 0.05 * scale + Math.cos(angle) * 0.4 * scale,
      -0.4 * scale + Math.sin(angle) * 0.4 * scale
    ]);
  }

  // B - middle horizontal
  for (let i = 0; i < 10; i++) {
    const t = i / 10;
    points.push([bLeft + t * 0.4 * scale, 0]);
  }

  // Fill in with more points by interpolating and adding slight randomness
  const filledPoints: [number, number][] = [];
  const targetCount = count;

  while (filledPoints.length < targetCount) {
    for (const [x, y] of points) {
      if (filledPoints.length >= targetCount) break;
      // Add the original point with slight random offset
      filledPoints.push([
        x + (Math.random() - 0.5) * 0.08,
        y + (Math.random() - 0.5) * 0.08
      ]);
    }
  }

  // Convert to Float32Array with z-depth variation
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [x, y] = filledPoints[i] || [0, 0];
    positions[i * 3] = x * 2;
    positions[i * 3 + 1] = y * 2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
  }

  return positions;
}

// Interactive particles that react to mouse
function InteractiveParticles({ count = 2000 }) {
  const meshRef = useRef<THREE.Points>(null);
  const mouseRef = useRef(new THREE.Vector3(0, 0, 0));
  const prevMouseRef = useRef(new THREE.Vector3(0, 0, 0));

  // Generate initial particle positions forming "QB"
  const { positions, originalPositions, velocities, sizes } = useMemo(() => {
    const qbPositions = generateQBPoints(count);
    const positions = new Float32Array(qbPositions);
    const originalPositions = new Float32Array(qbPositions);
    const velocities = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      velocities[i * 3] = 0;
      velocities[i * 3 + 1] = 0;
      velocities[i * 3 + 2] = 0;
      sizes[i] = Math.random() * 0.5 + 0.5;
    }

    return { positions, originalPositions, velocities, sizes };
  }, [count]);

  // Track mouse position
  const { viewport, camera } = useThree();

  useFrame((state) => {
    if (!meshRef.current) return;

    const geometry = meshRef.current.geometry;
    const posAttr = geometry.attributes.position;
    const posArray = posAttr.array as Float32Array;

    // Get mouse position in 3D space
    const mouse = state.pointer;
    const mouseX = (mouse.x * viewport.width) / 2;
    const mouseY = (mouse.y * viewport.height) / 2;

    mouseRef.current.set(mouseX, mouseY, 0);

    // Calculate mouse velocity for interaction strength
    const mouseVelocity = mouseRef.current.distanceTo(prevMouseRef.current);
    prevMouseRef.current.copy(mouseRef.current);

    const interactionRadius = 0.8;
    const pushStrength = 0.02;
    const returnSpeed = 0.006;
    const damping = 0.97;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;

      // Current position
      const px = posArray[i3];
      const py = posArray[i3 + 1];
      const pz = posArray[i3 + 2];

      // Original position
      const ox = originalPositions[i3];
      const oy = originalPositions[i3 + 1];
      const oz = originalPositions[i3 + 2];

      // Distance to mouse (in 2D, projected)
      const dx = px - mouseX;
      const dy = py - mouseY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Push particles away from mouse
      if (dist < interactionRadius && dist > 0.001) {
        const force = (1 - dist / interactionRadius) * pushStrength * (1 + mouseVelocity * 0.5);
        const angle = Math.atan2(dy, dx);

        velocities[i3] += Math.cos(angle) * force;
        velocities[i3 + 1] += Math.sin(angle) * force;
        velocities[i3 + 2] += (Math.random() - 0.5) * force * 0.2;
      }

      // Return to original position
      velocities[i3] += (ox - px) * returnSpeed;
      velocities[i3 + 1] += (oy - py) * returnSpeed;
      velocities[i3 + 2] += (oz - pz) * returnSpeed;

      // Apply damping
      velocities[i3] *= damping;
      velocities[i3 + 1] *= damping;
      velocities[i3 + 2] *= damping;

      // Update position
      posArray[i3] += velocities[i3];
      posArray[i3 + 1] += velocities[i3 + 1];
      posArray[i3 + 2] += velocities[i3 + 2];
    }

    posAttr.needsUpdate = true;
  });

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-size"
          count={count}
          array={sizes}
          itemSize={1}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.035}
        color="#ffffff"
        transparent
        opacity={0.4}
        sizeAttenuation
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

// Accent particles (scattered around the scene)
function AccentParticles({ count = 30 }) {
  const pointsRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // Scatter around the QB text area
      pos[i * 3] = (Math.random() - 0.5) * 8;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 2 - 1;
    }
    return pos;
  }, [count]);

  useFrame((state) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y = state.clock.elapsedTime * 0.003;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.03}
        color="#444444"
        transparent
        opacity={0.3}
        sizeAttenuation
      />
    </points>
  );
}

// Scene
function Scene() {
  return (
    <>
      <ambientLight intensity={0.3} />
      <pointLight position={[10, 10, 10]} intensity={0.5} />

      <InteractiveParticles count={2500} />
      <AccentParticles count={30} />
    </>
  );
}

// Loader
function Loader() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0a]">
      <div className="w-10 h-10 rounded-full border border-neutral-800 border-t-neutral-500 animate-spin" />
    </div>
  );
}

// Loading indicator
function LoadingIndicator() {
  return (
    <div className="flex items-center justify-center gap-1.5 mt-10">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-white/40"
          style={{
            animation: "pulse-dot 1.4s ease-in-out infinite",
            animationDelay: `${i * 0.2}s`,
          }}
        />
      ))}
    </div>
  );
}

export function MockLandingPage({
  onSignIn,
  isLoading = false,
  loadingMessage = "Loading...",
  error,
  onClearError,
}: MockLandingPageProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center">
        <div className="w-10 h-10 rounded-full border border-neutral-800 border-t-neutral-500 animate-spin" />
        <p className="mt-6 text-neutral-400">{loadingMessage}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center px-6">
        <div className="max-w-md w-full text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center mb-6">
            <AlertCircle className="w-6 h-6 text-red-500" />
          </div>
          <h2 className="text-xl font-medium text-white mb-3">Authentication Failed</h2>
          <p className="text-neutral-500 mb-8">{error}</p>
          <div className="flex gap-3 justify-center">
            {onClearError && (
              <Button
                variant="outline"
                onClick={onClearError}
                className="bg-transparent border-neutral-800 text-neutral-300 hover:bg-neutral-900"
              >
                Dismiss
              </Button>
            )}
            {onSignIn && (
              <Button onClick={onSignIn} className="bg-white text-black hover:bg-neutral-200">
                Try Again
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#0a0a0a] overflow-hidden cursor-crosshair">
      {/* Header */}
      {onSignIn && (
        <header className="absolute top-0 left-0 right-0 z-20 p-6 sm:p-8">
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={onSignIn}
              className="bg-transparent border-neutral-800 text-neutral-300 hover:bg-neutral-900 hover:border-neutral-700 pointer-events-auto"
            >
              Sign in
            </Button>
          </div>
        </header>
      )}

      {/* 3D Canvas */}
      {mounted && (
        <div className="absolute inset-0">
          <Canvas
            camera={{ position: [0, 0, 4.5], fov: 50 }}
            dpr={[1, 2]}
            gl={{ antialias: true, powerPreference: "high-performance" }}
          >
            <Suspense fallback={null}>
              <Scene />
            </Suspense>
          </Canvas>
        </div>
      )}

      {!mounted && <Loader />}

      {/* Content */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center pointer-events-none px-6">
        <div className="text-center max-w-3xl">
          <h1 className="text-5xl sm:text-6xl md:text-7xl font-light text-white tracking-tight leading-[1.1] mb-6">
            AgentQ is building
            <br />
            <span className="text-neutral-500"></span>
          </h1>
          <p className="text-neutral-300 text-lg font-light max-w-md mx-auto">
            Your application is being crafted
          </p>
          <LoadingIndicator />
        </div>
      </div>

      {/* Footer */}
      <div className="absolute bottom-6 left-0 right-0 z-10 text-center">
        <p className="text-sm text-neutral-600">
          Powered by <span className="text-neutral-400 font-medium">AgentQ</span> from Qwikbuild
        </p>
      </div>

      {/* Hint */}
      <div className="absolute bottom-6 right-6 z-10">
        <p className="text-xs text-neutral-700">Move your mouse to interact</p>
      </div>

      {/* CSS for animations */}
      <style>{`
        @keyframes pulse-dot {
          0%, 80%, 100% {
            opacity: 0.2;
            transform: scale(0.8);
          }
          40% {
            opacity: 0.8;
            transform: scale(1.2);
          }
        }
      `}</style>
    </div>
  );
}

export default MockLandingPage;
