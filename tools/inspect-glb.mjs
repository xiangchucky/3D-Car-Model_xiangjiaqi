import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const inputPath = resolve(process.argv[2] ?? 'public/models/car-concept.glb');
const buffer = await readFile(inputPath);

if (buffer.toString('utf8', 0, 4) !== 'glTF') {
  throw new Error(`${inputPath} is not a binary glTF file`);
}

const version = buffer.readUInt32LE(4);
const declaredLength = buffer.readUInt32LE(8);
const jsonChunkLength = buffer.readUInt32LE(12);
const jsonChunkType = buffer.toString('utf8', 16, 20);
if (jsonChunkType !== 'JSON') throw new Error(`Expected JSON chunk, received ${jsonChunkType}`);

const gltf = JSON.parse(buffer.toString('utf8', 20, 20 + jsonChunkLength).trim());
const nodes = gltf.nodes ?? [];
const meshes = gltf.meshes ?? [];
const materials = gltf.materials ?? [];
const candidates = [];

function nodeLabel(index) {
  const node = nodes[index];
  const mesh = node.mesh === undefined ? null : meshes[node.mesh];
  const parts = [`${node.name ?? `node_${index}`}`];
  if (mesh) parts.push(`mesh=${mesh.name ?? node.mesh}`);
  if (node.translation) parts.push(`t=${JSON.stringify(node.translation)}`);
  if (node.rotation) parts.push(`r=${JSON.stringify(node.rotation)}`);
  return `${parts.join(' | ')} (#${index})`;
}

function printNode(index, depth = 0) {
  const node = nodes[index];
  const label = nodeLabel(index);
  console.log(`${'  '.repeat(depth)}- ${label}`);
  if (/door|window|glass|wind|hood|bonnet|trunk|hatch|wheel|rim|light|mirror/i.test(label)) {
    candidates.push(label);
  }
  for (const child of node.children ?? []) printNode(child, depth + 1);
}

console.log(`FILE=${inputPath}`);
console.log(`BYTES=${buffer.length}`);
console.log(`GLB_VERSION=${version}`);
console.log(`DECLARED_LENGTH=${declaredLength}`);
console.log(`SCENES=${gltf.scenes?.length ?? 0}`);
console.log(`NODES=${nodes.length}`);
console.log(`MESHES=${meshes.length}`);
console.log(`MATERIALS=${materials.length}`);
console.log(`ANIMATIONS=${gltf.animations?.length ?? 0}`);
console.log(`EXTENSIONS_USED=${(gltf.extensionsUsed ?? []).join(',')}`);
console.log('\nNODE_TREE');

for (const [sceneIndex, scene] of (gltf.scenes ?? []).entries()) {
  console.log(`Scene ${sceneIndex}: ${scene.name ?? '(unnamed)'}`);
  for (const nodeIndex of scene.nodes ?? []) printNode(nodeIndex, 1);
}

console.log('\nMATERIALS');
for (const [index, material] of materials.entries()) {
  console.log(`- #${index} ${material.name ?? '(unnamed)'}`);
}

console.log('\nCONTROLLABLE_CANDIDATES');
for (const candidate of candidates) console.log(`- ${candidate}`);

