import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as THREE from 'three';

const inputPath = resolve('public/models/car-concept.glb');
const buffer = await readFile(inputPath);
const jsonLength = buffer.readUInt32LE(12);
const gltf = JSON.parse(buffer.toString('utf8', 20, 20 + jsonLength).trim());
const nodes = gltf.nodes ?? [];
const meshes = gltf.meshes ?? [];
const accessors = gltf.accessors ?? [];
const parentByNode = new Map();
const worldMatrices = new Map();

for (const [parentIndex, node] of nodes.entries()) {
  for (const childIndex of node.children ?? []) parentByNode.set(childIndex, parentIndex);
}

function localMatrix(node) {
  if (node.matrix) return new THREE.Matrix4().fromArray(node.matrix);
  return new THREE.Matrix4().compose(
    new THREE.Vector3().fromArray(node.translation ?? [0, 0, 0]),
    new THREE.Quaternion().fromArray(node.rotation ?? [0, 0, 0, 1]),
    new THREE.Vector3().fromArray(node.scale ?? [1, 1, 1]),
  );
}

function calculateWorldMatrix(index) {
  const cached = worldMatrices.get(index);
  if (cached) return cached;
  const local = localMatrix(nodes[index]);
  const parentIndex = parentByNode.get(index);
  const world = parentIndex === undefined
    ? local
    : calculateWorldMatrix(parentIndex).clone().multiply(local);
  worldMatrices.set(index, world);
  return world;
}

function transformedAccessorBox(accessorIndex, matrix) {
  const accessor = accessors[accessorIndex];
  if (!accessor?.min || !accessor?.max) return null;
  const box = new THREE.Box3();
  for (const x of [accessor.min[0], accessor.max[0]]) {
    for (const y of [accessor.min[1], accessor.max[1]]) {
      for (const z of [accessor.min[2], accessor.max[2]]) {
        box.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(matrix));
      }
    }
  }
  return box;
}

function nodeOwnBox(index) {
  const node = nodes[index];
  const mesh = node.mesh === undefined ? null : meshes[node.mesh];
  const box = new THREE.Box3();
  if (!mesh) return box;
  for (const primitive of mesh.primitives ?? []) {
    const positionAccessor = primitive.attributes?.POSITION;
    if (positionAccessor === undefined) continue;
    const primitiveBox = transformedAccessorBox(positionAccessor, calculateWorldMatrix(index));
    if (primitiveBox) box.union(primitiveBox);
  }
  return box;
}

function findNode(name) {
  const index = nodes.findIndex((node) => node.name === name);
  if (index < 0) throw new Error(`Missing node ${name}`);
  return index;
}

function boxData(box) {
  return {
    min: box.min.toArray(),
    max: box.max.toArray(),
    size: box.getSize(new THREE.Vector3()).toArray(),
    center: box.getCenter(new THREE.Vector3()).toArray(),
  };
}

function nodeData(name) {
  const index = findNode(name);
  const node = nodes[index];
  const parentIndex = parentByNode.get(index);
  const parent = parentIndex === undefined ? null : nodes[parentIndex];
  const parentWorld = parentIndex === undefined ? new THREE.Matrix4() : calculateWorldMatrix(parentIndex);
  return {
    name,
    index,
    parent: parent?.name ?? null,
    localPosition: node.translation ?? [0, 0, 0],
    localRotationQuaternion: node.rotation ?? [0, 0, 0, 1],
    localScale: node.scale ?? [1, 1, 1],
    parentRotationQuaternion: parent?.rotation ?? [0, 0, 0, 1],
    parentLocalAxesInWorld: {
      positiveX: new THREE.Vector3(1, 0, 0).transformDirection(parentWorld).toArray(),
      positiveY: new THREE.Vector3(0, 1, 0).transformDirection(parentWorld).toArray(),
      positiveZ: new THREE.Vector3(0, 0, 1).transformDirection(parentWorld).toArray(),
    },
    worldBounds: boxData(nodeOwnBox(index)),
  };
}

const steeringNames = [
  'InteriorSteeringCylinder',
  'InteriorSteeringWheel01',
  'InteriorSteeringWheel02',
  'InteriorSteeringWheel03',
  'InteriorSteeringWheel04',
];
const steeringBox = new THREE.Box3();
for (const name of steeringNames) steeringBox.union(nodeOwnBox(findNode(name)));

const report = {
  coordinateEvidence: {
    bodyBounds: boxData(nodeOwnBox(findNode('BodyUnderside'))),
    steeringAssemblyBounds: boxData(steeringBox),
    leftWindow: nodeData('BodyDoorLWindow'),
    rightWindow: nodeData('BodyDoorRWindow'),
    leftDoor: nodeData('BodyDoorLColor1'),
    rightDoor: nodeData('BodyDoorRColor1'),
  },
};

console.log(JSON.stringify(report, null, 2));
