import { gamePause } from '../pauseControl';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BRIDGE_COORDS,
  BUILDING_CONFIG,
  BuildingId,
  CAMPAIGN_LEVELS,
  CampaignCastleDef,
  CampaignLevelConfig,
  CASTLE_DEFS,
  Faction,
  FACTION_COLORS,
  FOREST_COORDS,
  GameMode,
  GameStateData,
  GENERAL_CONFIG,
  GeneralId,
  getBuildingUpgradeCost,
  getUnitStats,
  getUpgradeCost,
  GRID_SIZE,
  gridToWorld,
  HudSnapshot,
  inBounds,
  RIVER_COORDS,
  TargetingMode,
  TILE_SIZE,
  tileDistance,
  tileKey,
  UNIT_CONFIG,
  UnitId,
  UpgradeType,
  VILLAGE_COORDS,
} from './config';
import {
  buildCastleMesh,
  buildForestGroup,
  buildOuterTerrainEnvironment,
  buildVillageMesh,
  createFormationAuraMesh,
  createGeneralHeroMesh,
  createVoxelSoldier,
} from './models';
import { WarSoundManager } from './sound';

type TerrainType = 'grass' | 'river' | 'bridge';

interface StructureData {
  type: 'castle' | 'village';
  name: string;
  isMain: boolean;
  isObjectiveTarget?: boolean;
  hp: number;
  maxHp: number;
  mesh: THREE.Group;
  hudEl: HTMLDivElement;
}

interface TileData {
  gx: number;
  gz: number;
  terrain: TerrainType;
  owner: Faction;
  structure: StructureData | null;
  overlayMesh: THREE.Mesh;
  overlayMat: THREE.MeshBasicMaterial;
  borderMesh: THREE.LineSegments;
  borderMat: THREE.LineBasicMaterial;
}

interface SquadData {
  id: string;
  faction: Faction;
  unitType: UnitId;
  isPlayerUnit: boolean;
  gx: number;
  gz: number;
  wx: number;
  wz: number;
  hp: number;
  maxHp: number;
  atk: number;
  range: number;
  speed: number;
  cooldown: number;
  atkTimer: number;
  slowTimer: number;
  path: Array<[number, number]>;
  alive: boolean;
  mesh: THREE.Group;
  auraMesh: THREE.Group | null;
  hudEl: HTMLDivElement;
}

interface ParticleData {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  orientToVel?: boolean;
  age: number;
  maxAge: number;
}

interface RippleData {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

interface FireZoneData {
  gx: number;
  gz: number;
  remaining: number;
  tick: number;
}

// Pre-allocated math helpers outside render loop (zero per-frame GC)
const _projVec = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToast: (message: string) => void;
  onContextLost: (lost: boolean) => void;
}

export class BattlefieldEngine {
  private container: HTMLElement;
  private overlayLayer: HTMLElement;
  private callbacks: EngineCallbacks;
  public sound = new WarSoundManager();

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private worldGroup!: THREE.Group;
  private reticleGroup!: THREE.Group;
  private envTexture: THREE.Texture | null = null;
  private isSoftwareGl = false;

  private grid: TileData[][] = [];
  private tileMeshes: THREE.Mesh[] = [];
  private reticlePool: THREE.Mesh[] = [];
  private squads: SquadData[] = [];
  private particles: ParticleData[] = [];
  private ripples: RippleData[] = [];
  private fireZones: FireZoneData[] = [];

  private state!: GameStateData;
  private activeMode: GameMode = 'skirmish';
  private activeCampaignLevelId: number | null = null;
  private enemyKills = 0;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private hoveredTile: TileData | null = null;
  private lastRaycastMove = 0;

  private shakeIntensity = 0;
  private aiTimer = 0;
  private resourceTimer = 0;
  private autoMarchTimer = 0;
  private hudRefreshAcc = 0;
  private lastTime = performance.now();
  private frameId = 0;
  private disposed = false;

  // Shared Geometries & Materials
  private tileGeo = new THREE.BoxGeometry(TILE_SIZE * 0.98, 0.34, TILE_SIZE * 0.98);
  private overlayGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.9, TILE_SIZE * 0.9);
  private borderEdgeGeo = new THREE.EdgesGeometry(
    new THREE.BoxGeometry(TILE_SIZE * 0.92, 0.02, TILE_SIZE * 0.92),
  );
  private grassMats = [
    new THREE.MeshStandardMaterial({ color: 0x4d7c3f, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x578946, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x457038, roughness: 0.9 }),
  ];
  private riverMat = new THREE.MeshStandardMaterial({
    color: 0x1d70b8,
    roughness: 0.2,
    metalness: 0.15,
    emissive: 0x0b3b66,
    emissiveIntensity: 0.3,
  });
  private bridgeMat = new THREE.MeshStandardMaterial({ color: 0x926239, roughness: 0.85 });

  // Bound DOM listeners for cleanup
  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(container: HTMLElement, overlayLayer: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.overlayLayer = overlayLayer;
    this.callbacks = callbacks;

    this.boundResize = this.handleResize.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundContextMenu = this.handleContextMenu.bind(this);
    this.boundContextLost = this.handleContextLost.bind(this);
    this.boundContextRestored = this.handleContextRestored.bind(this);

    this.initScene();
    this.resetGame();
    this.startLoop();
  }

  private getActiveLevelConfig(): CampaignLevelConfig | null {
    if (this.activeMode !== 'campaign' || this.activeCampaignLevelId === null) return null;
    return CAMPAIGN_LEVELS.find((l) => l.id === this.activeCampaignLevelId) ?? null;
  }

  private createInitialState(): GameStateData {
    const lvl = this.getActiveLevelConfig();
    return {
      mode: this.activeMode,
      campaignLevelId: lvl ? lvl.id : null,
      timeRemaining: lvl?.timeLimitSeconds ?? null,
      waveCurrent: 0,
      waveTotal: lvl?.waves?.length ?? 0,
      waveCountdown: lvl?.waves?.[0]?.delaySeconds ?? 0,
      enemyStatMult: lvl?.enemyStatMult ?? 1,
      defeatReason: null,
      grain: lvl ? lvl.startResources.grain : 420,
      iron: lvl ? lvl.startResources.iron : 260,
      prestige: lvl ? lvl.startResources.prestige : 140,
      speedMult: 1,
      selectedUnitId: 'shield',
      targetingMode: null,
      autoMarch: false,
      gameOver: false,
      victory: false,
      battlesWon: 0,
      tacticsUsed: 0,
      startTime: Date.now(),
      elapsedSeconds: 0,
      tacticCooldowns: { fire: 0, arrows: 0 },
      buildings: { farm: 1, smith: 1, barracks: 1 },
      units: {
        shield: { lv: 1, wLv: 1, aLv: 1 },
        sword: { lv: 1, wLv: 1, aLv: 1 },
        archer: { lv: 1, wLv: 1, aLv: 1 },
      },
      generals: {
        iron_wall: false,
        war_saint: false,
        wolong: false,
      },
    };
  }

  private initScene(): void {
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x162230);
    this.scene.fog = new THREE.FogExp2(0x162230, 0.0115);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.5, 180);
    this.camera.position.set(-8, 25, 29);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Studio IBL Environment Map for forged gold weapons & metallic finishes
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmrem.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 54;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minPolarAngle = Math.PI * 0.12;
    this.controls.target.set(-1, 0, 2);

    // 3-point warm/cool outdoor rig
    const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x263238, 0.72);
    this.scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff5db, 0.96);
    dirLight.position.set(18, 32, 16);
    dirLight.castShadow = !this.isSoftwareGl;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 5;
    dirLight.shadow.camera.far = 90;
    const d = 22;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    dirLight.shadow.normalBias = 0.02;
    this.scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.3);
    rimLight.position.set(-20, 14, -18);
    this.scene.add(rimLight);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    // Outer valley terrain & carved sandbox frame
    const outerTerrain = buildOuterTerrainEnvironment();
    this.worldGroup.add(outerTerrain);

    // Reticle pool for 1x1 hover and 3x3 stratagem targeting
    this.reticleGroup = new THREE.Group();
    this.worldGroup.add(this.reticleGroup);
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(TILE_SIZE * 0.92, TILE_SIZE * 0.92),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.24;
      m.visible = false;
      this.reticleGroup.add(m);
      this.reticlePool.push(m);
    }

    // Bind events
    window.addEventListener('resize', this.boundResize);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.boundPointerDown);
    dom.addEventListener('pointermove', this.boundPointerMove);
    dom.addEventListener('pointerup', this.boundPointerUp);
    dom.addEventListener('contextmenu', this.boundContextMenu);
    dom.addEventListener('webglcontextlost', this.boundContextLost);
    dom.addEventListener('webglcontextrestored', this.boundContextRestored);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private clearDynamicBoardObjects(): void {
    // Clear existing HUD DOM labels & floating numbers
    this.overlayLayer.innerHTML = '';

    // Remove grid tiles, structures, squads, particles, ripples
    this.squads.forEach((sq) => {
      this.worldGroup.remove(sq.mesh);
    });
    this.squads = [];

    this.particles.forEach((p) => this.worldGroup.remove(p.mesh));
    this.particles = [];

    this.ripples.forEach((r) => {
      this.worldGroup.remove(r.mesh);
      r.mesh.geometry.dispose();
      r.mat.dispose();
    });
    this.ripples = [];
    this.fireZones = [];

    // Keep outerTerrain (index 0) and reticleGroup (index 1)
    while (this.worldGroup.children.length > 2) {
      this.worldGroup.remove(this.worldGroup.children[this.worldGroup.children.length - 1]);
    }
    this.tileMeshes = [];
    this.grid = [];
  }

  public startSkirmish(): void {
    this.activeMode = 'skirmish';
    this.activeCampaignLevelId = null;
    this.resetGame();
  }

  public startCampaignLevel(levelId: number): void {
    this.activeMode = 'campaign';
    this.activeCampaignLevelId = levelId;
    this.resetGame();
  }

  public resetGame(): void {
    this.clearDynamicBoardObjects();
    this.state = this.createInitialState();
    this.enemyKills = 0;
    this.shakeIntensity = 0;
    this.aiTimer = 0;
    this.resourceTimer = 0;
    this.autoMarchTimer = 0;

    const lvl = this.getActiveLevelConfig();
    this.buildMap(lvl);

    // Player starter squads around Blue Main Castle
    this.createSquad(Faction.BLUE, 'shield', 3, 12, true);
    this.createSquad(Faction.BLUE, 'sword', 2, 12, true);
    this.createSquad(Faction.BLUE, 'archer', 1, 13, true);

    if (lvl) {
      if (lvl.objectiveType !== 'survive_waves') {
        const enemyCastles = lvl.castles.filter(
          (c) => c.owner === Faction.PURPLE || c.owner === Faction.YELLOW,
        );
        const unitTypes: UnitId[] = ['shield', 'sword', 'archer'];
        enemyCastles.forEach((c, idx) => {
          const sx = Math.max(0, Math.min(GRID_SIZE - 1, c.gx + (c.gx > 8 ? -1 : 1)));
          const sz = Math.max(0, Math.min(GRID_SIZE - 1, c.gz + (c.gz > 8 ? -1 : 1)));
          const spawnGx = this.isPassable(sx, sz) ? sx : c.gx;
          const spawnGz = this.isPassable(sx, sz) ? sz : c.gz;
          this.createSquad(c.owner, unitTypes[idx % 3], spawnGx, spawnGz, false, lvl.enemyStatMult);
        });
      }
      this.callbacks.onToast(`📜 【${lvl.title}】${lvl.requirementText}`);
    } else {
      // Skirmish default enemy defenders
      this.createSquad(Faction.PURPLE, 'shield', 4, 2, false, 1);
      this.createSquad(Faction.PURPLE, 'archer', 10, 2, false, 1);
      this.createSquad(Faction.YELLOW, 'sword', 12, 12, false, 1);
      this.createSquad(Faction.YELLOW, 'shield', 12, 6, false, 1);
      this.callbacks.onToast('🏰 點選下方兵種卡牌，再點擊相鄰土地或敵城即可發兵擴張！');
    }

    this.emitHud();
  }

  private buildMap(lvl: CampaignLevelConfig | null): void {
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      this.grid[gx] = [];
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        const key = tileKey(gx, gz);
        const pos = gridToWorld(gx, gz);

        let terrain: TerrainType = 'grass';
        if (RIVER_COORDS.has(key)) terrain = 'river';
        else if (BRIDGE_COORDS.has(key)) terrain = 'bridge';

        const mat =
          terrain === 'river'
            ? this.riverMat
            : terrain === 'bridge'
              ? this.grassMats[0]
              : this.grassMats[(gx + gz * 2) % this.grassMats.length];

        const tileMesh = new THREE.Mesh(this.tileGeo, mat);
        tileMesh.position.set(pos.x, terrain === 'river' ? -0.14 : 0, pos.z);
        tileMesh.receiveShadow = true;
        tileMesh.userData = { gx, gz };
        this.worldGroup.add(tileMesh);
        this.tileMeshes.push(tileMesh);

        if (terrain === 'bridge') {
          const waterUnder = new THREE.Mesh(
            new THREE.BoxGeometry(TILE_SIZE * 0.96, 0.18, TILE_SIZE * 0.96),
            this.riverMat,
          );
          waterUnder.position.set(pos.x, -0.06, pos.z);
          this.worldGroup.add(waterUnder);

          const plank = new THREE.Mesh(
            new THREE.BoxGeometry(TILE_SIZE * 0.95, 0.14, 1.15),
            this.bridgeMat,
          );
          plank.position.set(pos.x, 0.22, pos.z);
          plank.castShadow = true;
          plank.receiveShadow = true;
          this.worldGroup.add(plank);
        }

        const overlayMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const overlayMesh = new THREE.Mesh(this.overlayGeo, overlayMat);
        overlayMesh.rotation.x = -Math.PI / 2;
        overlayMesh.position.set(pos.x, 0.19, pos.z);
        this.worldGroup.add(overlayMesh);

        const borderMat = new THREE.LineBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
        });
        const borderMesh = new THREE.LineSegments(this.borderEdgeGeo, borderMat);
        borderMesh.position.set(pos.x, 0.2, pos.z);
        this.worldGroup.add(borderMesh);

        if (FOREST_COORDS.has(key) && terrain === 'grass') {
          const trees = buildForestGroup();
          trees.position.set(pos.x, 0.17, pos.z);
          this.worldGroup.add(trees);
        }

        this.grid[gx][gz] = {
          gx,
          gz,
          terrain,
          owner: Faction.NEUTRAL,
          structure: null,
          overlayMesh,
          overlayMat,
          borderMesh,
          borderMat,
        };
      }
    }

    // Place Castles (Campaign or Skirmish)
    const castleList: CampaignCastleDef[] = lvl ? lvl.castles : CASTLE_DEFS;
    castleList.forEach((c) => {
      const tile = this.grid[c.gx][c.gz];
      const pos = gridToWorld(c.gx, c.gz);
      const mesh = buildCastleMesh(c.owner, c.isMain);
      mesh.position.set(pos.x, 0.17, pos.z);
      this.worldGroup.add(mesh);

      tile.structure = {
        type: 'castle',
        name: c.name,
        isMain: c.isMain,
        isObjectiveTarget: Boolean(c.isObjectiveTarget),
        hp: c.maxHp,
        maxHp: c.maxHp,
        mesh,
        hudEl: this.createHudElement(),
      };
      this.setTileOwner(c.gx, c.gz, c.owner, false);

      // Paint 3x3 territory around each castle
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const nx = c.gx + dx;
          const nz = c.gz + dz;
          if (inBounds(nx, nz) && this.grid[nx][nz].terrain !== 'river' && !this.grid[nx][nz].structure) {
            if (c.owner !== Faction.NEUTRAL) {
              this.setTileOwner(nx, nz, c.owner, false);
            }
          }
        }
      }
    });

    // Place Villages
    const preOwnedMap = new Map<string, Faction>();
    if (lvl?.preOwnedVillages) {
      lvl.preOwnedVillages.forEach((v) => preOwnedMap.set(v.key, v.owner));
    }

    VILLAGE_COORDS.forEach((k, idx) => {
      const [gx, gz] = k.split(',').map(Number);
      const tile = this.grid[gx][gz];
      const pos = gridToWorld(gx, gz);
      const owner = preOwnedMap.get(k) ?? Faction.NEUTRAL;
      const mesh = buildVillageMesh(owner);
      mesh.position.set(pos.x, 0.17, pos.z);
      this.worldGroup.add(mesh);

      tile.structure = {
        type: 'village',
        name: `資源村落 ${idx + 1}`,
        isMain: false,
        hp: 420,
        maxHp: 420,
        mesh,
        hudEl: this.createHudElement(),
      };
      if (owner !== Faction.NEUTRAL) {
        this.setTileOwner(gx, gz, owner, false);
      }
    });
  }

  private createHudElement(): HTMLDivElement {
    const el = document.createElement('div');
    el.className = 'absolute -translate-x-1/2 -translate-y-full flex flex-col items-center gap-[2px] pointer-events-none';
    el.innerHTML = `
      <div class="unit-badge flex items-center gap-1 px-1.5 py-[1px] rounded text-[11px] font-bold tracking-wide bg-black/85 border whitespace-nowrap shadow"></div>
      <div class="w-[56px] h-[6px] bg-black/85 border border-white/45 rounded-[2px] overflow-hidden">
        <div class="hp-fill h-full transition-[width] duration-100 ease-linear"></div>
      </div>
    `;
    this.overlayLayer.appendChild(el);
    return el;
  }

  private spawnTerritoryRipple(gx: number, gz: number, owner: Faction): void {
    const pos = gridToWorld(gx, gz);
    const geo = new THREE.RingGeometry(0.35, 0.55, 4);
    const mat = new THREE.MeshBasicMaterial({
      color: FACTION_COLORS[owner],
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.rotation.z = Math.PI / 4;
    ring.position.set(pos.x, 0.25, pos.z);
    this.worldGroup.add(ring);
    this.ripples.push({ mesh: ring, mat, age: 0, maxAge: 0.65 });
  }

  private setTileOwner(gx: number, gz: number, owner: Faction, withEffect = true): void {
    const tile = this.grid[gx]?.[gz];
    if (!tile || tile.terrain === 'river') return;
    const changed = tile.owner !== owner;
    tile.owner = owner;

    if (owner === Faction.NEUTRAL) {
      tile.overlayMat.opacity = 0;
      tile.borderMat.opacity = 0;
    } else {
      const col = FACTION_COLORS[owner];
      tile.overlayMat.color.setHex(col);
      tile.overlayMat.opacity = 0.34;
      tile.borderMat.color.setHex(col);
      tile.borderMat.opacity = 0.85;
    }

    const flagMat = tile.structure?.mesh.userData.flagMat as THREE.MeshStandardMaterial | undefined;
    if (flagMat) {
      flagMat.color.setHex(FACTION_COLORS[owner]);
      flagMat.emissive.setHex(FACTION_COLORS[owner]);
    }

    if (changed && withEffect) {
      this.spawnTerritoryRipple(gx, gz, owner);
    }
  }

  private rebuildSquadVisuals(sq: SquadData): void {
    while (sq.mesh.children.length > 0) {
      sq.mesh.remove(sq.mesh.children[0]);
    }

    const wTier = sq.faction === Faction.BLUE ? this.state.units[sq.unitType].wLv : 1;
    const hasGen =
      sq.faction === Faction.BLUE &&
      ((sq.unitType === 'shield' && this.state.generals.iron_wall) ||
        (sq.unitType === 'sword' && this.state.generals.war_saint) ||
        (sq.unitType === 'archer' && this.state.generals.wolong));

    const slots: Array<[number, number]> = [
      [-0.36, -0.34],
      [0.36, -0.34],
      [-0.36, 0.34],
      [0.36, 0.34],
    ];

    slots.forEach(([sx, sz], idx) => {
      if (hasGen && idx === 3) return;
      const soldier = createVoxelSoldier(sq.faction, sq.unitType, wTier);
      soldier.position.set(sx, 0, sz);
      sq.mesh.add(soldier);
    });

    if (hasGen) {
      const hero = createGeneralHeroMesh(sq.faction, sq.unitType);
      hero.position.set(0.28, 0, 0.34);
      sq.mesh.add(hero);

      const aura = createFormationAuraMesh(sq.unitType);
      sq.mesh.add(aura);
      sq.auraMesh = aura;
    } else {
      sq.auraMesh = null;
    }
  }

  private createSquad(
    faction: Faction,
    unitType: UnitId,
    gx: number,
    gz: number,
    isPlayerUnit = false,
    enemyMult = 1,
  ): SquadData {
    const stats = isPlayerUnit
      ? getUnitStats(this.state, unitType)
      : {
          maxHp: Math.round(UNIT_CONFIG[unitType].baseHp * 0.85 * enemyMult),
          atk: Math.round(UNIT_CONFIG[unitType].baseAtk * 0.8 * enemyMult),
          range: UNIT_CONFIG[unitType].range,
          speed: +(UNIT_CONFIG[unitType].speed * 0.85).toFixed(2),
          cooldown: UNIT_CONFIG[unitType].cooldown,
        };

    const pos = gridToWorld(gx, gz);
    const group = new THREE.Group();
    group.position.set(pos.x, 0.17, pos.z);
    this.worldGroup.add(group);

    const sq: SquadData = {
      id: `${faction}_${unitType}_${Math.random().toString(36).slice(2, 7)}`,
      faction,
      unitType,
      isPlayerUnit,
      gx,
      gz,
      wx: pos.x,
      wz: pos.z,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      atk: stats.atk,
      range: stats.range,
      speed: stats.speed,
      cooldown: stats.cooldown,
      atkTimer: 0,
      slowTimer: 0,
      path: [],
      alive: true,
      mesh: group,
      auraMesh: null,
      hudEl: this.createHudElement(),
    };

    this.rebuildSquadVisuals(sq);
    this.squads.push(sq);
    return sq;
  }

  private syncPlayerSquadStats(): void {
    this.squads.forEach((sq) => {
      if (!sq.isPlayerUnit) return;
      const stats = getUnitStats(this.state, sq.unitType);
      const ratio = sq.maxHp > 0 ? sq.hp / sq.maxHp : 1;
      sq.maxHp = stats.maxHp;
      sq.hp = sq.alive ? Math.max(1, Math.round(stats.maxHp * ratio)) : 0;
      sq.atk = stats.atk;
      sq.range = stats.range;
      sq.speed = stats.speed;
      this.rebuildSquadVisuals(sq);
    });
  }

  private isPassable(gx: number, gz: number): boolean {
    if (!inBounds(gx, gz)) return false;
    return this.grid[gx][gz].terrain !== 'river';
  }

  private findPath(sx: number, sz: number, tx: number, tz: number): Array<[number, number]> {
    if (!this.isPassable(tx, tz)) return [];
    if (sx === tx && sz === tz) return [];

    const queue: Array<[number, number]> = [[sx, sz]];
    const visited = new Set<string>([tileKey(sx, sz)]);
    const parent: Record<string, [number, number]> = {};
    const dirs: Array<[number, number]> = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];

    let found = false;
    while (queue.length > 0) {
      const [cx, cz] = queue.shift()!;
      if (cx === tx && cz === tz) {
        found = true;
        break;
      }
      for (const [dx, dz] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        const k = tileKey(nx, nz);
        if (!this.isPassable(nx, nz) || visited.has(k)) continue;
        visited.add(k);
        parent[k] = [cx, cz];
        queue.push([nx, nz]);
      }
    }

    if (!found) return [];
    const path: Array<[number, number]> = [];
    let curr: [number, number] | undefined = [tx, tz];
    while (curr && !(curr[0] === sx && curr[1] === sz)) {
      path.unshift(curr);
      curr = parent[tileKey(curr[0], curr[1])];
    }
    return path;
  }

  private computeDamage(attacker: SquadData, defenderType: UnitId): { dmg: number; isCrit: boolean } {
    let dmg = attacker.atk;
    let isCrit = false;

    if (attacker.unitType === 'sword' && defenderType === 'shield') {
      dmg *= 1.55;
      isCrit = true;
    } else if (attacker.unitType === 'archer' && defenderType === 'sword') {
      dmg *= 1.55;
      isCrit = true;
    } else if (attacker.unitType === 'shield' && defenderType === 'archer') {
      dmg *= 1.45;
      isCrit = true;
    } else if (attacker.unitType === 'archer' && defenderType === 'shield') {
      dmg *= 0.65;
    }

    if (attacker.faction === Faction.BLUE && attacker.unitType === 'sword' && this.state.generals.war_saint) {
      dmg *= 1.6;
      isCrit = true;
    }

    dmg *= 0.92 + Math.random() * 0.16;
    return { dmg: Math.round(dmg), isCrit };
  }

  private applyDamageToSquad(
    target: SquadData,
    rawDmg: number,
    isRanged: boolean,
    labelType: 'normal' | 'crit' | 'burn' = 'normal',
  ): void {
    if (!target.alive) return;
    let finalDmg = rawDmg;

    if (target.faction === Faction.BLUE && target.unitType === 'shield' && this.state.generals.iron_wall) {
      finalDmg *= 0.6;
    }
    if (target.unitType === 'shield' && isRanged) {
      finalDmg *= 0.72;
    }

    finalDmg = Math.max(8, Math.round(finalDmg));
    target.hp -= finalDmg;
    this.spawnDamageFloat(target.wx, 1.35, target.wz, `-${finalDmg}`, labelType);

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.mesh.visible = false;
      target.path = [];
      this.spawnHitSparks(target.wx, 0.6, target.wz, 0xfbbf24, 14);
      if (target.faction !== Faction.BLUE) {
        this.enemyKills++;
        this.state.battlesWon++;
        this.state.prestige += 25;
        this.state.grain += 35;
        this.state.iron += 25;
        this.checkVictoryOrDefeat();
      } else {
        this.callbacks.onToast(
          `${UNIT_CONFIG[target.unitType].name} 重傷撤退，請點擊「一鍵徵兵補滿」重整旗鼓！`,
        );
      }
    }
  }

  private applyDamageToStructure(
    tile: TileData,
    attackerFaction: Faction,
    dmg: number,
    labelType: 'normal' | 'crit' | 'burn' = 'normal',
  ): void {
    const st = tile.structure;
    if (!st || tile.owner === attackerFaction) return;

    st.hp -= dmg;
    const pos = gridToWorld(tile.gx, tile.gz);
    this.spawnDamageFloat(pos.x, 1.8, pos.z, `-${dmg}`, labelType);

    if (st.hp <= 0) {
      const prevOwner = tile.owner;
      this.setTileOwner(tile.gx, tile.gz, attackerFaction, true);
      st.hp = Math.round(st.maxHp * 0.65);

      const neighbors: Array<[number, number]> = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      neighbors.forEach(([dx, dz]) => {
        const nx = tile.gx + dx;
        const nz = tile.gz + dz;
        if (inBounds(nx, nz) && this.grid[nx][nz].terrain !== 'river' && !this.grid[nx][nz].structure) {
          if (this.grid[nx][nz].owner === prevOwner || this.grid[nx][nz].owner === Faction.NEUTRAL) {
            this.setTileOwner(nx, nz, attackerFaction, true);
          }
        }
      });

      if (attackerFaction === Faction.BLUE) {
        this.sound.playHorn();
        const rewardGrain = st.type === 'castle' ? 160 : 80;
        const rewardIron = st.type === 'castle' ? 110 : 60;
        const rewardPrestige = st.type === 'castle' ? 75 : 30;
        this.state.grain += rewardGrain;
        this.state.iron += rewardIron;
        this.state.prestige += rewardPrestige;
        this.state.battlesWon++;
        this.spawnDamageFloat(pos.x, 2.3, pos.z, `佔領 ${st.name}!`, 'capture');
        this.callbacks.onToast(
          `🎉 攻克「${st.name}」！獲得 糧草+${rewardGrain} 鐵礦+${rewardIron} 聲望+${rewardPrestige}`,
        );
        this.checkVictoryOrDefeat();
      } else if (prevOwner === Faction.BLUE && st.isMain) {
        this.checkVictoryOrDefeat();
      }
    }
  }

  private findCombatTarget(
    sq: SquadData,
  ): { kind: 'squad'; target: SquadData } | { kind: 'structure'; target: TileData } | null {
    let bestSquad: SquadData | null = null;
    let bestDist = Infinity;

    for (const other of this.squads) {
      if (!other.alive || other.faction === sq.faction) continue;
      const dist = tileDistance(sq.gx, sq.gz, other.gx, other.gz);
      if (dist <= sq.range && dist < bestDist) {
        bestDist = dist;
        bestSquad = other;
      }
    }
    if (bestSquad) return { kind: 'squad', target: bestSquad };

    let bestTile: TileData | null = null;
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        const t = this.grid[gx][gz];
        if (!t.structure || t.owner === sq.faction) continue;
        const dist = tileDistance(sq.gx, sq.gz, gx, gz);
        if (dist <= sq.range && dist < bestDist) {
          bestDist = dist;
          bestTile = t;
        }
      }
    }
    return bestTile ? { kind: 'structure', target: bestTile } : null;
  }

  private updateSquads(dt: number, now: number): void {
    this.squads.forEach((sq) => {
      if (!sq.alive) return;

      if (sq.auraMesh) {
        sq.auraMesh.rotation.y += dt * 1.4;
      }

      if (sq.atkTimer > 0) sq.atkTimer -= dt;
      if (sq.slowTimer > 0) sq.slowTimer -= dt;

      const combatTarget = this.findCombatTarget(sq);

      if (combatTarget) {
        const tx =
          combatTarget.kind === 'squad'
            ? combatTarget.target.wx
            : gridToWorld(combatTarget.target.gx, combatTarget.target.gz).x;
        const tz =
          combatTarget.kind === 'squad'
            ? combatTarget.target.wz
            : gridToWorld(combatTarget.target.gx, combatTarget.target.gz).z;
        sq.mesh.rotation.y = Math.atan2(tx - sq.wx, tz - sq.wz);

        if (sq.atkTimer <= 0) {
          sq.atkTimer = sq.cooldown;
          if (combatTarget.kind === 'squad') {
            const enemy = combatTarget.target;
            const { dmg, isCrit } = this.computeDamage(sq, enemy.unitType);
            if (sq.unitType === 'archer') {
              this.spawnArrowVolley(sq.wx, sq.wz, enemy.wx, enemy.wz, 0xfacc15);
              this.sound.playVolley(4);
              this.applyDamageToSquad(enemy, dmg, true, isCrit ? 'crit' : 'normal');
            } else {
              this.spawnHitSparks((sq.wx + enemy.wx) / 2, 0.55, (sq.wz + enemy.wz) / 2, 0xfef08a, 7);
              this.sound.playClang();
              this.applyDamageToSquad(enemy, dmg, false, isCrit ? 'crit' : 'normal');
            }
          } else {
            const stTile = combatTarget.target;
            const pos = gridToWorld(stTile.gx, stTile.gz);
            const dmg = Math.round(
              sq.atk *
                (sq.faction === Faction.BLUE && sq.unitType === 'sword' && this.state.generals.war_saint
                  ? 1.6
                  : 1),
            );
            if (sq.unitType === 'archer') {
              this.spawnArrowVolley(sq.wx, sq.wz, pos.x, pos.z, 0xfacc15);
              this.sound.playVolley(3);
            } else {
              this.spawnHitSparks(pos.x, 0.7, pos.z, 0xfbbf24, 6);
              this.sound.playClang();
            }
            this.applyDamageToStructure(stTile, sq.faction, dmg, 'normal');
          }
        }
        if (sq.unitType !== 'archer' || sq.path.length === 0) {
          return;
        }
      }

      if (sq.path.length > 0) {
        const [nx, nz] = sq.path[0];
        const nextTile = this.grid[nx][nz];

        if (nextTile.structure && nextTile.owner !== sq.faction) {
          return;
        }
        const blocker = this.squads.find(
          (o) => o.alive && o.faction !== sq.faction && o.gx === nx && o.gz === nz,
        );
        if (blocker) return;

        const targetPos = gridToWorld(nx, nz);
        const dx = targetPos.x - sq.wx;
        const dz = targetPos.z - sq.wz;
        const dist = Math.hypot(dx, dz);
        const moveSpd = sq.speed * (sq.slowTimer > 0 ? 0.5 : 1) * TILE_SIZE * 0.55;

        if (dist > 0.01) {
          sq.mesh.rotation.y = Math.atan2(dx, dz);
        }

        if (dist <= moveSpd * dt) {
          sq.wx = targetPos.x;
          sq.wz = targetPos.z;
          sq.gx = nx;
          sq.gz = nz;
          sq.path.shift();
          sq.mesh.position.set(sq.wx, 0.17, sq.wz);

          if (nextTile.owner !== sq.faction && !nextTile.structure) {
            const wasMine = nextTile.owner === Faction.BLUE;
            this.setTileOwner(nx, nz, sq.faction, true);
            if (sq.faction === Faction.BLUE) {
              this.sound.playDrum();
              this.state.prestige += 4;
              if (!wasMine) {
                this.state.grain += 8;
                this.state.iron += 4;
                this.checkVictoryOrDefeat();
              }
            }
          } else if (sq.faction === Faction.BLUE) {
            this.sound.playDrum();
          }
        } else {
          sq.wx += (dx / dist) * moveSpd * dt;
          sq.wz += (dz / dist) * moveSpd * dt;
          const bob = Math.abs(Math.sin(now * 0.012)) * 0.09;
          sq.mesh.position.set(sq.wx, 0.17 + bob, sq.wz);
        }
      } else {
        sq.mesh.position.set(sq.wx, 0.17, sq.wz);
      }
    });
  }

  private spawnHitSparks(x: number, y: number, z: number, color: number, count: number): void {
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      this.worldGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 2 + Math.random() * 3.5,
        vz: (Math.random() - 0.5) * 4.5,
        gravity: 9.8,
        age: 0,
        maxAge: 0.42 + Math.random() * 0.2,
      });
    }
  }

  private spawnArrowVolley(sx: number, sz: number, tx: number, tz: number, colorHex: number): void {
    const geo = new THREE.BoxGeometry(0.06, 0.06, 0.45);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(geo, mat);
      const ox = (Math.random() - 0.5) * 0.5;
      const oz = (Math.random() - 0.5) * 0.5;
      m.position.set(sx + ox, 0.6, sz + oz);
      this.worldGroup.add(m);
      const flightTime = 0.28 + Math.random() * 0.14;
      const dx = tx - sx + (Math.random() - 0.5) * 0.6;
      const dz = tz - sz + (Math.random() - 0.5) * 0.6;
      this.particles.push({
        mesh: m,
        vx: dx / flightTime,
        vy: 3.5 + Math.random() * 1.5,
        vz: dz / flightTime,
        gravity: 22,
        orientToVel: true,
        age: 0,
        maxAge: flightTime,
      });
    }
  }

  private unleashStratagem(type: 'fire' | 'arrows', centerGx: number, centerGz: number): void {
    const cost = type === 'fire' ? 60 : 50;
    if (this.state.prestige < cost) {
      this.callbacks.onToast('聲望不足！攻城或佔領地格可獲得聲望');
      return;
    }
    if (this.state.tacticCooldowns[type] > 0) return;

    this.state.prestige -= cost;
    this.state.tacticCooldowns[type] = type === 'fire' ? 14 : 11;
    this.state.tacticsUsed++;

    const centerPos = gridToWorld(centerGx, centerGz);

    if (type === 'fire') {
      this.sound.playFireStorm();
      this.sound.playVolley(5);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
      this.callbacks.onToast('🔥 【赤壁火攻】漫天火箭降臨，焚盡敵軍！');

      const arrowGeo = new THREE.BoxGeometry(0.08, 0.08, 0.65);
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0xff5722 });
      for (let i = 0; i < 110; i++) {
        const m = new THREE.Mesh(arrowGeo, arrowMat);
        const rx = centerPos.x + (Math.random() - 0.5) * TILE_SIZE * 3.1;
        const rz = centerPos.z + (Math.random() - 0.5) * TILE_SIZE * 3.1;
        const startY = 12 + Math.random() * 9;
        m.position.set(rx - 2.5, startY, rz - 1.5);
        this.worldGroup.add(m);
        this.particles.push({
          mesh: m,
          vx: 3.5 + Math.random() * 1.2,
          vy: -17 - Math.random() * 6,
          vz: 2.1,
          gravity: 0,
          orientToVel: true,
          age: 0,
          maxAge: 0.72,
        });
      }

      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const gx = centerGx + dx;
          const gz = centerGz + dz;
          if (!inBounds(gx, gz)) continue;
          this.fireZones.push({ gx, gz, remaining: 4.5, tick: 0 });
        }
      }
    } else {
      this.sound.playVolley(8);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.32);
      this.callbacks.onToast('🏹 【萬箭齊發】飛矢如蝗，重創範圍敵軍！');

      const arrowGeo = new THREE.BoxGeometry(0.06, 0.06, 0.6);
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      for (let i = 0; i < 130; i++) {
        const m = new THREE.Mesh(arrowGeo, arrowMat);
        const rx = centerPos.x + (Math.random() - 0.5) * TILE_SIZE * 3.1;
        const rz = centerPos.z + (Math.random() - 0.5) * TILE_SIZE * 3.1;
        m.position.set(rx, 13 + Math.random() * 8, rz);
        this.worldGroup.add(m);
        this.particles.push({
          mesh: m,
          vx: (Math.random() - 0.5) * 1.5,
          vy: -22 - Math.random() * 5,
          vz: (Math.random() - 0.5) * 1.5,
          gravity: 0,
          orientToVel: true,
          age: 0,
          maxAge: 0.62,
        });
      }

      this.squads.forEach((sq) => {
        if (!sq.alive || sq.faction === Faction.BLUE) return;
        if (Math.abs(sq.gx - centerGx) <= 1 && Math.abs(sq.gz - centerGz) <= 1) {
          this.applyDamageToSquad(sq, 380, false, 'crit');
          sq.slowTimer = 4.0;
        }
      });
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const gx = centerGx + dx;
          const gz = centerGz + dz;
          if (inBounds(gx, gz) && this.grid[gx][gz].structure && this.grid[gx][gz].owner !== Faction.BLUE) {
            this.applyDamageToStructure(this.grid[gx][gz], Faction.BLUE, 260, 'crit');
          }
        }
      }
    }
  }

  private updateParticlesAndFire(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.worldGroup.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.orientToVel) {
        _lookTarget.set(
          p.mesh.position.x + p.vx,
          p.mesh.position.y + p.vy,
          p.mesh.position.z + p.vz,
        );
        p.mesh.lookAt(_lookTarget);
      }
    }

    for (let i = this.fireZones.length - 1; i >= 0; i--) {
      const fz = this.fireZones[i];
      fz.remaining -= dt;
      fz.tick += dt;

      if (Math.random() < dt * 9) {
        const pos = gridToWorld(fz.gx, fz.gz);
        const flame = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.28, 0.18),
          new THREE.MeshBasicMaterial({ color: Math.random() > 0.4 ? 0xf97316 : 0xfacc15 }),
        );
        flame.position.set(pos.x + (Math.random() - 0.5) * 1.4, 0.25, pos.z + (Math.random() - 0.5) * 1.4);
        this.worldGroup.add(flame);
        this.particles.push({
          mesh: flame,
          vx: (Math.random() - 0.5) * 0.6,
          vy: 1.8 + Math.random() * 1.5,
          vz: (Math.random() - 0.5) * 0.6,
          gravity: -0.5,
          age: 0,
          maxAge: 0.45,
        });
      }

      if (fz.tick >= 0.75) {
        fz.tick = 0;
        this.squads.forEach((sq) => {
          if (sq.alive && sq.faction !== Faction.BLUE && sq.gx === fz.gx && sq.gz === fz.gz) {
            this.applyDamageToSquad(sq, 125, false, 'burn');
          }
        });
        const t = this.grid[fz.gx][fz.gz];
        if (t.structure && t.owner !== Faction.BLUE) {
          this.applyDamageToStructure(t, Faction.BLUE, 95, 'burn');
        }
      }

      if (fz.remaining <= 0) {
        this.fireZones.splice(i, 1);
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.worldGroup.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mat.dispose();
        this.ripples.splice(i, 1);
        continue;
      }
      const prog = r.age / r.maxAge;
      const sc = 0.5 + prog * 2.1;
      r.mesh.scale.set(sc, sc, 1);
      r.mat.opacity = 0.9 * (1 - prog);
    }

    if (this.shakeIntensity > 0.005) {
      this.worldGroup.position.x = (Math.random() - 0.5) * this.shakeIntensity;
      this.worldGroup.position.y = (Math.random() - 0.5) * this.shakeIntensity * 0.6;
      this.worldGroup.position.z = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.05, dt);
    } else {
      this.shakeIntensity = 0;
      this.worldGroup.position.set(0, 0, 0);
    }
  }

  private updateEnemyAI(dt: number): void {
    const lvl = this.getActiveLevelConfig();

    this.aiTimer += dt;
    if (this.aiTimer < 3.2) return;
    this.aiTimer = 0;

    // Level 2 Wave Defense: direct all active enemy wave squads toward Blue Main Castle
    if (lvl?.objectiveType === 'survive_waves') {
      this.squads.forEach((sq) => {
        if (!sq.alive || sq.faction === Faction.BLUE || sq.path.length > 0) return;
        sq.path = this.findPath(sq.gx, sq.gz, 2, 13);
      });
      return;
    }

    const enemyMult = this.state.enemyStatMult;
    const maxPerFaction = lvl?.id === 5 ? 4 : 3;

    [Faction.PURPLE, Faction.YELLOW].forEach((faction) => {
      const myCastles: TileData[] = [];
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        for (let gz = 0; gz < GRID_SIZE; gz++) {
          const t = this.grid[gx][gz];
          if (t.owner === faction && t.structure && t.structure.type === 'castle') {
            myCastles.push(t);
          }
        }
      }
      if (myCastles.length === 0) return;

      const mySquads = this.squads.filter((s) => s.faction === faction);
      const aliveCount = mySquads.filter((s) => s.alive).length;

      if (aliveCount < Math.min(maxPerFaction, myCastles.length + 1)) {
        const dead = mySquads.find((s) => !s.alive);
        const spawnTile = myCastles[Math.floor(Math.random() * myCastles.length)];
        const types: UnitId[] =
          lvl?.id === 4 ? ['shield', 'shield', 'sword'] : ['shield', 'sword', 'archer'];
        if (dead) {
          dead.alive = true;
          dead.hp = dead.maxHp;
          dead.gx = spawnTile.gx;
          dead.gz = spawnTile.gz;
          const pos = gridToWorld(dead.gx, dead.gz);
          dead.wx = pos.x;
          dead.wz = pos.z;
          dead.path = [];
          dead.mesh.position.set(pos.x, 0.17, pos.z);
          dead.mesh.visible = true;
        } else if (mySquads.length < maxPerFaction) {
          this.createSquad(
            faction,
            types[mySquads.length % 3],
            spawnTile.gx,
            spawnTile.gz,
            false,
            enemyMult,
          );
        }
      }

      mySquads.forEach((sq) => {
        if (!sq.alive || sq.path.length > 0) return;
        const candidates: Array<{ gx: number; gz: number; score: number }> = [];
        for (let gx = 0; gx < GRID_SIZE; gx++) {
          for (let gz = 0; gz < GRID_SIZE; gz++) {
            const t = this.grid[gx][gz];
            if (t.terrain === 'river' || t.owner === faction) continue;
            const d = tileDistance(sq.gx, sq.gz, gx, gz);
            let score = 18 - d;
            if (t.owner === Faction.BLUE) score += 4;
            if (t.structure) score += 5;
            candidates.push({ gx, gz, score });
          }
        }
        if (candidates.length > 0) {
          candidates.sort((a, b) => b.score - a.score);
          const pick = candidates[Math.floor(Math.random() * Math.min(4, candidates.length))];
          sq.path = this.findPath(sq.gx, sq.gz, pick.gx, pick.gz);
        }
      });
    });
  }

  private updateCampaignTimersAndWaves(dt: number): void {
    const lvl = this.getActiveLevelConfig();
    if (!lvl) return;

    // Timed mission countdown
    if (this.state.timeRemaining !== null) {
      this.state.timeRemaining = Math.max(0, this.state.timeRemaining - dt);
      if (this.state.timeRemaining <= 0) {
        this.state.gameOver = true;
        this.state.victory = false;
        this.state.defeatReason = '限時已到，未能於時限內達成戰役目標！';
        this.state.elapsedSeconds = Math.round((Date.now() - this.state.startTime) / 1000);
        this.emitHud();
        return;
      }
    }

    // Wave defense spawner
    if (lvl.objectiveType === 'survive_waves' && lvl.waves) {
      if (this.state.waveCurrent < this.state.waveTotal) {
        this.state.waveCountdown -= dt;
        if (this.state.waveCountdown <= 0) {
          const waveSpec = lvl.waves[this.state.waveCurrent];
          this.state.waveCurrent++;
          const scaleMult = lvl.enemyStatMult * (1 + (this.state.waveCurrent - 1) * 0.14);

          waveSpec.squads.forEach((entry) => {
            const sq = this.createSquad(
              entry.faction,
              entry.unitType,
              entry.gx,
              entry.gz,
              false,
              scaleMult,
            );
            sq.path = this.findPath(entry.gx, entry.gz, 2, 13);
          });

          this.sound.playHorn();
          this.callbacks.onToast(
            `⚠️ 第 ${this.state.waveCurrent} / ${this.state.waveTotal} 波敵軍攻勢來襲！嚴守天藍主城！`,
          );

          const nextSpec = lvl.waves[this.state.waveCurrent];
          this.state.waveCountdown = nextSpec ? nextSpec.delaySeconds : 0;
          this.emitHud();
        }
      }
    }
  }

  private updateAutoMarch(dt: number): void {
    if (!this.state.autoMarch) return;
    this.autoMarchTimer += dt;
    if (this.autoMarchTimer < 1.6) return;
    this.autoMarchTimer = 0;

    const mySquads = this.squads.filter((s) => s.isPlayerUnit && s.alive && s.path.length === 0);
    mySquads.forEach((sq) => {
      if (this.findCombatTarget(sq)) return;
      let best: TileData | null = null;
      let bestScore = -999;
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        for (let gz = 0; gz < GRID_SIZE; gz++) {
          const t = this.grid[gx][gz];
          if (t.terrain === 'river' || t.owner === Faction.BLUE) continue;
          const d = tileDistance(sq.gx, sq.gz, gx, gz);
          let sc = 30 - d * 2;
          if (t.structure) sc += 12;
          if (t.owner !== Faction.NEUTRAL) sc += 4;
          if (sc > bestScore) {
            bestScore = sc;
            best = t;
          }
        }
      }
      if (best) {
        sq.path = this.findPath(sq.gx, sq.gz, best.gx, best.gz);
      }
    });
  }

  private updateResources(dt: number): void {
    this.resourceTimer += dt;
    if (this.resourceTimer < 2.2) return;
    this.resourceTimer = 0;

    let blueTiles = 0;
    let blueVillages = 0;
    let blueCastles = 0;

    for (let gx = 0; gx < GRID_SIZE; gx++) {
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        const t = this.grid[gx][gz];
        if (t.owner === Faction.BLUE) {
          blueTiles++;
          if (t.structure?.type === 'village') blueVillages++;
          if (t.structure?.type === 'castle') blueCastles++;
        }
      }
    }

    const grainGain = 14 + blueTiles * 1.2 + blueVillages * 18 + (this.state.buildings.farm - 1) * 35;
    const ironGain = 8 + blueTiles * 0.8 + blueVillages * 12 + blueCastles * 15;
    this.state.grain += Math.round(grainGain);
    this.state.iron += Math.round(ironGain);
    this.state.prestige += 2 + blueCastles * 2;
  }

  private getMapMetrics() {
    let blueCount = 0;
    let totalLand = 0;
    let enemyCastles = 0;
    let blueMainAlive = false;
    let blueVillages = 0;
    let targetCastlesCaptured = 0;
    let targetCastlesTotal = 0;

    for (let gx = 0; gx < GRID_SIZE; gx++) {
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        const t = this.grid[gx][gz];
        if (t.terrain !== 'river') {
          totalLand++;
          if (t.owner === Faction.BLUE) blueCount++;
        }
        if (t.structure?.type === 'village' && t.owner === Faction.BLUE) {
          blueVillages++;
        }
        if (t.structure && t.structure.type === 'castle') {
          if (t.owner === Faction.PURPLE || t.owner === Faction.YELLOW) enemyCastles++;
          if (t.owner === Faction.BLUE && t.structure.isMain) blueMainAlive = true;
          if (t.structure.isObjectiveTarget) {
            targetCastlesTotal++;
            if (t.owner === Faction.BLUE) targetCastlesCaptured++;
          }
        }
      }
    }

    const acres = Math.round((blueCount / Math.max(1, totalLand)) * 90000);
    return {
      acres,
      enemyCastles,
      blueMainAlive,
      blueVillages,
      targetCastlesCaptured,
      targetCastlesTotal,
    };
  }

  private triggerVictory(paintWholeMap: boolean): void {
    this.state.gameOver = true;
    this.state.victory = true;
    this.state.elapsedSeconds = Math.round((Date.now() - this.state.startTime) / 1000);
    if (paintWholeMap) {
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        for (let gz = 0; gz < GRID_SIZE; gz++) {
          if (this.grid[gx][gz].terrain !== 'river') {
            this.setTileOwner(gx, gz, Faction.BLUE, false);
          }
        }
      }
    }
    this.sound.playHorn();
    this.emitHud();
  }

  private checkVictoryOrDefeat(): void {
    if (this.state.gameOver) return;
    const m = this.getMapMetrics();

    if (!m.blueMainAlive) {
      this.state.gameOver = true;
      this.state.victory = false;
      this.state.defeatReason = '天藍主城不幸失守，勝敗乃兵家常事，整頓兵馬再戰沙盤！';
      this.state.elapsedSeconds = Math.round((Date.now() - this.state.startTime) / 1000);
      this.emitHud();
      return;
    }

    const lvl = this.getActiveLevelConfig();
    if (!lvl) {
      if (m.enemyCastles === 0) {
        this.triggerVictory(true);
      }
      return;
    }

    switch (lvl.objectiveType) {
      case 'capture_castles_timed':
        if (m.targetCastlesTotal > 0 && m.targetCastlesCaptured >= m.targetCastlesTotal) {
          this.triggerVictory(false);
        }
        break;
      case 'survive_waves': {
        const aliveEnemies = this.squads.some((s) => s.alive && s.faction !== Faction.BLUE);
        if (this.state.waveCurrent >= this.state.waveTotal && !aliveEnemies) {
          this.triggerVictory(false);
        }
        break;
      }
      case 'territory_and_castles_timed':
        if (m.enemyCastles === 0 && m.acres >= (lvl.targetAcres ?? 67500)) {
          this.triggerVictory(true);
        }
        break;
      case 'villages_and_kills':
        if (
          m.blueVillages >= (lvl.targetVillages ?? 5) &&
          this.enemyKills >= (lvl.targetKills ?? 10)
        ) {
          this.triggerVictory(false);
        }
        break;
      case 'grand_unification':
        if (m.enemyCastles === 0) {
          this.triggerVictory(true);
        }
        break;
    }
  }

  private getHitTile(clientX: number, clientY: number): TileData | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.tileMeshes, false);
    if (hits.length > 0) {
      const { gx, gz } = hits[0].object.userData as { gx: number; gz: number };
      return this.grid[gx]?.[gz] ?? null;
    }
    return null;
  }

  private updateReticles(): void {
    this.reticlePool.forEach((m) => {
      m.visible = false;
    });
    if (!this.hoveredTile) return;

    if (this.state.targetingMode) {
      const color = this.state.targetingMode === 'fire' ? 0xf97316 : 0xfacc15;
      let idx = 0;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const gx = this.hoveredTile.gx + dx;
          const gz = this.hoveredTile.gz + dz;
          if (!inBounds(gx, gz)) continue;
          const pos = gridToWorld(gx, gz);
          const m = this.reticlePool[idx++];
          if (!m) continue;
          (m.material as THREE.MeshBasicMaterial).color.setHex(color);
          (m.material as THREE.MeshBasicMaterial).opacity = 0.45;
          m.position.set(pos.x, 0.25, pos.z);
          m.visible = true;
        }
      }
    } else {
      const pos = gridToWorld(this.hoveredTile.gx, this.hoveredTile.gz);
      const m = this.reticlePool[0];
      (m.material as THREE.MeshBasicMaterial).color.setHex(
        this.hoveredTile.terrain === 'river' ? 0xef4444 : 0x38bdf8,
      );
      (m.material as THREE.MeshBasicMaterial).opacity = 0.35;
      m.position.set(pos.x, 0.24, pos.z);
      m.visible = true;
    }
  }

  private spawnDamageFloat(
    wx: number,
    wy: number,
    wz: number,
    text: string,
    type: 'normal' | 'crit' | 'heal' | 'burn' | 'capture',
  ): void {
    const el = document.createElement('div');
    el.className = `dmg-float ${type}`;
    el.textContent = text;
    el.dataset.wx = String(wx);
    el.dataset.wy = String(wy);
    el.dataset.wz = String(wz);
    this.overlayLayer.appendChild(el);
    this.positionProjectedEl(el, wx, wy, wz);
    window.setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 920);
  }

  private positionProjectedEl(el: HTMLElement, wx: number, wy: number, wz: number): void {
    _projVec.set(wx, wy, wz);
    _projVec.project(this.camera);
    if (_projVec.z > 1) {
      el.style.opacity = '0';
      return;
    }
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const x = (_projVec.x * 0.5 + 0.5) * w;
    const y = (-_projVec.y * 0.5 + 0.5) * h;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.opacity = '1';
  }

  private getBadgeColors(faction: Faction): { badgeBorder: string; badgeText: string; fillGrad: string } {
    switch (faction) {
      case Faction.BLUE:
        return {
          badgeBorder: '#38bdf8',
          badgeText: '#bae6fd',
          fillGrad: 'linear-gradient(90deg, #0284c7, #38bdf8)',
        };
      case Faction.PURPLE:
        return {
          badgeBorder: '#a855f7',
          badgeText: '#e9d5ff',
          fillGrad: 'linear-gradient(90deg, #7e22ce, #c084fc)',
        };
      case Faction.YELLOW:
        return {
          badgeBorder: '#facc15',
          badgeText: '#fef08a',
          fillGrad: 'linear-gradient(90deg, #ca8a04, #facc15)',
        };
      default:
        return {
          badgeBorder: '#94a3b8',
          badgeText: '#e2e8f0',
          fillGrad: 'linear-gradient(90deg, #475569, #94a3b8)',
        };
    }
  }

  private updateWorldOverlays(): void {
    this.squads.forEach((sq) => {
      if (!sq.alive) {
        sq.hudEl.style.display = 'none';
        return;
      }
      sq.hudEl.style.display = 'flex';
      const badge = sq.hudEl.querySelector('.unit-badge') as HTMLElement;
      const fill = sq.hudEl.querySelector('.hp-fill') as HTMLElement;
      const cfg = UNIT_CONFIG[sq.unitType];
      const genTag =
        sq.isPlayerUnit &&
        ((sq.unitType === 'shield' && this.state.generals.iron_wall) ||
          (sq.unitType === 'sword' && this.state.generals.war_saint) ||
          (sq.unitType === 'archer' && this.state.generals.wolong))
          ? '⭐'
          : '';

      const palette = this.getBadgeColors(sq.faction);
      badge.style.borderColor = palette.badgeBorder;
      badge.style.color = palette.badgeText;
      badge.textContent = `${genTag}${cfg.icon}${cfg.name}`;
      fill.style.background = palette.fillGrad;
      fill.style.width = `${Math.max(0, (sq.hp / sq.maxHp) * 100)}%`;

      this.positionProjectedEl(sq.hudEl, sq.wx, 1.2, sq.wz);
    });

    for (let gx = 0; gx < GRID_SIZE; gx++) {
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        const t = this.grid[gx][gz];
        if (!t.structure) continue;
        const st = t.structure;
        const showBar = st.type === 'castle' || st.hp < st.maxHp;
        if (!showBar) {
          st.hudEl.style.display = 'none';
          continue;
        }
        st.hudEl.style.display = 'flex';
        const badge = st.hudEl.querySelector('.unit-badge') as HTMLElement;
        const fill = st.hudEl.querySelector('.hp-fill') as HTMLElement;
        const palette = this.getBadgeColors(t.owner);
        badge.style.borderColor = palette.badgeBorder;
        badge.style.color = palette.badgeText;
        badge.textContent = st.type === 'castle' ? `🏯${st.name}` : `🏘️${st.name}`;
        fill.style.background = palette.fillGrad;
        fill.style.width = `${Math.max(0, (st.hp / st.maxHp) * 100)}%`;

        const pos = gridToWorld(gx, gz);
        this.positionProjectedEl(st.hudEl, pos.x, st.type === 'castle' ? 2.28 : 1.32, pos.z);
      }
    }

    const floats = this.overlayLayer.querySelectorAll<HTMLElement>('.dmg-float');
    floats.forEach((el) => {
      this.positionProjectedEl(
        el,
        Number(el.dataset.wx || 0),
        Number(el.dataset.wy || 0),
        Number(el.dataset.wz || 0),
      );
    });
  }

  private emitHud(): void {
    const m = this.getMapMetrics();
    const acres =
      this.state.gameOver && this.state.victory && m.enemyCastles === 0
        ? 90000
        : m.acres;

    const lvl = this.getActiveLevelConfig();
    let objectiveTitle = '自由沙盤・一統九萬畝';
    let objectiveProgressText = `敵城剩餘 ${m.enemyCastles} 座`;
    let objectivePct = Math.round(((4 - m.enemyCastles) / 4) * 100);

    if (lvl) {
      objectiveTitle = lvl.title;
      switch (lvl.objectiveType) {
        case 'capture_castles_timed':
          objectiveProgressText = `奪取渡口要塞 ${m.targetCastlesCaptured} / ${m.targetCastlesTotal} 座`;
          objectivePct = Math.round(
            (m.targetCastlesCaptured / Math.max(1, m.targetCastlesTotal)) * 100,
          );
          break;
        case 'survive_waves': {
          const aliveEnemies = this.squads.filter(
            (s) => s.alive && s.faction !== Faction.BLUE,
          ).length;
          objectiveProgressText = `抵禦波次 ${this.state.waveCurrent} / ${this.state.waveTotal}${
            aliveEnemies > 0 ? `（場上敵軍 ${aliveEnemies} 隊）` : ''
          }`;
          objectivePct = Math.round(
            (this.state.waveCurrent / Math.max(1, this.state.waveTotal)) * 100,
          );
          break;
        }
        case 'territory_and_castles_timed': {
          const targetA = lvl.targetAcres ?? 67500;
          objectiveProgressText = `剩餘敵城 ${m.enemyCastles} 座 · 版圖 ${acres.toLocaleString()} / ${targetA.toLocaleString()} 畝`;
          objectivePct = Math.min(100, Math.round((acres / targetA) * 100));
          break;
        }
        case 'villages_and_kills': {
          const tv = lvl.targetVillages ?? 5;
          const tk = lvl.targetKills ?? 10;
          objectiveProgressText = `資源村落 ${m.blueVillages}/${tv} 座 · 殲敵 ${this.enemyKills}/${tk} 隊`;
          objectivePct = Math.min(
            100,
            Math.round(((Math.min(m.blueVillages, tv) / tv + Math.min(this.enemyKills, tk) / tk) / 2) * 100),
          );
          break;
        }
        case 'grand_unification': {
          const totalC = Math.max(1, lvl.castles.filter((c) => c.owner !== Faction.BLUE).length);
          const capturedC = totalC - m.enemyCastles;
          objectiveProgressText = `攻克敵方城池 ${capturedC} / ${totalC} 座`;
          objectivePct = Math.round((capturedC / totalC) * 100);
          break;
        }
      }
    }

    const squadHpPct: Record<UnitId, number> = { shield: 0, sword: 0, archer: 0 };
    (['shield', 'sword', 'archer'] as UnitId[]).forEach((uId) => {
      const sq = this.squads.find((s) => s.isPlayerUnit && s.unitType === uId);
      squadHpPct[uId] = sq && sq.alive ? Math.round((sq.hp / sq.maxHp) * 100) : 0;
    });

    this.callbacks.onHudUpdate({
      mode: this.state.mode,
      campaignLevelId: this.state.campaignLevelId,
      timeRemaining: this.state.timeRemaining,
      waveCurrent: this.state.waveCurrent,
      waveTotal: this.state.waveTotal,
      waveCountdown: this.state.waveCountdown,
      objectiveTitle,
      objectiveProgressText,
      objectivePct,
      defeatReason: this.state.defeatReason,
      grain: this.state.grain,
      iron: this.state.iron,
      prestige: this.state.prestige,
      acres,
      enemyCastles: m.enemyCastles,
      speedMult: this.state.speedMult,
      selectedUnitId: this.state.selectedUnitId,
      targetingMode: this.state.targetingMode,
      autoMarch: this.state.autoMarch,
      gameOver: this.state.gameOver,
      victory: this.state.victory,
      battlesWon: this.state.battlesWon,
      tacticsUsed: this.state.tacticsUsed,
      elapsedSeconds: this.state.elapsedSeconds,
      tacticCooldowns: { ...this.state.tacticCooldowns },
      buildings: { ...this.state.buildings },
      units: {
        shield: { ...this.state.units.shield },
        sword: { ...this.state.units.sword },
        archer: { ...this.state.units.archer },
      },
      generals: { ...this.state.generals },
      squadHpPct,
    });
  }

  /* ==========================================================================
   * Public Actions invoked from React HUD
   * ========================================================================== */
  public selectUnit(unitId: UnitId): void {
    this.sound.unlock();
    this.sound.playUiClick();
    this.state.selectedUnitId = unitId;
    this.emitHud();
  }

  public upgradeUnit(unitId: UnitId, type: UpgradeType): void {
    this.sound.unlock();
    const cost = getUpgradeCost(this.state, unitId, type);
    if (this.state.grain < cost.grain || this.state.iron < cost.iron) return;

    this.state.grain -= cost.grain;
    this.state.iron -= cost.iron;
    this.state.units[unitId][type]++;
    this.syncPlayerSquadStats();
    this.sound.playUiClick();

    if (type === 'wLv' && this.state.units[unitId].wLv === 2) {
      this.callbacks.onToast(
        `✨ ${UNIT_CONFIG[unitId].name} 武器淬火達 Lv.2，3D 兵器散發金色強化光芒！`,
      );
    }
    this.emitHud();
  }

  public recruitGeneral(generalId: GeneralId): void {
    this.sound.unlock();
    const g = GENERAL_CONFIG.find((item) => item.id === generalId);
    if (!g || this.state.generals[generalId]) return;
    if (this.state.grain < g.grainCost || this.state.prestige < g.prestigeCost) return;

    this.state.grain -= g.grainCost;
    this.state.prestige -= g.prestigeCost;
    this.state.generals[generalId] = true;
    this.syncPlayerSquadStats();
    this.sound.playHorn();
    this.callbacks.onToast(
      `🎖️ 成功招募【${g.name}】！啟動「${g.auraName}」，戰馬與金色將旗已降臨沙盤！`,
    );
    this.emitHud();
  }

  public upgradeBuilding(buildingId: BuildingId): void {
    this.sound.unlock();
    const cfg = BUILDING_CONFIG.find((b) => b.id === buildingId);
    if (!cfg) return;
    const lv = this.state.buildings[buildingId];
    const cost = getBuildingUpgradeCost(cfg, lv);
    if (this.state.grain < cost.grain || this.state.iron < cost.iron) return;

    this.state.grain -= cost.grain;
    this.state.iron -= cost.iron;
    this.state.buildings[buildingId]++;
    this.syncPlayerSquadStats();
    this.sound.playUiClick();
    this.callbacks.onToast(`🏯 主城【${cfg.name}】升級至 Lv.${this.state.buildings[buildingId]}！`);
    this.emitHud();
  }

  public setTargetingMode(mode: TargetingMode): void {
    this.sound.unlock();
    this.sound.playUiClick();
    this.state.targetingMode = this.state.targetingMode === mode ? null : mode;
    this.updateReticles();
    this.emitHud();
  }

  public cancelTargeting(): void {
    this.state.targetingMode = null;
    this.updateReticles();
    this.emitHud();
  }

  public toggleSpeed(): void {
    this.sound.unlock();
    this.sound.playUiClick();
    this.state.speedMult = this.state.speedMult === 1 ? 2 : 1;
    this.emitHud();
  }

  public toggleSound(): boolean {
    const on = this.sound.toggle();
    return on;
  }

  public toggleAutoMarch(): void {
    this.sound.unlock();
    this.sound.playUiClick();
    this.state.autoMarch = !this.state.autoMarch;
    this.callbacks.onToast(
      this.state.autoMarch ? '⚔️ 三軍進入自動擴張模式！' : '已切換為手動指揮模式',
    );
    this.emitHud();
  }

  public reinforceAll(): void {
    this.sound.unlock();
    const costGrain = 60;
    const needsHeal = this.squads.some(
      (sq) => sq.isPlayerUnit && (!sq.alive || sq.hp < sq.maxHp),
    );
    if (!needsHeal) {
      this.callbacks.onToast('三軍士氣飽滿、兵員齊整，無需徵兵！');
      return;
    }

    if (this.state.grain >= costGrain) {
      this.state.grain -= costGrain;
    } else {
      this.state.grain = 0;
    }

    const castlePos = gridToWorld(2, 13);
    this.squads.forEach((sq) => {
      if (!sq.isPlayerUnit) return;
      if (!sq.alive) {
        sq.alive = true;
        sq.gx = 2;
        sq.gz = 13;
        sq.wx = castlePos.x;
        sq.wz = castlePos.z;
        sq.path = [];
        sq.mesh.position.set(sq.wx, 0.17, sq.wz);
        sq.mesh.visible = true;
      }
      sq.hp = sq.maxHp;
      this.spawnDamageFloat(sq.wx, 1.4, sq.wz, '兵力補滿!', 'heal');
    });

    this.sound.playDrum();
    this.callbacks.onToast('🛡️ 一鍵徵兵完成，全軍兵力已恢復至 100%！');
    this.emitHud();
  }

  /* ==========================================================================
   * Pointer, Resize, Context Loss & Animation Loop
   * ========================================================================== */
  private handlePointerDown(e: PointerEvent): void {
    this.sound.unlock();
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  }

  private handlePointerMove(e: PointerEvent): void {
    const now = performance.now();
    if (now - this.lastRaycastMove < 35) return;
    this.lastRaycastMove = now;
    this.hoveredTile = this.getHitTile(e.clientX, e.clientY);
    this.updateReticles();
  }

  private handleContextMenu(e: MouseEvent): void {
    if (this.state.targetingMode) {
      e.preventDefault();
      this.cancelTargeting();
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (e.button !== 0 || this.state.gameOver) return;
    const moveDist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y,
    );
    if (moveDist > 6) return;

    const tile = this.getHitTile(e.clientX, e.clientY);
    if (!tile) return;

    if (this.state.targetingMode) {
      this.unleashStratagem(this.state.targetingMode, tile.gx, tile.gz);
      this.state.targetingMode = null;
      this.updateReticles();
      this.emitHud();
      return;
    }

    const clickedMySquad = this.squads.find(
      (s) => s.isPlayerUnit && s.alive && s.gx === tile.gx && s.gz === tile.gz,
    );
    if (clickedMySquad && clickedMySquad.unitType !== this.state.selectedUnitId) {
      this.state.selectedUnitId = clickedMySquad.unitType;
      this.sound.playUiClick();
      this.callbacks.onToast(
        `已選取【${UNIT_CONFIG[clickedMySquad.unitType].name}】軍團，請點擊目標地格出征！`,
      );
      this.emitHud();
      return;
    }

    if (tile.terrain === 'river') {
      this.callbacks.onToast('🌊 河流湍急無法直接渡過，請從木橋繞行！');
      return;
    }

    const sq = this.squads.find(
      (s) => s.isPlayerUnit && s.unitType === this.state.selectedUnitId,
    );
    if (!sq || !sq.alive) {
      this.callbacks.onToast(
        '該兵種部隊重傷休整中，請點擊「一鍵徵兵補滿」或切換其他兵種！',
      );
      return;
    }

    const path = this.findPath(sq.gx, sq.gz, tile.gx, tile.gz);
    if (path.length > 0) {
      sq.path = path;
      this.sound.playDrum();
      this.spawnTerritoryRipple(tile.gx, tile.gz, Faction.BLUE);
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  }

  private handleContextLost(e: Event): void {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.callbacks.onContextLost(true);
  }

  private handleContextRestored(): void {
    this.callbacks.onContextLost(false);
    this.startLoop();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  /** 給暫停功能判斷：戰役結束後不能暫停 */
  public isFinished(): boolean {
    return this.state.gameOver;
  }

  private tick = (now = performance.now()): void => {
    if (this.disposed) return;

    const rawDt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = rawDt * (this.state.gameOver ? 0.25 : this.state.speedMult);

    this.controls.update();

    // 暫停中只畫面（鏡頭仍可轉動），不推進戰局
    const paused = gamePause.isPaused();
    if (!this.state.gameOver && !paused) {
      if (this.state.tacticCooldowns.fire > 0) {
        this.state.tacticCooldowns.fire = Math.max(0, this.state.tacticCooldowns.fire - dt);
      }
      if (this.state.tacticCooldowns.arrows > 0) {
        this.state.tacticCooldowns.arrows = Math.max(0, this.state.tacticCooldowns.arrows - dt);
      }

      this.updateSquads(dt, now);
      this.updateCampaignTimersAndWaves(dt);
      this.updateEnemyAI(dt);
      this.updateAutoMarch(dt);
      this.updateResources(dt);
    }

    if (!paused) this.updateParticlesAndFire(rawDt);

    // Subtle waving flags on castles & villages
    const wave = Math.sin(now * 0.005) * 0.08;
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        const flagMesh = this.grid[gx]?.[gz]?.structure?.mesh.userData.flagMesh as
          | THREE.Mesh
          | undefined;
        if (flagMesh) {
          flagMesh.rotation.y = wave;
        }
      }
    }

    this.hudRefreshAcc += rawDt;
    if (this.hudRefreshAcc >= 0.35) {
      this.hudRefreshAcc = 0;
      this.emitHud();
    }

    this.updateWorldOverlays();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private startLoop(): void {
    this.lastTime = performance.now();
    if (this.isSoftwareGl) {
      this.tick(performance.now());
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.boundResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.boundPointerDown);
    dom.removeEventListener('pointermove', this.boundPointerMove);
    dom.removeEventListener('pointerup', this.boundPointerUp);
    dom.removeEventListener('contextmenu', this.boundContextMenu);
    dom.removeEventListener('webglcontextlost', this.boundContextLost);
    dom.removeEventListener('webglcontextrestored', this.boundContextRestored);

    this.sound.dispose();
    this.controls.dispose();
    this.envTexture?.dispose();
    this.tileGeo.dispose();
    this.overlayGeo.dispose();
    this.borderEdgeGeo.dispose();
    this.grassMats.forEach((m) => m.dispose());
    this.riverMat.dispose();
    this.bridgeMat.dispose();
    this.renderer.dispose();

    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
