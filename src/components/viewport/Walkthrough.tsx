"use client";

import { useEffect, useMemo, useRef } from "react";
import { PointerLockControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { doorBoxes, resolveCollision, wallBoxes } from "@/lib/layout-ui/collision";
import { bridge } from "./bridge";
import { useScene } from "@/store/scene";
import { useUi } from "@/store/ui";

const EYE = 1.6;
const SPEED = 3;
const RADIUS = 0.3;

export function Walkthrough() {
  const camera = useThree((s) => s.camera);
  const nodes = useScene((s) => s.graph.nodes);
  const layers = useScene((s) => s.graph.layers);
  const keys = useRef(new Set<string>());
  const dir = useRef(new THREE.Vector3());

  const { walls, doors } = useMemo(() => {
    const hidden = new Set(layers.filter((l) => !l.visible).map((l) => l.id));
    const visible = nodes.filter((n) => !hidden.has(n.layerId));
    return { walls: wallBoxes(visible), doors: doorBoxes(visible, RADIUS) };
  }, [nodes, layers]);

  useEffect(() => {
    const flat = new THREE.Vector3();
    camera.getWorldDirection(flat);
    flat.y = 0;
    flat.normalize();
    const target = bridge.getPose?.().target ?? [0, 0, 0];
    camera.position.set(target[0], EYE, target[2]);
    camera.lookAt(target[0] + flat.x, EYE, target[2] + flat.z);
    const down = (e: KeyboardEvent) => keys.current.add(e.code);
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [camera]);

  useFrame((_, delta) => {
    const k = keys.current;
    const forward = Number(k.has("KeyW")) - Number(k.has("KeyS"));
    const strafe = Number(k.has("KeyD")) - Number(k.has("KeyA"));
    camera.position.y = EYE;
    if (!forward && !strafe) return;
    camera.getWorldDirection(dir.current);
    dir.current.y = 0;
    dir.current.normalize();
    const step = Math.min(delta, 0.05) * SPEED;
    const dx = dir.current.x * forward - dir.current.z * strafe;
    const dz = dir.current.z * forward + dir.current.x * strafe;
    const [x, z] = resolveCollision(
      camera.position.x + dx * step,
      camera.position.z + dz * step,
      walls,
      doors,
      RADIUS,
    );
    camera.position.x = x;
    camera.position.z = z;
  });

  return <PointerLockControls onUnlock={() => useUi.getState().set({ walkthrough: false })} />;
}
