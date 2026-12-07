"use client";

import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { TransformControls } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import type { Material, SceneNode } from "@/lib/scene/types";
import { defaultMaterialIdFor } from "@/lib/materials/defaults";
import { getThreeMaterial } from "@/lib/materials/textures";
import { useScene } from "@/store/scene";
import { useUi } from "@/store/ui";
import { boxDims, isBoxType, nodeGeometry, unitBox } from "./geometry";

const INSTANCE_THRESHOLD = 600;
const SNAP_MOVE = 0.25;
const SNAP_ROTATE = Math.PI / 12;
const SNAP_SCALE = 0.1;

const useThreeMaterial = (node: SceneNode) => {
  const id = node.materialId ?? defaultMaterialIdFor[node.type];
  const material = useScene((s) => s.graph.materials.find((m) => m.id === id));
  return useMemo(() => (material ? getThreeMaterial(material) : null), [material]);
};

const NodeView = memo(function NodeView({
  node,
  childrenOf,
  readOnly,
}: {
  node: SceneNode;
  childrenOf: Map<string, SceneNode[]>;
  readOnly: boolean;
}) {
  const layer = useScene((s) => s.graph.layers.find((l) => l.id === node.layerId));
  const selected = useScene((s) => s.selection.includes(node.id));
  const gizmoTarget = useScene((s) => !readOnly && s.selection.length === 1 && s.selection[0] === node.id);
  const tool = useUi((s) => s.tool);
  const mode = useUi((s) => s.gizmo);
  const snap = useUi((s) => s.snap);
  const material = useThreeMaterial(node);
  const [obj, setObj] = useState<THREE.Group | null>(null);
  const geometry = useMemo(() => nodeGeometry(node), [node]);
  const kids = childrenOf.get(node.id);
  if (layer && !layer.visible) return null;
  const locked = readOnly || layer?.locked || tool !== "select";
  const { position, rotation, scale } = node.transform;

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (locked || e.delta > 4) return;
    e.stopPropagation();
    useScene.getState().select([node.id], e.shiftKey || e.ctrlKey || e.metaKey);
  };

  const commit = () => {
    if (!obj) return;
    useScene.getState().setTransform(node.id, {
      position: obj.position.toArray(),
      rotation: [obj.rotation.x, obj.rotation.y, obj.rotation.z],
      scale: obj.scale.toArray(),
    });
  };

  return (
    <>
      <group ref={setObj} position={position} rotation={rotation} scale={scale}>
        {geometry && material && (
          <mesh
            geometry={geometry}
            material={material}
            castShadow
            receiveShadow
            onClick={onClick}
            raycast={locked ? () => null : undefined}
          />
        )}
        {geometry && selected && (
          <lineSegments raycast={() => null}>
            <edgesGeometry args={[geometry]} />
            <lineBasicMaterial color="#f59e0b" />
          </lineSegments>
        )}
        {kids?.map((k) => (
          <NodeView key={k.id} node={k} childrenOf={childrenOf} readOnly={readOnly} />
        ))}
      </group>
      {gizmoTarget && obj && tool === "select" && (
        <TransformControls
          object={obj}
          mode={mode}
          translationSnap={snap ? SNAP_MOVE : null}
          rotationSnap={snap ? SNAP_ROTATE : null}
          scaleSnap={snap ? SNAP_SCALE : null}
          onMouseUp={commit}
        />
      )}
    </>
  );
});

const InstancedBoxes = ({
  nodes,
  material,
  readOnly,
}: {
  nodes: SceneNode[];
  material: Material;
  readOnly: boolean;
}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const three = useMemo(() => getThreeMaterial(material), [material]);
  const locked = useScene((s) => s.graph.layers.filter((l) => l.locked).map((l) => l.id).join());
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    nodes.forEach((n, i) => {
      const [w, h, d] = boxDims(n);
      const dy = n.type === "floor" ? -h / 2 : n.type === "roof" ? h / 2 : 0;
      e.set(...n.transform.rotation);
      q.setFromEuler(e);
      s.set(w * n.transform.scale[0], h * n.transform.scale[1], d * n.transform.scale[2]);
      m.compose(new THREE.Vector3(...n.transform.position), q, s);
      m.multiply(new THREE.Matrix4().makeTranslation(0, dy / (h || 1), 0));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [nodes]);
  return (
    <instancedMesh
      key={nodes.length}
      ref={ref}
      args={[unitBox, three, nodes.length]}
      castShadow
      receiveShadow
      frustumCulled={false}
      onClick={(e) => {
        if (readOnly || e.delta > 4 || e.instanceId === undefined) return;
        const node = nodes[e.instanceId];
        if (!node || locked.split(",").includes(node.layerId)) return;
        e.stopPropagation();
        useScene.getState().select([node.id], e.shiftKey || e.ctrlKey || e.metaKey);
      }}
    />
  );
};

export function SceneView({ readOnly }: { readOnly: boolean }) {
  const nodes = useScene((s) => s.graph.nodes);
  const layers = useScene((s) => s.graph.layers);
  const materials = useScene((s) => s.graph.materials);
  const selection = useScene((s) => s.selection);
  const instanced = nodes.length > INSTANCE_THRESHOLD;

  const { roots, childrenOf, batches } = useMemo(() => {
    const ids = new Set(nodes.map((n) => n.id));
    const hidden = new Set(layers.filter((l) => !l.visible).map((l) => l.id));
    const picked = new Set(selection);
    const kids = new Map<string, SceneNode[]>();
    const top: SceneNode[] = [];
    const groups = new Map<string, SceneNode[]>();
    for (const n of nodes) {
      if (n.parentId && ids.has(n.parentId)) {
        kids.set(n.parentId, [...(kids.get(n.parentId) ?? []), n]);
        continue;
      }
      if (instanced && !picked.has(n.id) && isBoxType(n) && !kids.has(n.id)) {
        if (!hidden.has(n.layerId)) {
          const key = n.materialId ?? defaultMaterialIdFor[n.type];
          groups.set(key, [...(groups.get(key) ?? []), n]);
        }
        continue;
      }
      top.push(n);
    }
    return { roots: top, childrenOf: kids, batches: groups };
  }, [nodes, layers, selection, instanced]);

  return (
    <>
      {roots.map((n) => (
        <NodeView key={n.id} node={n} childrenOf={childrenOf} readOnly={readOnly} />
      ))}
      {[...batches].map(([id, list]) => {
        const material = materials.find((m) => m.id === id);
        return material ? <InstancedBoxes key={id} nodes={list} material={material} readOnly={readOnly} /> : null;
      })}
    </>
  );
}
