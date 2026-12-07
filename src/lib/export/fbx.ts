import * as THREE from "three";

interface MeshData {
  name: string;
  material: THREE.MeshStandardMaterial;
  vertices: number[];
  normals: number[];
  indices: number[];
}

function collect(scene: THREE.Scene): MeshData[] {
  const meshes: MeshData[] = [];
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const source = object.geometry as THREE.BufferGeometry;
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    geometry.applyMatrix4(object.matrixWorld);
    geometry.computeVertexNormals();
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    const vertices: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < position.count; i++) {
      vertices.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      const last = i % 3 === 2;
      indices.push(last ? -i - 1 : i);
    }
    meshes.push({
      name: object.name || "mesh",
      material: object.material as THREE.MeshStandardMaterial,
      vertices,
      normals,
      indices,
    });
  });
  return meshes;
}

const f = (n: number) => Number(n.toFixed(6)).toString();
const esc = (s: string) => s.replace(/"/g, "'");

export function exportFbx(scene: THREE.Scene): Uint8Array {
  const meshes = collect(scene);
  const ids = meshes.map((_, i) => ({ geometry: 1000 + i * 3, model: 1001 + i * 3, material: 1002 + i * 3 }));
  const lines: string[] = [];
  const push = (text: string) => lines.push(text);

  push("; FBX 7.4.0 project file");
  push("FBXHeaderExtension:  {");
  push("\tFBXHeaderVersion: 1003");
  push("\tFBXVersion: 7400");
  push('\tCreator: "Architectural Visualization Studio"');
  push("}");
  push("GlobalSettings:  {");
  push("\tVersion: 1000");
  push("\tProperties70:  {");
  push('\t\tP: "UpAxis", "int", "Integer", "",1');
  push('\t\tP: "UpAxisSign", "int", "Integer", "",1');
  push('\t\tP: "FrontAxis", "int", "Integer", "",2');
  push('\t\tP: "FrontAxisSign", "int", "Integer", "",1');
  push('\t\tP: "CoordAxis", "int", "Integer", "",0');
  push('\t\tP: "CoordAxisSign", "int", "Integer", "",1');
  push('\t\tP: "UnitScaleFactor", "double", "Number", "",100');
  push("\t}");
  push("}");
  push("Definitions:  {");
  push("\tVersion: 100");
  push(`\tCount: ${meshes.length * 3 + 1}`);
  push('\tObjectType: "GlobalSettings" {');
  push("\t\tCount: 1");
  push("\t}");
  push('\tObjectType: "Model" {');
  push(`\t\tCount: ${meshes.length}`);
  push("\t}");
  push('\tObjectType: "Geometry" {');
  push(`\t\tCount: ${meshes.length}`);
  push("\t}");
  push('\tObjectType: "Material" {');
  push(`\t\tCount: ${meshes.length}`);
  push("\t}");
  push("}");
  push("Objects:  {");
  meshes.forEach((mesh, i) => {
    const id = ids[i];
    push(`\tGeometry: ${id.geometry}, "Geometry::${esc(mesh.name)}", "Mesh" {`);
    push(`\t\tVertices: *${mesh.vertices.length} {`);
    push(`\t\t\ta: ${mesh.vertices.map(f).join(",")}`);
    push("\t\t}");
    push(`\t\tPolygonVertexIndex: *${mesh.indices.length} {`);
    push(`\t\t\ta: ${mesh.indices.join(",")}`);
    push("\t\t}");
    push("\t\tGeometryVersion: 124");
    push("\t\tLayerElementNormal: 0 {");
    push("\t\t\tVersion: 101");
    push('\t\t\tName: ""');
    push('\t\t\tMappingInformationType: "ByPolygonVertex"');
    push('\t\t\tReferenceInformationType: "Direct"');
    push(`\t\t\tNormals: *${mesh.normals.length} {`);
    push(`\t\t\t\ta: ${mesh.normals.map(f).join(",")}`);
    push("\t\t\t}");
    push("\t\t}");
    push("\t\tLayerElementMaterial: 0 {");
    push("\t\t\tVersion: 101");
    push('\t\t\tName: ""');
    push('\t\t\tMappingInformationType: "AllSame"');
    push('\t\t\tReferenceInformationType: "IndexToDirect"');
    push("\t\t\tMaterials: *1 {");
    push("\t\t\t\ta: 0");
    push("\t\t\t}");
    push("\t\t}");
    push("\t\tLayer: 0 {");
    push("\t\t\tVersion: 100");
    push("\t\t\tLayerElement:  {");
    push('\t\t\t\tType: "LayerElementNormal"');
    push("\t\t\t\tTypedIndex: 0");
    push("\t\t\t}");
    push("\t\t\tLayerElement:  {");
    push('\t\t\t\tType: "LayerElementMaterial"');
    push("\t\t\t\tTypedIndex: 0");
    push("\t\t\t}");
    push("\t\t}");
    push("\t}");
    push(`\tModel: ${id.model}, "Model::${esc(mesh.name)}", "Mesh" {`);
    push("\t\tVersion: 232");
    push("\t\tProperties70:  {");
    push('\t\t\tP: "Lcl Translation", "Lcl Translation", "", "A",0,0,0');
    push('\t\t\tP: "Lcl Rotation", "Lcl Rotation", "", "A",0,0,0');
    push('\t\t\tP: "Lcl Scaling", "Lcl Scaling", "", "A",1,1,1');
    push("\t\t}");
    push("\t\tShading: T");
    push('\t\tCulling: "CullingOff"');
    push("\t}");
    const m = mesh.material;
    const rgb = m.color.getRGB(new THREE.Color(), THREE.SRGBColorSpace);
    push(`\tMaterial: ${id.material}, "Material::${esc(m.name)}", "" {`);
    push("\t\tVersion: 102");
    push('\t\tShadingModel: "phong"');
    push("\t\tMultiLayer: 0");
    push("\t\tProperties70:  {");
    push(`\t\t\tP: "DiffuseColor", "Color", "", "A",${f(rgb.r)},${f(rgb.g)},${f(rgb.b)}`);
    push(`\t\t\tP: "Opacity", "double", "Number", "",${f(m.opacity)}`);
    push(`\t\t\tP: "Shininess", "double", "Number", "",${f(Math.max(1, (1 - m.roughness) * 100))}`);
    push("\t\t}");
    push("\t}");
  });
  push("}");
  push("Connections:  {");
  meshes.forEach((_, i) => {
    const id = ids[i];
    push(`\tC: "OO",${id.model},0`);
    push(`\tC: "OO",${id.geometry},${id.model}`);
    push(`\tC: "OO",${id.material},${id.model}`);
  });
  push("}");
  return new TextEncoder().encode(lines.join("\n") + "\n");
}
