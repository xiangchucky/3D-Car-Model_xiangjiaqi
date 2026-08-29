import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

class NodeFileReader {
  result = null;
  onloadend = null;
  onerror = null;

  readAsArrayBuffer(blob) {
    blob.arrayBuffer()
      .then((buffer) => {
        this.result = buffer;
        this.onloadend?.({ target: this });
      })
      .catch((error) => this.onerror?.(error));
  }

  readAsDataURL(blob) {
    blob.arrayBuffer()
      .then((buffer) => {
        const base64 = Buffer.from(buffer).toString('base64');
        this.result = `data:${blob.type};base64,${base64}`;
        this.onloadend?.({ target: this });
      })
      .catch((error) => this.onerror?.(error));
  }
}

globalThis.FileReader = NodeFileReader;

const car = new THREE.Group();
car.name = 'nova_x_vehicle';

const materials = {
  paint: new THREE.MeshPhysicalMaterial({
    name: 'AuroraSilverPaint',
    color: 0x8fa9bc,
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  }),
  paintDark: new THREE.MeshStandardMaterial({
    name: 'GraphiteLowerBody',
    color: 0x111820,
    metalness: 0.72,
    roughness: 0.3,
  }),
  glass: new THREE.MeshPhysicalMaterial({
    name: 'SmartGlass',
    color: 0x5f9fbd,
    metalness: 0.05,
    roughness: 0.08,
    transmission: 0.34,
    transparent: true,
    opacity: 0.78,
    thickness: 0.08,
    clearcoat: 1,
    side: THREE.DoubleSide,
  }),
  glassDark: new THREE.MeshPhysicalMaterial({
    name: 'PanoramicGlass',
    color: 0x07151d,
    metalness: 0.18,
    roughness: 0.08,
    transmission: 0.12,
    transparent: true,
    opacity: 0.92,
    clearcoat: 1,
  }),
  rubber: new THREE.MeshStandardMaterial({
    name: 'TireRubber', color: 0x080b0d, metalness: 0.05, roughness: 0.82,
  }),
  rim: new THREE.MeshStandardMaterial({
    name: 'AeroAlloy', color: 0x7f8991, metalness: 0.94, roughness: 0.2,
  }),
  rimDark: new THREE.MeshStandardMaterial({
    name: 'AeroInsert', color: 0x11171c, metalness: 0.7, roughness: 0.25,
  }),
  light: new THREE.MeshStandardMaterial({
    name: 'PixelHeadlight', color: 0xd6fbff, emissive: 0x65d7ff, emissiveIntensity: 4,
  }),
  tail: new THREE.MeshStandardMaterial({
    name: 'TailLight', color: 0xff264f, emissive: 0xff0735, emissiveIntensity: 3.4,
  }),
  trim: new THREE.MeshStandardMaterial({
    name: 'SatinTrim', color: 0x28343c, metalness: 0.82, roughness: 0.26,
  }),
  interior: new THREE.MeshStandardMaterial({
    name: 'Interior', color: 0x101418, metalness: 0.15, roughness: 0.62,
  }),
};

function rounded(name, size, position, material, radius = 0.12, rotation = [0, 0, 0]) {
  const geometry = new RoundedBoxGeometry(size[0], size[1], size[2], 5, radius);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  car.add(mesh);
  return mesh;
}

function cylinder(name, radius, length, position, material) {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, 48, 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  car.add(mesh);
  return mesh;
}

// Aerodynamic skateboard and sculpted body volumes.
rounded('body_main', [5.45, 0.72, 2.08], [0, 0.82, 0], materials.paint, 0.29);
rounded('body_lower', [5.18, 0.28, 2.18], [-0.03, 0.46, 0], materials.paintDark, 0.12);
rounded('hood_sculpture', [1.62, 0.28, 1.92], [1.82, 1.19, 0], materials.paint, 0.14, [0, 0, -0.035]);
rounded('rear_deck', [0.92, 0.32, 1.98], [-2.22, 1.16, 0], materials.paint, 0.14, [0, 0, 0.025]);
rounded('front_bumper', [0.26, 0.54, 1.9], [2.73, 0.67, 0], materials.paintDark, 0.1);
rounded('rear_bumper', [0.24, 0.48, 1.92], [-2.72, 0.69, 0], materials.paintDark, 0.1);
rounded('active_grille', [0.055, 0.28, 1.2], [2.875, 0.72, 0], materials.trim, 0.025);
rounded('panoramic_roof', [2.55, 0.14, 1.72], [-0.32, 2.02, 0], materials.glassDark, 0.13, [0, 0, 0.015]);

// Cabin frame: roof rails, pillars and interior shell leave the four side glasses independent.
rounded('cabin_interior', [3.2, 0.66, 1.72], [-0.28, 1.48, 0], materials.interior, 0.22);
for (const side of [-1, 1]) {
  rounded(`roof_rail_${side > 0 ? 'left' : 'right'}`, [3.15, 0.12, 0.11], [-0.3, 1.95, side * 0.91], materials.trim, 0.04);
  rounded(`beltline_${side > 0 ? 'left' : 'right'}`, [3.62, 0.11, 0.08], [-0.18, 1.12, side * 1.045], materials.trim, 0.035);
  rounded(`a_pillar_${side}`, [0.16, 0.92, 0.13], [1.28, 1.55, side * 0.96], materials.trim, 0.045, [0, 0, -0.32]);
  rounded(`b_pillar_${side}`, [0.14, 0.9, 0.13], [0.02, 1.55, side * 0.965], materials.trim, 0.035);
  rounded(`c_pillar_${side}`, [0.18, 0.9, 0.13], [-1.42, 1.54, side * 0.95], materials.trim, 0.045, [0, 0, 0.28]);
}

// Fixed front and rear glazing.
rounded('windshield_front', [0.07, 0.78, 1.67], [1.38, 1.57, 0], materials.glass, 0.03, [0, 0, -0.33]);
rounded('windshield_rear', [0.07, 0.72, 1.65], [-1.53, 1.55, 0], materials.glassDark, 0.03, [0, 0, 0.29]);

const windows = [
  ['window_front_left', 0.64, 1],
  ['window_front_right', 0.64, -1],
  ['window_rear_left', -0.68, 1],
  ['window_rear_right', -0.68, -1],
];

for (const [name, x, side] of windows) {
  const width = name.includes('front') ? 1.08 : 1.18;
  const rotationZ = name.includes('front') ? -0.025 : 0.025;
  const glass = rounded(name, [width, 0.66, 0.04], [x, 1.54, side * 1.015], materials.glass, 0.075, [0, 0, rotationZ]);
  glass.userData.windowId = name.replace('window_', '').replace('front_left', 'frontLeft').replace('front_right', 'frontRight').replace('rear_left', 'rearLeft').replace('rear_right', 'rearRight');
  glass.userData.openOffsetY = -0.72;
}

// Door skins and subtle handles.
for (const side of [-1, 1]) {
  const suffix = side > 0 ? 'left' : 'right';
  rounded(`door_front_${suffix}`, [1.35, 0.65, 0.07], [0.64, 0.78, side * 1.055], materials.paint, 0.1);
  rounded(`door_rear_${suffix}`, [1.43, 0.65, 0.07], [-0.77, 0.78, side * 1.055], materials.paint, 0.1);
  rounded(`handle_front_${suffix}`, [0.34, 0.045, 0.035], [0.5, 1.02, side * 1.105], materials.trim, 0.015);
  rounded(`handle_rear_${suffix}`, [0.34, 0.045, 0.035], [-0.9, 1.02, side * 1.105], materials.trim, 0.015);
  rounded(`mirror_${suffix}`, [0.38, 0.16, 0.22], [1.12, 1.43, side * 1.22], materials.paintDark, 0.07, [0, side * 0.12, 0]);
  rounded(`side_skirt_${suffix}`, [3.85, 0.16, 0.1], [-0.05, 0.37, side * 1.08], materials.paintDark, 0.045);
}

// Wheels and aerodynamic rims.
const wheelPositions = [
  ['front_left', 1.73, 1.13], ['front_right', 1.73, -1.13],
  ['rear_left', -1.72, 1.13], ['rear_right', -1.72, -1.13],
];

for (const [name, x, z] of wheelPositions) {
  cylinder(`tire_${name}`, 0.48, 0.32, [x, 0.52, z], materials.rubber);
  cylinder(`rim_${name}`, 0.33, 0.335, [x, 0.52, z], materials.rim);
  cylinder(`hub_${name}`, 0.12, 0.35, [x, 0.52, z], materials.rimDark);
}

// Signature lamps and sensor details.
for (const z of [-0.62, 0.62]) {
  rounded(`headlamp_${z}`, [0.06, 0.18, 0.57], [2.86, 1.08, z], materials.light, 0.045);
  rounded(`tail_lamp_${z}`, [0.06, 0.16, 0.58], [-2.84, 1.08, z], materials.tail, 0.04);
}
rounded('front_light_bar', [0.05, 0.045, 1.55], [2.88, 1.19, 0], materials.light, 0.02);
rounded('rear_light_bar', [0.05, 0.05, 1.58], [-2.86, 1.18, 0], materials.tail, 0.02);
rounded('lidar_pod', [0.3, 0.12, 0.34], [0.42, 2.13, 0], materials.glassDark, 0.06);
rounded('front_sensor', [0.06, 0.22, 0.25], [2.89, 0.7, 0], materials.glassDark, 0.04);

car.updateMatrixWorld(true);

const exporter = new GLTFExporter();
const arrayBuffer = await exporter.parseAsync(car, {
  binary: true,
  onlyVisible: true,
  truncateDrawRange: true,
});

const outputPath = resolve('public/models/nova-x.glb');
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, Buffer.from(arrayBuffer));
console.log(`Generated ${outputPath} (${Buffer.byteLength(Buffer.from(arrayBuffer))} bytes)`);

