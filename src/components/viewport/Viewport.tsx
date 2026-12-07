"use client";

import { useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Grid, Lightformer, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitImpl } from "three-stdlib";
import * as THREE from "three";
import { useUi } from "@/store/ui";
import { useScene } from "@/store/scene";
import { SceneView } from "./SceneView";
import { WallTool } from "./WallTool";
import { Walkthrough } from "./Walkthrough";
import { bridge, type CameraPose } from "./bridge";

const FLY_SECONDS = 0.8;

function Rig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const controls = useRef<OrbitImpl>(null);
  const fly = useRef<{ from: CameraPose; to: CameraPose; t: number } | null>(null);
  const timer = useRef({ frames: 0, last: performance.now() });
  const walkthrough = useUi((s) => s.walkthrough);

  useEffect(() => {
    bridge.getPose = () => {
      const t = controls.current?.target ?? new THREE.Vector3();
      return { position: camera.position.toArray(), target: t.toArray(), fov: camera.fov };
    };
    bridge.flyTo = (to) => {
      const from = bridge.getPose!();
      fly.current = { from, to, t: 0 };
    };
    return () => {
      bridge.getPose = null;
      bridge.flyTo = null;
    };
  }, [camera]);

  useFrame(({ gl }, delta) => {
    const f = fly.current;
    if (f && controls.current) {
      f.t = Math.min(1, f.t + delta / FLY_SECONDS);
      const k = f.t * f.t * (3 - 2 * f.t);
      camera.position.fromArray(f.from.position).lerp(new THREE.Vector3(...f.to.position), k);
      controls.current.target.fromArray(f.from.target).lerp(new THREE.Vector3(...f.to.target), k);
      camera.fov = f.from.fov + (f.to.fov - f.from.fov) * k;
      camera.updateProjectionMatrix();
      controls.current.update();
      if (f.t >= 1) fly.current = null;
    }
    const tm = timer.current;
    tm.frames++;
    const now = performance.now();
    if (now - tm.last >= 500) {
      bridge.fps = Math.round((tm.frames * 1000) / (now - tm.last));
      bridge.triangles = gl.info.render.triangles;
      tm.frames = 0;
      tm.last = now;
    }
  });

  return walkthrough ? null : <OrbitControls ref={controls} makeDefault maxPolarAngle={Math.PI / 2 - 0.02} />;
}

export default function Viewport({ readOnly }: { readOnly: boolean }) {
  const tool = useUi((s) => s.tool);
  const walkthrough = useUi((s) => s.walkthrough);

  return (
    <Canvas
      shadows
      camera={{ position: [12, 9, 12], fov: 50, near: 0.1, far: 500 }}
      onPointerMissed={() => !readOnly && tool === "select" && useScene.getState().select([])}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
    >
      <color attach="background" args={["#dfe6ee"]} />
      <ambientLight intensity={0.25} />
      <directionalLight
        position={[20, 30, 10]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-camera-far={120}
        shadow-bias={-0.0005}
      />
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={2} position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
        <Lightformer form="rect" intensity={1} position={[10, 3, 0]} rotation-y={-Math.PI / 2} scale={[20, 6, 1]} />
        <Lightformer form="rect" intensity={1} position={[-10, 3, 0]} rotation-y={Math.PI / 2} scale={[20, 6, 1]} />
      </Environment>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow raycast={() => null}>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#c9d1d9" roughness={1} />
      </mesh>
      {!walkthrough && (
        <Grid
          args={[100, 100]}
          cellSize={1}
          sectionSize={5}
          cellColor="#9aa4af"
          sectionColor="#6b7684"
          fadeDistance={80}
          infiniteGrid
          raycast={() => null}
        />
      )}
      <SceneView readOnly={readOnly} />
      {!readOnly && tool === "wall" && <WallTool />}
      <Rig />
      {walkthrough && <Walkthrough />}
    </Canvas>
  );
}
