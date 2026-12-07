"use client";

import { useState } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { snap, wallFromPoints } from "@/lib/layout-ui/factory";
import { useScene } from "@/store/scene";
import { useUi } from "@/store/ui";

const STEP = 0.25;
const MIN_LENGTH = 0.1;

type Pt = [number, number];

export function WallTool() {
  const [start, setStart] = useState<Pt | null>(null);
  const [cursor, setCursor] = useState<Pt | null>(null);
  const snapOn = useUi((s) => s.snap);

  const point = (e: ThreeEvent<PointerEvent | MouseEvent>): Pt =>
    snapOn ? [snap(e.point.x, STEP), snap(e.point.z, STEP)] : [e.point.x, e.point.z];

  const length = start && cursor ? Math.hypot(cursor[0] - start[0], cursor[1] - start[1]) : 0;
  const yaw = start && cursor ? Math.atan2(-(cursor[1] - start[1]), cursor[0] - start[0]) : 0;

  return (
    <>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.001, 0]}
        onPointerMove={(e) => setCursor(point(e))}
        onClick={(e) => {
          if (e.delta > 4) return;
          e.stopPropagation();
          const p = point(e);
          if (!start) return setStart(p);
          if (Math.hypot(p[0] - start[0], p[1] - start[1]) < MIN_LENGTH) return;
          useScene.getState().addNodes([wallFromPoints(start, p)]);
          setStart(p);
        }}
        onContextMenu={(e) => {
          e.stopPropagation();
          setStart(null);
        }}
        onDoubleClick={() => setStart(null)}
      >
        <planeGeometry args={[400, 400]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {cursor && (
        <mesh position={[cursor[0], 0.05, cursor[1]]} raycast={() => null}>
          <sphereGeometry args={[0.08]} />
          <meshBasicMaterial color="#f59e0b" />
        </mesh>
      )}
      {start && cursor && length > 0 && (
        <mesh
          position={[(start[0] + cursor[0]) / 2, 1.4, (start[1] + cursor[1]) / 2]}
          rotation={[0, yaw, 0]}
          raycast={() => null}
        >
          <boxGeometry args={[length, 2.8, 0.2]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.4} />
        </mesh>
      )}
    </>
  );
}
