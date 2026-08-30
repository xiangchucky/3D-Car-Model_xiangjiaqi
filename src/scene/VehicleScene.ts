import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import type { WindowId, WindowStateMap, WindowStore } from '../domain/windows';
import { WINDOW_IDS, WINDOW_LABELS } from '../domain/windows';

interface SceneCallbacks {
  onLoadProgress(percent: number): void;
  onReady(): void;
  onError(message: string): void;
  onWindowClick(id: WindowId): void;
  onWindowHover(id: WindowId | null): void;
  onFps(fps: number): void;
}

interface WindowBinding {
  glass: THREE.Object3D;
  closedPosition: THREE.Vector3;
  openOffset: THREE.Vector3;
  hitZone?: THREE.Mesh;
  hoverSurface?: THREE.Mesh;
}

interface HighlightMaterialState {
  material: THREE.MeshStandardMaterial;
  emissive: THREE.Color;
  emissiveIntensity: number;
}

export type VisualTheme = 'dark' | 'light';

const SCENE_THEME_CONFIG: Record<VisualTheme, {
  fogColor: number;
  fogDensity: number;
  platformColor: number;
  platformOpacity: number;
  shadowColor: number;
  shadowOpacity: number;
}> = {
  dark: {
    fogColor: 0x0b0f12,
    fogDensity: 0.026,
    platformColor: 0x151b1e,
    platformOpacity: 0.82,
    shadowColor: 0x000000,
    shadowOpacity: 0.3,
  },
  light: {
    fogColor: 0xc7d3d8,
    fogDensity: 0.018,
    platformColor: 0xafbcc1,
    platformOpacity: 0.68,
    shadowColor: 0x26343a,
    shadowOpacity: 0.22,
  },
};

const NODE_NAMES: Record<WindowId, string> = {
  frontLeft: 'window_front_left',
  frontRight: 'window_front_right',
  rearLeft: 'window_rear_left',
  rearRight: 'window_rear_right',
};

const PRIMARY_MODEL_URL = '/models/car-concept.glb';
const FALLBACK_MODEL_URL = '/models/nova-x.glb';
const STUDIO_ENVIRONMENT_URL = '/environments/pav_studio_03_1k.hdr';
const DRIVER_WINDOW_ID: WindowId = 'frontLeft';
const DRIVER_WINDOW_NODE = 'BodyDoorLWindow';
const FRONT_RIGHT_WINDOW_ID: WindowId = 'frontRight';
const FRONT_RIGHT_WINDOW_NODE = 'BodyDoorRWindow';

const HIT_ZONE_CONFIG: Record<WindowId, { x: number; y: number; z: number; width: number }> = {
  frontLeft: { x: 0.64, y: 1.54, z: 1.06, width: 1.08 },
  frontRight: { x: 0.64, y: 1.54, z: -1.06, width: 1.08 },
  rearLeft: { x: -0.68, y: 1.54, z: 1.06, width: 1.18 },
  rearRight: { x: -0.68, y: 1.54, z: -1.06, width: 1.18 },
};

export class VehicleScene {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly controls: OrbitControls;
  private readonly environmentReady: Promise<void>;
  private readonly clock = new THREE.Clock();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly bindings = new Map<WindowId, WindowBinding>();
  private readonly hitZones: THREE.Mesh[] = [];
  private readonly directWindowMeshes: THREE.Mesh[] = [];
  private readonly driverHighlightMaterials: HighlightMaterialState[] = [];
  private readonly modelRoot = new THREE.Group();
  private readonly resizeObserver: ResizeObserver;
  private pointerStart: { x: number; y: number; windowId: WindowId | null } | null = null;
  private hoveredWindow: WindowId | null = null;
  private latestState: Readonly<WindowStateMap> | null = null;
  private frameCount = 0;
  private fpsElapsed = 0;
  private environmentTexture: THREE.Texture | null = null;
  private visualTheme: VisualTheme = 'dark';
  private platformMaterial: THREE.ShaderMaterial | null = null;
  private contactShadowMaterial: THREE.ShadowMaterial | null = null;
  private unsubscribeStore: (() => void) | null = null;

  constructor(
    private readonly container: HTMLElement,
    private readonly store: WindowStore,
    private readonly callbacks: SceneCallbacks,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.78;
    this.renderer.domElement.className = 'vehicle-canvas';
    this.renderer.domElement.setAttribute('aria-label', 'NOVA X 三维车模，可拖动旋转并直接点击车窗');
    this.container.append(this.renderer.domElement);

    this.camera.position.set(7.4, 3.6, 7.4);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.95, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 13;
    this.controls.minPolarAngle = Math.PI * 0.27;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.rotateSpeed = 0.62;
    this.controls.zoomSpeed = 0.72;
    this.controls.saveState();

    this.modelRoot.name = 'vehicle_runtime_root';
    this.scene.add(this.modelRoot);
    this.environmentReady = this.setupEnvironment();
    this.bindPointerEvents();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    this.unsubscribeStore = this.store.subscribe((state) => {
      this.latestState = state;
    });
    this.resize();
    this.renderer.setAnimationLoop(() => this.render());
  }

  async load(): Promise<void> {
    await this.environmentReady;
    const loader = new GLTFLoader();
    try {
      const vehicle = await this.loadModel(loader, PRIMARY_MODEL_URL, 'car_concept_glb');
      this.prepareModel(vehicle);
      this.bindDriverWindow(vehicle);
      this.bindFrontRightWindow(vehicle);
      this.callbacks.onReady();
    } catch (primaryError) {
      console.error('[NOVA][GLTFLoader] primary onError triggered', primaryError);
      console.warn('[NOVA][GLTFLoader] loading fallback', FALLBACK_MODEL_URL);
      try {
        const fallback = await this.loadModel(loader, FALLBACK_MODEL_URL, 'nova_x_fallback_glb');
        this.prepareModel(fallback);
        this.bindWindows(fallback);
        this.callbacks.onReady();
      } catch (fallbackError) {
        const primaryDetail = primaryError instanceof Error ? primaryError.message : String(primaryError);
        const fallbackDetail = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
        console.error('[NOVA][GLTFLoader] fallback onError triggered', fallbackError);
        this.callbacks.onError(`3D 车模加载失败：主模型 ${primaryDetail}；fallback ${fallbackDetail}`);
      }
    }
  }

  resetCamera(): void {
    this.controls.reset();
  }

  setTheme(theme: VisualTheme): void {
    this.visualTheme = theme;
    this.applySceneTheme();
  }

  getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  getWindowScreenPoint(id: WindowId): { x: number; y: number } | null {
    const binding = this.bindings.get(id);
    if (!binding) return null;
    const bounds = new THREE.Box3().setFromObject(binding.glass);
    if (bounds.isEmpty()) return null;
    const size = bounds.getSize(new THREE.Vector3());
    const world = bounds.getCenter(new THREE.Vector3());
    world.y = bounds.max.y - size.y * 0.42;
    world.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((world.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - world.y) / 2) * rect.height,
    };
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.unsubscribeStore?.();
    this.controls.dispose();
    this.environmentTexture?.dispose();
    this.renderer.dispose();
  }

  private async setupEnvironment(): Promise<void> {
    const initialTheme = SCENE_THEME_CONFIG[this.visualTheme];
    this.scene.fog = new THREE.FogExp2(initialTheme.fogColor, initialTheme.fogDensity);
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnvironment = new RoomEnvironment();
    const fallbackEnvironment = pmremGenerator.fromScene(roomEnvironment, 0.06).texture;
    this.scene.environment = fallbackEnvironment;
    this.environmentTexture = fallbackEnvironment;
    roomEnvironment.dispose();

    try {
      const sourceEnvironment = await new RGBELoader().loadAsync(STUDIO_ENVIRONMENT_URL);
      sourceEnvironment.mapping = THREE.EquirectangularReflectionMapping;
      const studioEnvironment = pmremGenerator.fromEquirectangular(sourceEnvironment).texture;
      sourceEnvironment.dispose();
      fallbackEnvironment.dispose();
      this.scene.environment = studioEnvironment;
      this.scene.environmentIntensity = 0.66;
      this.scene.environmentRotation.set(0, THREE.MathUtils.degToRad(26), 0);
      this.environmentTexture = studioEnvironment;
      console.info('[NOVA][ENVIRONMENT] HDRI ready', STUDIO_ENVIRONMENT_URL);
    } catch (error) {
      console.warn('[NOVA][ENVIRONMENT] HDRI unavailable; RoomEnvironment fallback retained', error);
    } finally {
      pmremGenerator.dispose();
    }

    const hemisphere = new THREE.HemisphereLight(0xe7eef0, 0x111518, 0.5);
    this.scene.add(hemisphere);

    const key = new THREE.RectAreaLight(0xfff4e8, 2.4, 7.5, 3.2);
    key.position.set(4.8, 6.2, 4.2);
    key.lookAt(0, 0.75, 0);
    this.scene.add(key);

    const fill = new THREE.RectAreaLight(0xdbe8ee, 1.05, 5.5, 2.6);
    fill.position.set(-4.5, 3.8, 3.8);
    fill.lookAt(0, 0.7, 0);
    this.scene.add(fill);

    const rim = new THREE.RectAreaLight(0xf4f8f9, 1.35, 4.8, 2.1);
    rim.position.set(-3.8, 4.6, -4.8);
    rim.lookAt(0, 0.9, 0);
    this.scene.add(rim);

    const shadowKey = new THREE.DirectionalLight(0xfff8f0, 0.52);
    shadowKey.position.set(5.5, 8.5, 4.5);
    shadowKey.castShadow = true;
    shadowKey.shadow.mapSize.set(2048, 2048);
    shadowKey.shadow.camera.left = -7;
    shadowKey.shadow.camera.right = 7;
    shadowKey.shadow.camera.top = 7;
    shadowKey.shadow.camera.bottom = -7;
    shadowKey.shadow.bias = -0.00035;
    shadowKey.shadow.normalBias = 0.025;
    this.scene.add(shadowKey);

    this.platformMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        platformColor: { value: new THREE.Color(initialTheme.platformColor) },
        platformOpacity: { value: initialTheme.platformOpacity },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 platformColor;
        uniform float platformOpacity;
        varying vec2 vUv;
        void main() {
          float radius = length((vUv - 0.5) * 2.0);
          float alpha = smoothstep(1.0, 0.56, radius) * platformOpacity;
          gl_FragColor = vec4(platformColor, alpha);
        }
      `,
    });
    const platform = new THREE.Mesh(
      new THREE.CircleGeometry(7.2, 96),
      this.platformMaterial,
    );
    platform.name = 'showroom_platform';
    platform.rotation.x = -Math.PI / 2;
    platform.position.y = -0.025;
    this.scene.add(platform);

    this.contactShadowMaterial = new THREE.ShadowMaterial({
      color: initialTheme.shadowColor,
      opacity: initialTheme.shadowOpacity,
    });
    const contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(7.15, 96),
      this.contactShadowMaterial,
    );
    contactShadow.name = 'showroom_contact_shadow';
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -0.018;
    contactShadow.receiveShadow = true;
    this.scene.add(contactShadow);
    this.applySceneTheme();
  }

  private applySceneTheme(): void {
    const theme = SCENE_THEME_CONFIG[this.visualTheme];
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(theme.fogColor);
      this.scene.fog.density = theme.fogDensity;
    }
    this.platformMaterial?.uniforms.platformColor.value.setHex(theme.platformColor);
    if (this.platformMaterial) this.platformMaterial.uniforms.platformOpacity.value = theme.platformOpacity;
    this.contactShadowMaterial?.color.setHex(theme.shadowColor);
    if (this.contactShadowMaterial) this.contactShadowMaterial.opacity = theme.shadowOpacity;
  }

  private async loadModel(loader: GLTFLoader, url: string, runtimeName: string): Promise<THREE.Object3D> {
    const gltf = await loader.loadAsync(url, (event) => {
      const percent = event.total > 0 ? Math.round((event.loaded / event.total) * 100) : 0;
      this.callbacks.onLoadProgress(percent);
    });
    console.info('[NOVA][GLTFLoader] onLoad triggered', JSON.stringify({
      url,
      sceneName: gltf.scene.name,
      scenes: gltf.scenes.length,
      animations: gltf.animations.length,
    }));
    gltf.scene.name = runtimeName;
    return gltf.scene;
  }

  private prepareModel(vehicle: THREE.Object3D): void {
    this.refineDisplayMaterials(vehicle);
    vehicle.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    this.modelRoot.add(vehicle);
    this.normalizeAndFrameModel(vehicle);
    this.logModelDiagnostics(vehicle);
  }

  private refineDisplayMaterials(vehicle: THREE.Object3D): void {
    const materials = new Set<THREE.Material>();
    vehicle.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of objectMaterials) materials.add(material);
    });

    for (const material of materials) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue;

      if (material.name === 'Glass' && material instanceof THREE.MeshPhysicalMaterial) {
        material.envMapIntensity = 0.62;
      } else if (material.name.startsWith('Paint')) {
        material.roughness = Math.max(material.roughness, 0.28);
        material.envMapIntensity = 0.58;
        if (material instanceof THREE.MeshPhysicalMaterial) {
          material.clearcoatRoughness = Math.max(material.clearcoatRoughness, 0.1);
        }
      } else if (material.name.startsWith('Tire')) {
        material.envMapIntensity = 0.24;
      }

      material.needsUpdate = true;
    }
  }

  private normalizeAndFrameModel(vehicle: THREE.Object3D): void {
    vehicle.updateMatrixWorld(true);
    const initialBounds = new THREE.Box3().setFromObject(vehicle);
    if (initialBounds.isEmpty()) throw new Error('模型场景为空，无法计算包围盒。');

    const initialSize = initialBounds.getSize(new THREE.Vector3());
    const maxHorizontalSize = Math.max(initialSize.x, initialSize.z);
    if (!Number.isFinite(maxHorizontalSize) || maxHorizontalSize <= 0) {
      throw new Error('模型尺寸无效，无法自动取景。');
    }

    const targetVehicleLength = 5.6;
    vehicle.scale.multiplyScalar(targetVehicleLength / maxHorizontalSize);
    vehicle.updateMatrixWorld(true);

    const scaledBounds = new THREE.Box3().setFromObject(vehicle);
    const scaledCenter = scaledBounds.getCenter(new THREE.Vector3());
    vehicle.position.x -= scaledCenter.x;
    vehicle.position.y -= scaledBounds.min.y;
    vehicle.position.z -= scaledCenter.z;
    vehicle.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(vehicle);
    const center = bounds.getCenter(new THREE.Vector3());
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const verticalFov = THREE.MathUtils.degToRad(this.camera.fov);
    const fitDistance = (sphere.radius / Math.sin(verticalFov / 2)) * 0.94;
    const viewDirection = new THREE.Vector3(1, 0.32, 1).normalize();

    const target = center.clone();
    target.y *= 0.9;
    this.controls.target.copy(target);
    this.camera.position.copy(target).addScaledVector(viewDirection, fitDistance);
    this.camera.near = Math.max(0.05, fitDistance / 100);
    this.camera.far = fitDistance + sphere.radius * 12;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = sphere.radius * 1.35;
    this.controls.maxDistance = sphere.radius * 4.5;
    this.controls.update();
    this.controls.saveState();
  }

  private bindWindows(vehicle: THREE.Object3D): void {
    for (const id of WINDOW_IDS) {
      const glass = vehicle.getObjectByName(NODE_NAMES[id]);
      if (!glass) throw new Error(`模型缺少车窗节点 ${NODE_NAMES[id]}`);

      const config = HIT_ZONE_CONFIG[id];
      const hitGeometry = new THREE.BoxGeometry(config.width, 0.78, 0.12);
      const hitMaterial = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      });
      const hitZone = new THREE.Mesh(hitGeometry, hitMaterial);
      hitZone.name = `window_hit_${id}`;
      hitZone.userData.windowId = id;
      hitZone.position.set(config.x, config.y, config.z);
      this.modelRoot.add(hitZone);

      const hoverMaterial = new THREE.MeshBasicMaterial({
        color: 0x49e8ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const hoverSurface = new THREE.Mesh(new THREE.BoxGeometry(config.width * 1.03, 0.72, 0.03), hoverMaterial);
      hoverSurface.name = `window_hover_${id}`;
      hoverSurface.position.set(config.x, config.y, config.z + Math.sign(config.z) * 0.035);
      this.modelRoot.add(hoverSurface);

      this.hitZones.push(hitZone);
      this.bindings.set(id, {
        glass,
        closedPosition: glass.position.clone(),
        openOffset: new THREE.Vector3(0, Number(glass.userData.openOffsetY ?? -0.72), 0),
        hitZone,
        hoverSurface,
      });
    }
  }

  private bindDriverWindow(vehicle: THREE.Object3D): void {
    const glass = vehicle.getObjectByName(DRIVER_WINDOW_NODE);
    if (!glass) throw new Error(`主驾驶车窗节点缺失：${DRIVER_WINDOW_NODE}`);
    if (glass.parent?.name !== 'BodyDoorLColor1') {
      throw new Error(`主驾驶车窗父节点异常：${glass.parent?.name ?? '(none)'}`);
    }

    glass.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.userData.windowId = DRIVER_WINDOW_ID;
      const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
      const clonedMaterials = sourceMaterials.map((material) => material.clone());
      object.material = Array.isArray(object.material) ? clonedMaterials : clonedMaterials[0];
      this.directWindowMeshes.push(object);

      for (const material of clonedMaterials) {
        if (!(material instanceof THREE.MeshStandardMaterial)) continue;
        this.driverHighlightMaterials.push({
          material,
          emissive: material.emissive.clone(),
          emissiveIntensity: material.emissiveIntensity,
        });
      }
    });

    if (this.directWindowMeshes.length === 0) {
      throw new Error(`${DRIVER_WINDOW_NODE} 下没有可射线检测的 Mesh`);
    }

    // Spatial audit: the door hierarchy maps local +Z to world +Y, so local -Z is downward.
    // Keep a slim strip visible so the real glass mesh remains available for the second click.
    this.bindings.set(DRIVER_WINDOW_ID, {
      glass,
      closedPosition: glass.position.clone(),
      openOffset: new THREE.Vector3(0, 0, -0.18),
    });

    console.info('[NOVA][DRIVER_WINDOW_BINDING]', JSON.stringify({
      projectConvention: 'China LHD: vehicle X+ side is treated as driver side; source steering wheel is centered',
      id: DRIVER_WINDOW_ID,
      node: glass.name,
      parent: glass.parent.name,
      initialPosition: glass.position.toArray(),
      parentRotation: glass.parent.quaternion.toArray(),
      localPositiveZInWorld: new THREE.Vector3(0, 0, 1).transformDirection(glass.parent.matrixWorld).toArray(),
      openOffsetLocal: [0, 0, -0.18],
      raycastMeshes: this.directWindowMeshes.map((mesh) => mesh.name),
    }));
  }

  private bindFrontRightWindow(vehicle: THREE.Object3D): void {
    const glass = vehicle.getObjectByName(FRONT_RIGHT_WINDOW_NODE);
    if (!glass) throw new Error(`右前车窗节点缺失：${FRONT_RIGHT_WINDOW_NODE}`);
    if (glass.parent?.name !== 'BodyDoorRColor1') {
      throw new Error(`右前车窗父节点异常：${glass.parent?.name ?? '(none)'}`);
    }

    const raycastMeshes: THREE.Mesh[] = [];
    glass.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.userData.windowId = FRONT_RIGHT_WINDOW_ID;
      raycastMeshes.push(object);
      this.directWindowMeshes.push(object);
    });

    if (raycastMeshes.length === 0) {
      throw new Error(`${FRONT_RIGHT_WINDOW_NODE} 下没有可射线检测的 Mesh`);
    }

    // Coordinate audit confirms the right door uses the same local axes as the left:
    // local +Z maps to world +Y, so local -Z lowers the glass into the door.
    this.bindings.set(FRONT_RIGHT_WINDOW_ID, {
      glass,
      closedPosition: glass.position.clone(),
      openOffset: new THREE.Vector3(0, 0, -0.18),
    });
  }

  private logModelDiagnostics(vehicle: THREE.Object3D): void {
    vehicle.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(vehicle);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const projectionView = new THREE.Matrix4().multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse,
    );
    const frustum = new THREE.Frustum().setFromProjectionMatrix(projectionView);
    let objectCount = 0;
    let meshCount = 0;
    vehicle.traverse((object) => {
      objectCount += 1;
      if (object instanceof THREE.Mesh) meshCount += 1;
    });

    const diagnostics = {
      scene: {
        name: vehicle.name,
        directChildren: vehicle.children.map((child) => child.name),
        objectCount,
        meshCount,
      },
      boundingBox: {
        min: bounds.min.toArray(),
        max: bounds.max.toArray(),
        size: size.toArray(),
        center: center.toArray(),
        empty: bounds.isEmpty(),
      },
      modelTransform: {
        position: vehicle.position.toArray(),
        scale: vehicle.scale.toArray(),
      },
      camera: {
        position: this.camera.position.toArray(),
        target: this.controls.target.toArray(),
        near: this.camera.near,
        far: this.camera.far,
        aspect: this.camera.aspect,
        intersectsBoundingBox: frustum.intersectsBox(bounds),
      },
    };
    console.info('[NOVA][MODEL_DIAGNOSTICS]', JSON.stringify(diagnostics));
  }

  private bindPointerEvents(): void {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', (event) => {
      this.pointerStart = {
        x: event.clientX,
        y: event.clientY,
        windowId: this.pickWindow(event.clientX, event.clientY),
      };
    });
    canvas.addEventListener('pointerup', (event) => {
      if (!this.pointerStart) return;
      const { x, y, windowId } = this.pointerStart;
      const distance = Math.hypot(event.clientX - x, event.clientY - y);
      this.pointerStart = null;
      if (distance <= 6 && windowId) this.callbacks.onWindowClick(windowId);
    });
    canvas.addEventListener('pointerleave', () => {
      this.pointerStart = null;
      this.setHoveredWindow(null);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (this.pointerStart) return;
      this.setHoveredWindow(this.pickWindow(event.clientX, event.clientY));
    });
  }

  private pickWindow(clientX: number, clientY: number): WindowId | null {
    const raycastTargets: THREE.Object3D[] = [...this.directWindowMeshes, ...this.hitZones];
    if (raycastTargets.length === 0) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(raycastTargets, false)[0];
    return (hit?.object.userData.windowId as WindowId | undefined) ?? null;
  }

  private setHoveredWindow(id: WindowId | null): void {
    if (id === this.hoveredWindow) return;
    this.hoveredWindow = id;
    this.renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
    for (const windowId of WINDOW_IDS) {
      const material = this.bindings.get(windowId)?.hoverSurface?.material;
      if (material instanceof THREE.MeshBasicMaterial) material.opacity = id === windowId ? 0.19 : 0;
    }
    for (const state of this.driverHighlightMaterials) {
      if (id === DRIVER_WINDOW_ID) {
        state.material.emissive.set(0x24bedd);
        state.material.emissiveIntensity = Math.max(state.emissiveIntensity, 0.42);
      } else {
        state.material.emissive.copy(state.emissive);
        state.material.emissiveIntensity = state.emissiveIntensity;
      }
      state.material.needsUpdate = true;
    }
    this.callbacks.onWindowHover(id);
  }

  private render(): void {
    const deltaMs = Math.min(this.clock.getDelta() * 1000, 50);
    this.store.update(deltaMs);
    if (this.latestState) {
      for (const id of WINDOW_IDS) {
        const binding = this.bindings.get(id);
        if (!binding) continue;
        const progress = this.latestState[id].progress;
        binding.glass.position.copy(binding.closedPosition).addScaledVector(binding.openOffset, progress);
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.frameCount += 1;
    this.fpsElapsed += deltaMs;
    if (this.fpsElapsed >= 1000) {
      const fps = Math.round((this.frameCount * 1000) / this.fpsElapsed);
      this.callbacks.onFps(fps);
      this.frameCount = 0;
      this.fpsElapsed = 0;
    }
  }

  private resize(): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }
}

export function describeWindow(id: WindowId): string {
  return WINDOW_LABELS[id];
}
