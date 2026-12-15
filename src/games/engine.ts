import * as THREE from 'three';
import { GameSound, type EngineVoice } from '@/games/sound';
import type { GameId } from '@/games/scores';

/**
 * One small Three.js game engine that powers all four Game Zone games.
 *
 * - "road" mode (Car Racing, Bike Racing): an endless highway. The vehicle speeds up on its own;
 *   steer between lanes, dodge traffic, grab coins, use nitro. Three crashes end the run.
 * - "field" mode (Tractor, JCB): drive freely around a farm or a construction site against the
 *   clock. The tractor ploughs the field and collects hay bales; the JCB digs soil piles and
 *   dumps them into the truck.
 *
 * Input comes from the keyboard and from the on-screen mobile buttons through `setInput`; the
 * React page draws the HUD from `onHud` and the result screen from `onOver`.
 */

export type GameInput = { left: boolean; right: boolean; gas: boolean; brake: boolean; action: boolean };
export type Hud = { score: number; speed: number; lives: number; time: number; coins: number; load: number; loadMax: number; nitro: number; message: string; progress: number };
export type RunResult = { score: number; coins: number; distance: number; reason: string };

type Callbacks = { onHud: (hud: Hud) => void; onOver: (result: RunResult) => void; onCountdown: (n: number) => void };

type Config = {
  mode: 'road' | 'field';
  voice: EngineVoice;
  topSpeed: number; // world units per second (1 unit ≈ 1 metre)
  accel: number;
  turnRate: number;
  lives: number;
  timeLimit: number; // seconds, field mode
  sky: number;
  ground: number;
};

export const GAME_CONFIG: Record<GameId, Config> = {
  'car-racing': { mode: 'road', voice: 'car', topSpeed: 48, accel: 9, turnRate: 13, lives: 3, timeLimit: 0, sky: 0x8fd3ff, ground: 0x5aa846 },
  'bike-racing': { mode: 'road', voice: 'bike', topSpeed: 56, accel: 11, turnRate: 16, lives: 3, timeLimit: 0, sky: 0xffc48a, ground: 0xc9a35f },
  tractor: { mode: 'field', voice: 'tractor', topSpeed: 11, accel: 6, turnRate: 1.6, lives: 0, timeLimit: 90, sky: 0xa8dcff, ground: 0x6fae4a },
  jcb: { mode: 'field', voice: 'jcb', topSpeed: 10, accel: 6, turnRate: 1.5, lives: 0, timeLimit: 90, sky: 0xbfd8ea, ground: 0xb08a5a },
};

/* ------------------------------------------------------------------ models */

const mat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...extra });
const box = (w: number, h: number, d: number, m: THREE.Material) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.castShadow = true; mesh.receiveShadow = true; return mesh; };
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };

const TYRE = mat(0x1d1d1f, { roughness: 0.9 });
const RIM = mat(0xcfd3d8, { metalness: 0.6, roughness: 0.3 });
const GLASS = mat(0x22313f, { metalness: 0.3, roughness: 0.1 });

function wheel(radius: number, width: number, rimColor?: number) {
  const g = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), TYRE);
  tyre.rotation.z = Math.PI / 2;
  tyre.castShadow = true;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, width + 0.02, 10), rimColor ? mat(rimColor) : RIM);
  rim.rotation.z = Math.PI / 2;
  g.add(tyre, rim);
  return g;
}

type Vehicle = { root: THREE.Group; wheels: THREE.Group[]; size: { w: number; l: number }; arm?: THREE.Group; bucketLoad?: THREE.Mesh; body?: THREE.Object3D };

function buildCar(color = 0xe42b52): Vehicle {
  const root = new THREE.Group();
  const paint = mat(color, { metalness: 0.4, roughness: 0.35 });
  root.add(at(box(1.8, 0.55, 4, paint), 0, 0.6, 0));
  root.add(at(box(1.5, 0.5, 2, GLASS), 0, 1.1, 0.25));
  root.add(at(box(1.52, 0.08, 1.9, paint), 0, 1.38, 0.25));
  root.add(at(box(1.7, 0.12, 0.3, mat(0x111111)), 0, 1.05, 1.95)); // spoiler
  const lights = mat(0xfff4c2, { emissive: 0xfff4c2, emissiveIntensity: 1 });
  root.add(at(box(0.4, 0.15, 0.05, lights), -0.6, 0.7, -2.01), at(box(0.4, 0.15, 0.05, lights), 0.6, 0.7, -2.01));
  const tail = mat(0xff2020, { emissive: 0xff2020, emissiveIntensity: 0.8 });
  root.add(at(box(0.4, 0.15, 0.05, tail), -0.6, 0.7, 2.01), at(box(0.4, 0.15, 0.05, tail), 0.6, 0.7, 2.01));
  const wheels = [[-0.95, -1.3], [0.95, -1.3], [-0.95, 1.3], [0.95, 1.3]].map(([x, z]) => at(wheel(0.4, 0.3), x, 0.4, z));
  root.add(...wheels);
  return { root, wheels, size: { w: 1.8, l: 4 } };
}

function buildBike(): Vehicle {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const paint = mat(0x1e6bff, { metalness: 0.5, roughness: 0.3 });
  body.add(at(box(0.35, 0.4, 1.4, paint), 0, 0.75, 0));
  body.add(at(box(0.3, 0.25, 0.6, mat(0x222222)), 0, 1.0, 0.25)); // seat
  body.add(at(box(0.7, 0.06, 0.06, RIM), 0, 1.15, -0.6)); // handlebar
  body.add(at(box(0.2, 0.2, 0.05, mat(0xfff4c2, { emissive: 0xfff4c2 })), 0, 0.95, -0.8));
  // rider
  const suit = mat(0xffaf70);
  body.add(at(box(0.45, 0.6, 0.35, suit), 0, 1.45, 0.15));
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), mat(0xe42b52, { metalness: 0.3, roughness: 0.25 }));
  helmet.castShadow = true;
  body.add(at(helmet, 0, 1.92, 0.05));
  body.add(at(box(0.12, 0.45, 0.12, suit), -0.28, 1.35, -0.25), at(box(0.12, 0.45, 0.12, suit), 0.28, 1.35, -0.25));
  const wheels = [at(wheel(0.38, 0.16), 0, 0.38, -0.75), at(wheel(0.38, 0.2), 0, 0.38, 0.75)];
  body.add(...wheels);
  root.add(body);
  return { root, wheels, size: { w: 0.7, l: 2 }, body };
}

function buildTractor(): Vehicle {
  const root = new THREE.Group();
  const green = mat(0x2f8f3a, { roughness: 0.45 });
  root.add(at(box(1.3, 0.8, 2.6, green), 0, 1.0, -0.4)); // hood
  root.add(at(box(1.8, 0.2, 1.4, green), 0, 1.25, 1.0)); // fenders
  root.add(at(box(0.7, 0.5, 0.6, mat(0x333333)), 0, 1.6, 1.0)); // seat block
  const frame = mat(0x222222);
  [[-0.75, 0.4], [0.75, 0.4], [-0.75, 1.6], [0.75, 1.6]].forEach(([x, z]) => root.add(at(box(0.08, 1.4, 0.08, frame), x, 2.0, z)));
  root.add(at(box(1.7, 0.08, 1.4, mat(0xffd23f)), 0, 2.72, 1.0)); // roof
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8), frame);
  root.add(at(pipe, 0.45, 1.9, -1.2));
  root.add(at(box(1.0, 0.3, 0.1, mat(0xfff4c2, { emissive: 0xfff4c2, emissiveIntensity: 0.6 })), 0, 1.1, -1.72));
  const wheels = [at(wheel(0.45, 0.35, 0xffd23f), -0.75, 0.45, -1.3), at(wheel(0.45, 0.35, 0xffd23f), 0.75, 0.45, -1.3), at(wheel(0.85, 0.55, 0xffd23f), -1.05, 0.85, 1.0), at(wheel(0.85, 0.55, 0xffd23f), 1.05, 0.85, 1.0)];
  root.add(...wheels);
  // plough behind
  root.add(at(box(2.2, 0.25, 0.4, mat(0x7a5a3a)), 0, 0.3, 2.3));
  return { root, wheels, size: { w: 2.4, l: 4.2 } };
}

function buildJcb(): Vehicle {
  const root = new THREE.Group();
  const yellow = mat(0xf5b301, { roughness: 0.45 });
  const dark = mat(0x2b2b2b);
  root.add(at(box(1.9, 0.8, 3.6, yellow), 0, 1.15, 0));
  root.add(at(box(1.5, 1.3, 1.4, GLASS), 0, 2.2, 0.3));
  root.add(at(box(1.6, 0.1, 1.5, yellow), 0, 2.9, 0.3));
  root.add(at(box(1.0, 0.5, 1.0, yellow), 0, 1.8, 1.3));
  // backhoe (decorative)
  const hoe = at(box(0.25, 0.25, 1.8, yellow), 0, 2.1, 2.6);
  hoe.rotation.x = -0.6;
  root.add(hoe, at(box(0.5, 0.4, 0.4, dark), 0, 1.4, 3.3));
  // front loader arm on a pivot so it can dig
  const arm = new THREE.Group();
  arm.position.set(0, 1.6, -1.2);
  arm.add(at(box(0.18, 0.18, 1.9, yellow), -0.85, 0, -0.9), at(box(0.18, 0.18, 1.9, yellow), 0.85, 0, -0.9));
  const bucket = new THREE.Group();
  bucket.position.set(0, 0, -1.9);
  bucket.add(at(box(2.2, 0.08, 0.8, dark), 0, -0.5, -0.2), at(box(2.2, 0.7, 0.08, dark), 0, -0.2, 0.2), at(box(0.08, 0.7, 0.8, dark), -1.1, -0.2, -0.2), at(box(0.08, 0.7, 0.8, dark), 1.1, -0.2, -0.2));
  const load = at(new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), mat(0x6b4a2b, { roughness: 1 })), 0, -0.35, -0.15);
  load.scale.set(1.4, 0.4, 0.6);
  load.visible = false;
  bucket.add(load);
  arm.add(bucket);
  root.add(arm);
  const wheels = [[-1.05, -1.1], [1.05, -1.1], [-1.05, 1.2], [1.05, 1.2]].map(([x, z]) => at(wheel(0.65, 0.5), x, 0.65, z));
  root.add(...wheels);
  return { root, wheels, size: { w: 2.3, l: 4.4 }, arm, bucketLoad: load };
}

function tree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * scale, 0.22 * scale, 1.4 * scale, 6), mat(0x6b4a2b));
  trunk.position.y = 0.7 * scale;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(1.1 * scale, 2.6 * scale, 7), mat(0x2f7a35, { roughness: 0.8 }));
  crown.position.y = 2.6 * scale;
  trunk.castShadow = crown.castShadow = true;
  g.add(trunk, crown);
  return g;
}

function coinMesh() {
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 20), mat(0xffc531, { metalness: 0.8, roughness: 0.25, emissive: 0x6b4a00, emissiveIntensity: 0.6 }));
  coin.rotation.x = Math.PI / 2;
  const g = new THREE.Group();
  g.add(coin);
  return g;
}

const SHARED = new Set<THREE.Material>([TYRE, RIM, GLASS]);
/** Frees the GPU memory of a spawned object (coins, traffic) once it leaves the game. */
function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
    (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { if (!SHARED.has(x)) x.dispose(); });
  });
}

const TRAFFIC_COLORS = [0x3d7bff, 0xffffff, 0x2bb673, 0xffaf70, 0x8d5cf6, 0x30343b, 0xffd23f];

/* ------------------------------------------------------------------ engine */

type Thing = { obj: THREE.Object3D; x: number; z: number; r: number; kind: 'traffic' | 'coin' | 'nitro' | 'bale' | 'fuel' | 'rock' | 'pile' | 'tree'; speed?: number; alive: boolean; amount?: number };

export class DrivingGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  private clock = new THREE.Clock(false);
  private raf = 0;
  private cfg: Config;
  private vehicle: Vehicle;
  private things: Thing[] = [];
  private scenery: THREE.Object3D[] = [];
  private stripes: THREE.Mesh[] = [];
  private input: GameInput = { left: false, right: false, gas: false, brake: false, action: false };
  private keyInput: GameInput = { left: false, right: false, gas: false, brake: false, action: false };
  private touchInput: GameInput = { left: false, right: false, gas: false, brake: false, action: false };
  private hudTimer = 0;
  private resizeObs: ResizeObserver;
  sound: GameSound;

  // state
  private state: 'idle' | 'countdown' | 'running' | 'paused' | 'over' = 'idle';
  private countdown = 0;
  private x = 0; private z = 0; private heading = 0; private speed = 0;
  private distance = 0; private coins = 0; private bonus = 0; private lives = 0;
  private invuln = 0; private nitro = 0; private nitroActive = 0;
  private time = 0; private message = ''; private messageTimer = 0;
  private spawnZ = 0;
  private load = 0; private readonly loadMax = 3; private armAngle = 0; private digTimer = 0; private actionHeld = false;
  private plough: THREE.InstancedMesh | null = null; private ploughed: boolean[] = []; private ploughCount = 0;
  private truck: THREE.Group | null = null;
  private guide: THREE.Group | null = null;

  constructor(private host: HTMLElement, private game: GameId, private cb: Callbacks) {
    this.cfg = GAME_CONFIG[game];
    this.sound = new GameSound(this.cfg.voice);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const mobile = window.matchMedia('(pointer: coarse)').matches;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = !mobile;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);
    Object.assign(this.renderer.domElement.style, { display: 'block', width: '100%', height: '100%', touchAction: 'none' });
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');

    this.vehicle = game === 'bike-racing' ? buildBike() : game === 'tractor' ? buildTractor() : game === 'jcb' ? buildJcb() : buildCar();
    this.buildWorld();
    this.scene.add(this.vehicle.root);

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(host);
    this.resize();
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.reset();
    this.renderFrame();
  }

  /* ----------------------------------------------------------- world setup */

  private buildWorld() {
    const { scene, cfg } = this;
    scene.background = new THREE.Color(cfg.sky);
    scene.fog = new THREE.Fog(cfg.sky, cfg.mode === 'road' ? 60 : 70, cfg.mode === 'road' ? 180 : 160);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x445533, 1.4));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(20, 40, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const s = sun.shadow.camera as THREE.OrthographicCamera;
    s.left = -40; s.right = 40; s.top = 40; s.bottom = -40; s.far = 120;
    scene.add(sun, sun.target);
    this.sunLight = sun;

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat(cfg.ground, { roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    this.groundMesh = ground;

    if (cfg.mode === 'road') this.buildRoad();
    else if (this.game === 'tractor') this.buildFarm();
    else this.buildSite();
  }
  private sunLight!: THREE.DirectionalLight;
  private groundMesh!: THREE.Mesh;

  private readonly roadHalf = 7.5;

  private buildRoad() {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(this.roadHalf * 2 + 1, 600), mat(0x3a3d42, { roughness: 0.95 }));
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.01;
    road.receiveShadow = true;
    this.scene.add(road);
    this.roadMesh = road;
    const white = mat(0xffffff, { roughness: 0.5 });
    for (const side of [-1, 1]) {
      // child of the (rotated) road plane, so it lies in the road's own x/y plane
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 600), white);
      edge.position.set(side * this.roadHalf, 0, 0.01);
      road.add(edge);
    }
    for (let i = 0; i < 40; i++) {
      for (const lx of [-2.5, 2.5]) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 3), white);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(lx, 0.03, -i * 8);
        this.scene.add(stripe);
        this.stripes.push(stripe);
      }
    }
    for (let i = 0; i < 36; i++) {
      const t = tree(0.8 + Math.random() * 0.6);
      t.position.set((Math.random() < 0.5 ? -1 : 1) * (this.roadHalf + 4 + Math.random() * 18), 0, -i * 9);
      this.scene.add(t);
      this.scenery.push(t);
    }
  }
  private roadMesh: THREE.Mesh | null = null;

  private readonly fieldHalf = 45;
  private readonly tile = 3;
  private readonly tiles = 12;

  private buildFence() {
    const wood = mat(0x8a6238);
    const n = 24;
    for (let i = 0; i <= n; i++) {
      const p = -this.fieldHalf + (i / n) * this.fieldHalf * 2;
      for (const [x, z] of [[p, -this.fieldHalf], [p, this.fieldHalf], [-this.fieldHalf, p], [this.fieldHalf, p]]) this.scene.add(at(box(0.3, 1.4, 0.3, wood), x, 0.7, z));
    }
    for (const [x, z, w, d] of [[0, -this.fieldHalf, this.fieldHalf * 2, 0.15], [0, this.fieldHalf, this.fieldHalf * 2, 0.15], [-this.fieldHalf, 0, 0.15, this.fieldHalf * 2], [this.fieldHalf, 0, 0.15, this.fieldHalf * 2]]) {
      this.scene.add(at(box(w, 0.15, d, wood), x, 1.0, z), at(box(w, 0.15, d, wood), x, 0.5, z));
    }
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      const r = this.fieldHalf + 8 + Math.random() * 20;
      this.scene.add(at(tree(1 + Math.random() * 0.8), Math.cos(a) * r, 0, Math.sin(a) * r));
    }
  }

  private buildFarm() {
    this.buildFence();
    const count = this.tiles * this.tiles;
    const geo = new THREE.BoxGeometry(this.tile * 0.96, 0.25, this.tile * 0.96);
    this.plough = new THREE.InstancedMesh(geo, mat(0xffffff, { roughness: 1 }), count);
    this.plough.receiveShadow = true;
    const m = new THREE.Matrix4();
    const off = (this.tiles * this.tile) / 2 - this.tile / 2;
    for (let i = 0; i < count; i++) {
      const tx = i % this.tiles, tz = Math.floor(i / this.tiles);
      m.makeTranslation(tx * this.tile - off, 0.12, tz * this.tile - off - 8);
      this.plough.setMatrixAt(i, m);
    }
    this.scene.add(this.plough);
    // barn
    const barn = new THREE.Group();
    barn.add(at(box(8, 5, 6, mat(0xb8322f)), 0, 2.5, 0));
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, 6.2, 3, 1), mat(0x5b2a1c));
    roof.rotation.z = Math.PI / 2; roof.rotation.x = Math.PI / 2; roof.rotation.y = Math.PI / 2;
    barn.add(at(roof, 0, 6, 0));
    barn.add(at(box(3, 3.5, 0.1, mat(0xffffff)), 0, 1.75, -3.05));
    barn.position.set(-32, 0, 30);
    this.scene.add(barn);
    this.things.push({ obj: barn, x: -32, z: 30, r: 5.5, kind: 'rock', alive: true });
  }

  private buildSite() {
    this.buildFence();
    // dump truck delivery zone
    const truck = new THREE.Group();
    const red = mat(0xd9412f, { roughness: 0.4 });
    truck.add(at(box(2.6, 2.2, 2.2, red), 0, 1.9, -3.6));
    truck.add(at(box(2.2, 0.9, 1, GLASS), 0, 2.4, -4.6));
    truck.add(at(box(2.8, 0.3, 5.4, mat(0x333333)), 0, 0.9, 0.8));
    truck.add(at(box(2.8, 1.6, 0.2, red), 0, 1.9, -1.8), at(box(2.8, 1.6, 0.2, red), 0, 1.9, 3.4), at(box(0.2, 1.6, 5.4, red), -1.3, 1.9, 0.8), at(box(0.2, 1.6, 5.4, red), 1.3, 1.9, 0.8));
    const fill = at(box(2.4, 0.1, 5, mat(0x6b4a2b, { roughness: 1 })), 0, 1.15, 0.8);
    fill.name = 'fill';
    truck.add(fill);
    [[-1.3, -3.6], [1.3, -3.6], [-1.3, 0], [1.3, 0], [-1.3, 2.4], [1.3, 2.4]].forEach(([x, z]) => truck.add(at(wheel(0.6, 0.4), x, 0.6, z)));
    const ring = new THREE.Mesh(new THREE.RingGeometry(6.5, 7.2, 40), mat(0xffd23f, { emissive: 0xffd23f, emissiveIntensity: 0.5 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    truck.add(ring);
    truck.position.set(0, 0, 32);
    this.scene.add(truck);
    this.truck = truck;
    // guide arrow floating over the JCB: points at the nearest pile, or at the truck once loaded
    const arrow = new THREE.Group();
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.2, 4), mat(0xffd23f, { emissive: 0xffa000, emissiveIntensity: 0.7 }));
    head.rotation.x = -Math.PI / 2;
    head.position.z = -0.9;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 1), head.material);
    arrow.add(head, tail);
    this.scene.add(arrow);
    this.guide = arrow;
    this.things.push({ obj: truck, x: 0, z: 32, r: 3.2, kind: 'rock', alive: true });
    // cones and site clutter
    const cone = mat(0xff6a00);
    for (let i = 0; i < 14; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 10), cone);
      c.castShadow = true;
      const a = (i / 14) * Math.PI * 2;
      c.position.set(Math.cos(a) * 9, 0.45, 32 + Math.sin(a) * 9);
      this.scene.add(c);
    }
  }

  /* ------------------------------------------------------------ lifecycle */

  private clearThings() {
    this.things = this.things.filter((t) => {
      if (t.kind === 'rock' && (t.obj === this.truck || t.r > 5)) return true; // keep fixed scenery
      this.drop(t);
      return false;
    });
  }

  reset() {
    this.clearThings();
    const c = this.cfg;
    this.x = 0; this.z = 0; this.heading = 0; this.speed = 0;
    this.distance = 0; this.coins = 0; this.bonus = 0; this.lives = c.lives; this.invuln = 0;
    this.nitro = 0.5; this.nitroActive = 0; this.time = c.timeLimit; this.message = ''; this.messageTimer = 0;
    this.load = 0; this.armAngle = 0; this.digTimer = 0; this.actionHeld = false;
    this.spawnZ = -30;
    if (c.mode === 'field') {
      this.z = this.game === 'jcb' ? 18 : 30;
      this.heading = 0;
      if (this.plough) {
        this.ploughed = new Array(this.tiles * this.tiles).fill(false);
        this.ploughCount = 0;
        const crop = new THREE.Color(0x9bd35a);
        for (let i = 0; i < this.ploughed.length; i++) this.plough.setColorAt(i, crop);
        if (this.plough.instanceColor) this.plough.instanceColor.needsUpdate = true;
      }
      this.spawnFieldItems();
      this.updateTruckFill(0);
    }
    if (this.vehicle.bucketLoad) this.vehicle.bucketLoad.visible = false;
    this.placeVehicle(0);
    this.snapCamera();
    this.emitHud(true);
  }

  start() {
    this.sound.unlock();
    if (this.state === 'over' || this.state === 'idle') this.reset();
    this.state = 'countdown';
    this.countdown = 3;
    this.cb.onCountdown(3);
    this.sound.beep();
    this.clock.start();
    cancelAnimationFrame(this.raf);
    this.loop();
  }

  pause() {
    if (this.state !== 'running' && this.state !== 'countdown') return;
    this.state = 'paused';
    this.sound.stopEngine();
    this.emitHud(true);
  }

  resume() {
    if (this.state !== 'paused') return;
    this.sound.unlock();
    this.state = 'running';
    this.sound.startEngine();
    this.clock.getDelta();
  }

  get status() { return this.state; }

  setTouchInput(next: Partial<GameInput>) { this.touchInput = { ...this.touchInput, ...next }; this.sound.unlock(); }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.resizeObs.disconnect();
    this.sound.dispose();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(m)) m.forEach((x) => x.dispose()); else m?.dispose();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private onVisibility = () => { if (document.hidden) this.pause(); };

  private onKey = (e: KeyboardEvent) => {
    const down = e.type === 'keydown';
    const map: Record<string, keyof GameInput> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'action', ShiftLeft: 'action', ShiftRight: 'action' };
    const key = map[e.code];
    if (key) {
      if (this.state === 'running' || this.state === 'countdown') e.preventDefault();
      this.keyInput[key] = down;
      if (down) this.sound.unlock();
    }
    if (down && e.code === 'KeyH') this.sound.horn();
  };

  private resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 72 : 60;
    this.camera.updateProjectionMatrix();
    if (this.state !== 'running') this.renderFrame();
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.input = {
      left: this.keyInput.left || this.touchInput.left,
      right: this.keyInput.right || this.touchInput.right,
      gas: this.keyInput.gas || this.touchInput.gas,
      brake: this.keyInput.brake || this.touchInput.brake,
      action: this.keyInput.action || this.touchInput.action,
    };
    if (this.state === 'countdown') {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      const after = Math.ceil(this.countdown);
      if (after !== before) {
        this.cb.onCountdown(Math.max(0, after));
        this.sound.beep(after === 0);
      }
      if (this.countdown <= 0) {
        this.state = 'running';
        this.sound.startEngine();
      }
    } else if (this.state === 'running') {
      if (this.cfg.mode === 'road') this.stepRoad(dt); else this.stepField(dt);
      if (this.messageTimer > 0) { this.messageTimer -= dt; if (this.messageTimer <= 0) this.message = ''; }
      this.hudTimer -= dt;
      if (this.hudTimer <= 0) { this.emitHud(); this.hudTimer = 0.1; }
    }
    this.animateThings(dt);
    this.updateCamera(dt);
    this.renderFrame();
  };

  private renderFrame() { this.renderer.render(this.scene, this.camera); }

  private drop(t: Thing) { t.alive = false; this.scene.remove(t.obj); disposeObject(t.obj); }

  private flash(message: string, seconds = 1.4) { this.message = message; this.messageTimer = seconds; }

  private score() {
    if (this.cfg.mode === 'road') return Math.floor(this.distance) + this.coins * 50 + this.bonus;
    return this.coins * 100 + this.bonus;
  }

  private emitHud(force = false) {
    if (!force && this.state !== 'running') return;
    const progress = this.plough ? this.ploughCount / (this.tiles * this.tiles) : 0;
    this.cb.onHud({ score: this.score(), speed: Math.round(Math.abs(this.speed) * 3.6), lives: this.lives, time: Math.max(0, Math.ceil(this.time)), coins: this.coins, load: this.load, loadMax: this.loadMax, nitro: this.nitro, message: this.message, progress });
  }

  private end(reason: string) {
    if (this.state === 'over') return;
    this.state = 'over';
    this.sound.stopEngine();
    this.sound.gameOver();
    this.emitHud(true);
    this.cb.onOver({ score: this.score(), coins: this.coins, distance: Math.floor(this.distance), reason });
  }

  /* ------------------------------------------------------------ road mode */

  private stepRoad(dt: number) {
    const c = this.cfg;
    const i = this.input;
    const difficulty = Math.min(1, this.distance / 4000);
    let top = c.topSpeed * (0.8 + difficulty * 0.35);
    if (i.action && this.nitro > 0.02) { this.nitroActive = 0.15; }
    if (this.nitroActive > 0) { this.nitroActive -= dt; this.nitro = Math.max(0, this.nitro - dt * 0.35); top *= 1.45; }
    const target = i.brake ? top * 0.35 : i.gas ? top * 1.08 : top;
    this.speed += Math.sign(target - this.speed) * Math.min(Math.abs(target - this.speed), (i.brake ? c.accel * 2.5 : this.nitroActive > 0 ? c.accel * 2.2 : c.accel) * dt);
    const steer = (i.right ? 1 : 0) - (i.left ? 1 : 0);
    const limit = this.roadHalf - this.vehicle.size.w / 2 - 0.2;
    this.x = THREE.MathUtils.clamp(this.x + steer * c.turnRate * dt * (0.6 + 0.4 * Math.min(1, this.speed / c.topSpeed)), -limit, limit);
    this.heading = THREE.MathUtils.lerp(this.heading, -steer * 0.12, 1 - Math.exp(-dt * 10));
    const dz = this.speed * dt;
    this.z -= dz;
    this.distance += dz;
    this.invuln = Math.max(0, this.invuln - dt);

    // spawn ahead
    while (this.spawnZ > this.z - 170) {
      this.spawnRoadRow(this.spawnZ, difficulty);
      this.spawnZ -= THREE.MathUtils.lerp(26, 15, difficulty) + Math.random() * 8;
    }

    // move traffic, collide
    for (const t of this.things) {
      if (!t.alive) continue;
      if (t.kind === 'traffic') { t.z -= (t.speed ?? 0) * dt; t.obj.position.z = t.z; }
      if (t.z > this.z + 20) { this.drop(t); continue; }
      const dx = Math.abs(t.x - this.x), dzz = Math.abs(t.z - this.z);
      if (t.kind === 'traffic') {
        if (this.invuln <= 0 && dx < (this.vehicle.size.w + 1.8) / 2 - 0.1 && dzz < (this.vehicle.size.l + 4) / 2 - 0.2) this.crash();
      } else if (dx < 1.3 && dzz < 1.6) {
        this.drop(t);
        if (t.kind === 'coin') { this.coins++; this.sound.coin(); }
        else { this.nitro = Math.min(1, this.nitro + 0.4); this.bonus += 100; this.sound.bonus(); this.flash('NITRO +'); }
      }
    }
    this.things = this.things.filter((t) => t.alive);

    // recycle stripes and trees, slide road + ground with the player
    for (const s of this.stripes) if (s.position.z > this.z + 12) s.position.z -= 320;
    for (const t of this.scenery) if (t.position.z > this.z + 15) { t.position.z -= 324; t.position.x = (Math.random() < 0.5 ? -1 : 1) * (this.roadHalf + 4 + Math.random() * 18); }
    if (this.roadMesh) this.roadMesh.position.z = this.z - 100;
    this.groundMesh.position.z = this.z - 100;
    this.sunLight.position.set(this.x + 20, 40, this.z + 10);
    this.sunLight.target.position.set(this.x, 0, this.z - 10);

    this.placeVehicle(dt);
    this.sound.updateEngine(this.speed / (c.topSpeed * 1.4));
    if (this.distance > 0 && Math.floor(this.distance / 1000) !== Math.floor((this.distance - dz) / 1000)) { this.flash(`${Math.floor(this.distance / 1000)} KM!`); this.sound.bonus(); this.bonus += 250; }
  }

  private spawnRoadRow(z: number, difficulty: number) {
    const lanes = [-5, 0, 5];
    const blocked = new Set<number>();
    const cars = Math.random() < 0.25 + difficulty * 0.35 ? 2 : 1;
    for (let k = 0; k < cars; k++) {
      const lane = lanes[Math.floor(Math.random() * 3)];
      if (blocked.has(lane)) continue;
      blocked.add(lane);
      const v = buildCar(TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)]);
      v.root.rotation.y = 0;
      const x = lane + (Math.random() - 0.5) * 1.2;
      at(v.root, x, 0, z);
      this.scene.add(v.root);
      this.things.push({ obj: v.root, x, z, r: 1, kind: 'traffic', speed: 12 + Math.random() * 10 + difficulty * 6, alive: true });
    }
    const free = lanes.filter((l) => !blocked.has(l));
    if (free.length && Math.random() < 0.75) {
      const lane = free[Math.floor(Math.random() * free.length)];
      const special = Math.random() < 0.08;
      for (let k = 0; k < (special ? 1 : 4); k++) {
        const obj = special ? this.nitroMesh() : coinMesh();
        const cz = z - k * 3;
        at(obj, lane, 1, cz);
        this.scene.add(obj);
        this.things.push({ obj, x: lane, z: cz, r: 0.6, kind: special ? 'nitro' : 'coin', alive: true });
      }
    }
  }

  private nitroMesh() {
    const g = new THREE.Group();
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 14), mat(0x2b8cff, { emissive: 0x0b3d99, emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.3 }));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.25, 10), RIM);
    cap.position.y = 0.65;
    g.add(can, cap);
    return g;
  }

  private crash() {
    this.lives--;
    this.invuln = 2;
    this.speed *= 0.3;
    this.sound.crash();
    if (navigator.vibrate) navigator.vibrate(160);
    if (this.lives <= 0) this.end('crash');
    else this.flash(this.lives === 1 ? 'LAST LIFE!' : 'CRASH!');
  }

  /* ----------------------------------------------------------- field mode */

  private randomFieldSpot(avoid: { x: number; z: number; r: number }[] = []) {
    for (let tries = 0; tries < 40; tries++) {
      const x = (Math.random() * 2 - 1) * (this.fieldHalf - 5), z = (Math.random() * 2 - 1) * (this.fieldHalf - 5);
      if (Math.hypot(x - this.x, z - this.z) < 8) continue;
      if (this.things.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 4) || avoid.some((a) => Math.hypot(a.x - x, a.z - z) < a.r)) continue;
      return { x, z };
    }
    return { x: (Math.random() * 2 - 1) * 30, z: (Math.random() * 2 - 1) * 30 };
  }

  private spawnFieldItems() {
    const avoidTruck = this.truck ? [{ x: 0, z: 32, r: 11 }] : [];
    for (let i = 0; i < 8; i++) { const p = this.randomFieldSpot(avoidTruck); this.addRock(p.x, p.z); }
    if (this.game === 'tractor') {
      for (let i = 0; i < 4; i++) this.spawnBale();
      this.spawnFuel();
    } else {
      for (let i = 0; i < 5; i++) this.spawnPile();
      this.spawnFuel();
    }
  }

  private addRock(x: number, z: number) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + Math.random() * 0.6, 0), mat(0x8a8f96, { roughness: 1 }));
    rock.castShadow = true;
    at(rock, x, 0.6, z);
    rock.rotation.set(Math.random(), Math.random(), Math.random());
    this.scene.add(rock);
    this.things.push({ obj: rock, x, z, r: 1.5, kind: 'rock', alive: true });
  }

  private spawnBale() {
    const p = this.randomFieldSpot();
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.4, 16), mat(0xe8c15a, { roughness: 1, emissive: 0x4a3a00, emissiveIntensity: 0.4 }));
    bale.rotation.z = Math.PI / 2;
    bale.castShadow = true;
    const g = new THREE.Group();
    g.add(bale);
    at(g, p.x, 0.8, p.z);
    this.scene.add(g);
    this.things.push({ obj: g, x: p.x, z: p.z, r: 1.6, kind: 'bale', alive: true });
  }

  private spawnFuel() {
    const p = this.randomFieldSpot(this.truck ? [{ x: 0, z: 32, r: 11 }] : []);
    const g = new THREE.Group();
    g.add(at(box(0.8, 1, 0.4, mat(0xe42b52, { emissive: 0x5a0010, emissiveIntensity: 0.6 })), 0, 0, 0));
    g.add(at(box(0.15, 0.25, 0.15, mat(0x222222)), 0.25, 0.6, 0));
    at(g, p.x, 1, p.z);
    this.scene.add(g);
    this.things.push({ obj: g, x: p.x, z: p.z, r: 1.5, kind: 'fuel', alive: true });
  }

  private spawnPile() {
    const p = this.randomFieldSpot([{ x: 0, z: 32, r: 12 }]);
    const pile = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.8, 12), mat(0x7a5232, { roughness: 1 }));
    pile.castShadow = true;
    pile.receiveShadow = true;
    const g = new THREE.Group();
    g.add(at(pile, 0, 0.9, 0));
    at(g, p.x, 0, p.z);
    this.scene.add(g);
    this.things.push({ obj: g, x: p.x, z: p.z, r: 2.2, kind: 'pile', alive: true, amount: 3 });
  }

  private updateTruckFill(level: number) {
    const fill = this.truck?.getObjectByName('fill');
    if (fill) { fill.scale.y = 1 + level * 6; fill.position.y = 1.15 + level * 0.3; }
  }

  private stepField(dt: number) {
    const c = this.cfg;
    const i = this.input;
    this.time -= dt;
    if (this.time <= 0) { this.end('time'); return; }

    const digging = this.digTimer > 0;
    const target = digging ? 0 : i.gas ? c.topSpeed : i.brake ? -c.topSpeed * 0.5 : 0;
    const rate = (i.gas || i.brake) && !digging ? c.accel : c.accel * 1.4;
    this.speed += Math.sign(target - this.speed) * Math.min(Math.abs(target - this.speed), rate * dt);
    const steer = (i.left ? 1 : 0) - (i.right ? 1 : 0);
    const grip = Math.min(1, Math.abs(this.speed) / 3);
    this.heading += steer * c.turnRate * dt * grip * Math.sign(this.speed || 1);
    const nx = this.x - Math.sin(this.heading) * this.speed * dt;
    const nz = this.z - Math.cos(this.heading) * this.speed * dt;
    const lim = this.fieldHalf - 2.2;
    let bx = THREE.MathUtils.clamp(nx, -lim, lim), bz = THREE.MathUtils.clamp(nz, -lim, lim);
    if (bx !== nx || bz !== nz) { if (Math.abs(this.speed) > 3) this.sound.bump(); this.speed *= -0.3; }

    const myR = this.vehicle.size.l / 2.6;
    for (const t of this.things) {
      if (!t.alive) continue;
      const d = Math.hypot(t.x - bx, t.z - bz);
      if (t.kind === 'rock' || t.kind === 'pile') {
        const minD = t.r + myR * (t.kind === 'pile' ? 0.8 : 1);
        if (d < minD) {
          const push = (minD - d) / (d || 1);
          bx += (bx - t.x) * push; bz += (bz - t.z) * push;
          if (t.kind === 'rock' && Math.abs(this.speed) > 3) { this.sound.bump(); this.flash('OUCH!', 0.8); }
          this.speed *= t.kind === 'rock' ? -0.25 : 0.5;
        }
      } else if (d < t.r + myR * 0.7) {
        this.drop(t);
        if (t.kind === 'bale') { this.coins++; this.sound.coin(); this.flash('HAY +100', 0.9); this.spawnBale(); }
        if (t.kind === 'fuel') { this.time += 12; this.sound.bonus(); this.flash('FUEL +12s'); this.spawnFuel(); }
      }
    }
    this.things = this.things.filter((t) => t.alive);
    this.x = bx; this.z = bz;

    if (this.game === 'tractor') {
      if (i.action && !this.actionHeld) this.sound.horn();
      this.actionHeld = i.action;
      this.stepPlough();
    }
    else this.stepJcb(dt);

    this.placeVehicle(dt);
    this.sound.updateEngine(Math.abs(this.speed) / c.topSpeed, this.digTimer > 0 ? 1 : this.load / this.loadMax);
  }

  private stepPlough() {
    if (!this.plough || Math.abs(this.speed) < 0.5) return;
    // the plough sits behind the tractor
    const px = this.x + Math.sin(this.heading) * 2.3, pz = this.z + Math.cos(this.heading) * 2.3;
    const off = (this.tiles * this.tile) / 2;
    const tx = Math.floor((px + off) / this.tile), tz = Math.floor((pz + off + 8) / this.tile);
    if (tx < 0 || tz < 0 || tx >= this.tiles || tz >= this.tiles) return;
    const idx = tz * this.tiles + tx;
    if (this.ploughed[idx]) return;
    this.ploughed[idx] = true;
    this.ploughCount++;
    this.bonus += 10;
    this.plough.setColorAt(idx, new THREE.Color(0x6b4423));
    if (this.plough.instanceColor) this.plough.instanceColor.needsUpdate = true;
    if (this.ploughCount === this.ploughed.length) { this.bonus += 1500; this.time += 20; this.sound.bonus(); this.flash('FIELD DONE! +1500'); this.resetPloughField(); }
    else if (this.ploughCount % 24 === 0) { this.sound.bonus(); this.flash(`${Math.round((this.ploughCount / this.ploughed.length) * 100)}% PLOUGHED`); }
  }

  private resetPloughField() {
    if (!this.plough) return;
    this.ploughed.fill(false);
    this.ploughCount = 0;
    const crop = new THREE.Color(0x9bd35a);
    for (let i = 0; i < this.ploughed.length; i++) this.plough.setColorAt(i, crop);
    if (this.plough.instanceColor) this.plough.instanceColor.needsUpdate = true;
  }

  private stepJcb(dt: number) {
    const pressed = this.input.action && !this.actionHeld;
    this.actionHeld = this.input.action;
    // bucket position in front of the machine
    const bx = this.x - Math.sin(this.heading) * 4, bz = this.z - Math.cos(this.heading) * 4;
    const truckD = this.truck ? Math.hypot(this.x - 0, this.z - 32) : 99;

    if (this.digTimer > 0) {
      this.digTimer -= dt;
      const t = 1 - this.digTimer / 0.9;
      this.armAngle = Math.sin(t * Math.PI) * 0.55; // dip down then lift
    } else {
      this.armAngle = THREE.MathUtils.lerp(this.armAngle, this.load > 0 ? -0.35 : 0, 1 - Math.exp(-dt * 6));
    }
    if (pressed && this.digTimer <= 0) {
      if (truckD < 8) {
        if (this.load > 0) {
          this.bonus += this.load * 150;
          this.coins += this.load;
          this.time += this.load * 3;
          this.flash(`DELIVERED +${this.load * 150}`);
          this.load = 0;
          this.sound.dump();
          this.updateTruckFill(Math.min(1, (this.coins % 15) / 15));
          if (this.coins > 0 && this.coins % 15 === 0) { this.bonus += 1000; this.flash('TRUCK FULL! +1000'); this.sound.bonus(); }
        } else this.flash('BUCKET IS EMPTY', 1);
      } else {
        const pile = this.things.find((t) => t.kind === 'pile' && Math.hypot(t.x - bx, t.z - bz) < t.r + 1.8);
        if (!pile) this.flash('DRIVE TO A SOIL PILE', 1);
        else if (this.load >= this.loadMax) this.flash('BUCKET FULL – GO TO TRUCK', 1.2);
        else {
          this.digTimer = 0.9;
          this.load++;
          this.sound.dig();
          pile.amount = (pile.amount ?? 1) - 1;
          const s = 0.4 + 0.6 * ((pile.amount ?? 0) / 3);
          pile.obj.scale.set(s, s, s);
          if ((pile.amount ?? 0) <= 0) { this.drop(pile); this.spawnPile(); }
        }
      }
    }
    if (this.guide) {
      let tx = 0, tz = 32;
      if (this.load < this.loadMax) {
        let best = Infinity;
        for (const t of this.things) if (t.kind === 'pile') { const d = Math.hypot(t.x - this.x, t.z - this.z); if (d < best) { best = d; tx = t.x; tz = t.z; } }
        if (this.load > 0 && Math.hypot(this.x, this.z - 32) < best) { tx = 0; tz = 32; }
      }
      this.guide.position.set(this.x, 4.2 + Math.sin(performance.now() / 250) * 0.2, this.z);
      this.guide.rotation.y = Math.atan2(-(tx - this.x), -(tz - this.z));
    }
    if (this.vehicle.arm) this.vehicle.arm.rotation.x = -this.armAngle;
    if (this.vehicle.bucketLoad) { this.vehicle.bucketLoad.visible = this.load > 0; this.vehicle.bucketLoad.scale.y = 0.25 + this.load * 0.12; }
  }

  /* ------------------------------------------------------------ rendering */

  private placeVehicle(dt: number) {
    const v = this.vehicle;
    v.root.position.set(this.x, 0, this.z);
    v.root.rotation.y = this.heading;
    const spin = (this.speed * dt) / 0.45;
    v.wheels.forEach((w) => { w.rotation.x -= spin; });
    if (v.body) {
      const steer = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      v.body.rotation.z = THREE.MathUtils.lerp(v.body.rotation.z, -steer * 0.35, 1 - Math.exp(-dt * 8));
    }
    // blink while invulnerable after a crash
    v.root.visible = this.invuln <= 0 || Math.floor(this.invuln * 10) % 2 === 0;
    if (this.cfg.mode === 'field') {
      this.sunLight.position.set(this.x + 20, 40, this.z + 10);
      this.sunLight.target.position.set(this.x, 0, this.z);
      v.root.position.y = Math.abs(this.speed) > 1 ? Math.sin(performance.now() / 70) * 0.03 : 0;
    }
  }

  private animateThings(dt: number) {
    for (const t of this.things) {
      if (t.kind === 'coin' || t.kind === 'nitro' || t.kind === 'fuel') t.obj.rotation.y += dt * 3;
      if (t.kind === 'fuel' || t.kind === 'nitro') t.obj.position.y = 1 + Math.sin(performance.now() / 300 + t.x) * 0.2;
    }
  }

  private cameraOffset() {
    if (this.cfg.mode === 'road') return this.game === 'bike-racing' ? new THREE.Vector3(0, 3.2, 7) : new THREE.Vector3(0, 4.2, 9.5);
    return this.game === 'jcb' ? new THREE.Vector3(0, 8, 13) : new THREE.Vector3(0, 7, 12);
  }

  private desiredCamera() {
    const off = this.cameraOffset();
    if (this.cfg.mode === 'road') {
      const pos = new THREE.Vector3(this.x * 0.7, off.y, this.z + off.z);
      const look = new THREE.Vector3(this.x * 0.85, 1, this.z - 12);
      return { pos, look };
    }
    const pos = new THREE.Vector3(this.x + Math.sin(this.heading) * off.z, off.y, this.z + Math.cos(this.heading) * off.z);
    const look = new THREE.Vector3(this.x - Math.sin(this.heading) * 4, 1, this.z - Math.cos(this.heading) * 4);
    return { pos, look };
  }

  private lookTarget = new THREE.Vector3();

  private snapCamera() {
    const { pos, look } = this.desiredCamera();
    this.camera.position.copy(pos);
    this.lookTarget.copy(look);
    this.camera.lookAt(look);
  }

  private updateCamera(dt: number) {
    const { pos, look } = this.desiredCamera();
    const k = 1 - Math.exp(-dt * (this.cfg.mode === 'road' ? 12 : 4));
    this.camera.position.lerp(pos, k);
    this.lookTarget.lerp(look, k);
    this.camera.lookAt(this.lookTarget);
    const fovBoost = this.nitroActive > 0 ? 10 : 0;
    const baseFov = this.camera.aspect < 0.8 ? 72 : 60;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, baseFov + fovBoost, k);
    this.camera.updateProjectionMatrix();
  }
}
