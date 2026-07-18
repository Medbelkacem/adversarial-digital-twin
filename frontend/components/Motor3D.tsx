"use client";

// R3F rotating industrial motor. Must be loaded via next/dynamic({ssr:false})
// from any page, since react-three-fiber touches window/canvas at import time.
import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import * as THREE from "three";

interface Motor3DProps {
  rpm?: number;
  severity?: number; // 0-1, drives wobble + red glow
  color?: string; // healthy/base accent color
  interactive?: boolean;
  className?: string;
}

function lerpColor(a: THREE.Color, b: THREE.Color, t: number) {
  return a.clone().lerp(b, t);
}

function MotorRig({ rpm = 1780, severity = 0, color = "#22d3ee" }: Motor3DProps) {
  const shaftGroup = useRef<THREE.Group>(null);
  const wobbleGroup = useRef<THREE.Group>(null);
  const glowLight = useRef<THREE.PointLight>(null);

  const baseColor = useMemo(() => new THREE.Color(color), [color]);
  const critColor = useMemo(() => new THREE.Color("#ef4444"), []);
  const bodyColor = useMemo(() => lerpColor(baseColor, critColor, Math.min(1, severity * 1.1)), [baseColor, critColor, severity]);

  const angularSpeed = (rpm / 60) * Math.PI * 2 * 0.28; // scaled for visual legibility

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (shaftGroup.current) {
      shaftGroup.current.rotation.x += angularSpeed * delta;
    }
    if (wobbleGroup.current) {
      const wobbleAmt = severity * 0.045;
      wobbleGroup.current.rotation.z = Math.sin(t * (8 + severity * 30)) * wobbleAmt;
      wobbleGroup.current.position.y = Math.sin(t * (14 + severity * 40)) * wobbleAmt * 0.35;
    }
    if (glowLight.current) {
      glowLight.current.intensity = severity * (2.2 + Math.sin(t * 20) * 0.6);
    }
  });

  return (
    <group ref={wobbleGroup}>
      {/* Base / mounting foot */}
      <mesh position={[0, -1.05, 0]} receiveShadow>
        <boxGeometry args={[2.6, 0.25, 1.3]} />
        <meshStandardMaterial color="#111a2c" metalness={0.6} roughness={0.5} />
      </mesh>

      {/* Motor housing */}
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.72, 0.72, 2.1, 32]} />
        <meshStandardMaterial color={bodyColor} metalness={0.75} roughness={0.28} />
      </mesh>

      {/* Cooling fins along housing */}
      {Array.from({ length: 14 }).map((_, i) => (
        <mesh key={i} position={[-1.0 + (i * 2.0) / 13, 0, 0]} castShadow>
          <torusGeometry args={[0.78, 0.035, 8, 32]} />
          <meshStandardMaterial color="#0b1220" metalness={0.5} roughness={0.6} />
        </mesh>
      ))}

      {/* Rotating shaft assembly */}
      <group ref={shaftGroup}>
        <mesh position={[1.35, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 0.9, 20]} />
          <meshStandardMaterial color="#c8d3e0" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* Fan blades on shaft end */}
        <group position={[1.85, 0, 0]}>
          {Array.from({ length: 6 }).map((_, i) => (
            <mesh key={i} rotation={[(i * Math.PI) / 3, 0, 0]} castShadow>
              <boxGeometry args={[0.05, 0.55, 0.14]} />
              <meshStandardMaterial color="#22d3ee" metalness={0.6} roughness={0.3} emissive="#22d3ee" emissiveIntensity={0.15} />
            </mesh>
          ))}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.1, 0.1, 0.12, 16]} />
            <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      </group>

      {/* Junction box on top */}
      <mesh position={[-0.2, 0.85, 0]} castShadow>
        <boxGeometry args={[0.55, 0.4, 0.55]} />
        <meshStandardMaterial color="#182338" metalness={0.5} roughness={0.5} />
      </mesh>

      {/* Severity glow light */}
      <pointLight ref={glowLight} position={[0, 0, 0]} color="#ef4444" intensity={0} distance={4} />
    </group>
  );
}

/** Rotating 3D motor visualization. Wrap with next/dynamic({ssr:false}). */
export default function Motor3D({ rpm = 1780, severity = 0, color = "#22d3ee", interactive = true, className }: Motor3DProps) {
  return (
    <div className={className}>
      <Canvas
        shadows
        camera={{ position: [3.4, 1.8, 3.4], fov: 40 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        style={{ background: "transparent" }}
      >
        {/* No scene background set (THREE.Color has no alpha channel) — this
            keeps the canvas genuinely transparent so the glass card shows through. */}
        <ambientLight intensity={0.45} />
        <directionalLight position={[4, 5, 3]} intensity={1.1} castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-4, 2, -3]} intensity={0.35} color="#22d3ee" />
        <Suspense fallback={null}>
          <MotorRig rpm={rpm} severity={severity} color={color} />
          <ContactShadows position={[0, -1.18, 0]} opacity={0.5} scale={6} blur={2.4} far={2} />
        </Suspense>
        {interactive && (
          <OrbitControls
            enablePan={false}
            enableZoom={false}
            minPolarAngle={Math.PI / 3}
            maxPolarAngle={Math.PI / 1.9}
            autoRotate
            autoRotateSpeed={0.6}
          />
        )}
      </Canvas>
    </div>
  );
}
