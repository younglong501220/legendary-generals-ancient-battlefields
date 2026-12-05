export const GRID_SIZE = 16;
export const TILE_SIZE = 2.0;
export const HALF_OFFSET = ((GRID_SIZE - 1) * TILE_SIZE) / 2;

export enum Faction {
  NEUTRAL = 'neutral',
  BLUE = 'blue',
  PURPLE = 'purple',
  YELLOW = 'yellow',
}

export type UnitId = 'shield' | 'sword' | 'archer';
export type GeneralId = 'iron_wall' | 'war_saint' | 'wolong';
export type BuildingId = 'farm' | 'smith' | 'barracks';
export type TargetingMode = 'fire' | 'arrows' | null;
export type UpgradeType = 'lv' | 'wLv' | 'aLv';

export const FACTION_COLORS: Record<Faction, number> = {
  [Faction.NEUTRAL]: 0x64748b,
  [Faction.BLUE]: 0x38bdf8,
  [Faction.PURPLE]: 0x9333ea,
  [Faction.YELLOW]: 0xeab308,
};

export interface UnitConfigItem {
  id: UnitId;
  name: string;
  role: string;
  icon: string;
  weaponName: string;
  armorName: string;
  baseHp: number;
  baseAtk: number;
  range: number;
  speed: number;
  cooldown: number;
  counters: UnitId;
  counterLabel: string;
}

export const UNIT_CONFIG: Record<UnitId, UnitConfigItem> = {
  shield: {
    id: 'shield',
    name: '刀盾兵',
    role: '前排坦克・抗箭',
    icon: '🛡️',
    weaponName: '環首刀盾',
    armorName: '玄鐵札甲',
    baseHp: 900,
    baseAtk: 95,
    range: 1,
    speed: 2.3,
    cooldown: 1.05,
    counters: 'archer',
    counterLabel: '克連弩',
  },
  sword: {
    id: 'sword',
    name: '長劍兵',
    role: '近戰主力・破盾',
    icon: '⚔️',
    weaponName: '八面漢劍',
    armorName: '魚鱗重鎧',
    baseHp: 620,
    baseAtk: 165,
    range: 1,
    speed: 2.75,
    cooldown: 0.9,
    counters: 'shield',
    counterLabel: '克刀盾',
  },
  archer: {
    id: 'archer',
    name: '連弩兵',
    role: '遠程輸出・箭雨',
    icon: '🏹',
    weaponName: '漢式連弩',
    armorName: '赤幘皮甲',
    baseHp: 460,
    baseAtk: 135,
    range: 2,
    speed: 2.55,
    cooldown: 0.85,
    counters: 'sword',
    counterLabel: '克長劍',
  },
};

export interface GeneralConfigItem {
  id: GeneralId;
  name: string;
  unitId: UnitId;
  auraName: string;
  auraDesc: string;
  grainCost: number;
  prestigeCost: number;
  color: number;
}

export const GENERAL_CONFIG: GeneralConfigItem[] = [
  {
    id: 'iron_wall',
    name: '鐵壁名將',
    unitId: 'shield',
    auraName: '玄武重甲陣',
    auraDesc: '藍色龜甲光環，全隊減傷 40%',
    grainCost: 220,
    prestigeCost: 60,
    color: 0x38bdf8,
  },
  {
    id: 'war_saint',
    name: '武聖名將',
    unitId: 'sword',
    auraName: '鋒矢突擊陣',
    auraDesc: '紅色箭頭光環，衝鋒傷害 +60%',
    grainCost: 260,
    prestigeCost: 80,
    color: 0xef4444,
  },
  {
    id: 'wolong',
    name: '臥龍軍師',
    unitId: 'archer',
    auraName: '八卦連弩陣',
    auraDesc: '金色八卦光環，射程擴增為 3 格',
    grainCost: 280,
    prestigeCost: 100,
    color: 0xfbbf24,
  },
];

export interface BuildingConfigItem {
  id: BuildingId;
  name: string;
  icon: string;
  desc: string;
  baseGrain: number;
  baseIron: number;
}

export const BUILDING_CONFIG: BuildingConfigItem[] = [
  {
    id: 'farm',
    name: '農田',
    icon: '🌾',
    desc: '提升糧草產量 (+35/跳)',
    baseGrain: 120,
    baseIron: 40,
  },
  {
    id: 'smith',
    name: '鐵匠鋪',
    icon: '⚒️',
    desc: '降低裝備升級消耗 (-8%/級)',
    baseGrain: 90,
    baseIron: 100,
  },
  {
    id: 'barracks',
    name: '兵營',
    icon: '⛺',
    desc: '加快行軍速度與生命 (+10%)',
    baseGrain: 130,
    baseIron: 80,
  },
];

export interface UnitLevelState {
  lv: number;
  wLv: number;
  aLv: number;
}

export type GameMode = 'skirmish' | 'campaign';

export type CampaignObjectiveType =
  | 'capture_castles_timed'
  | 'survive_waves'
  | 'territory_and_castles_timed'
  | 'villages_and_kills'
  | 'grand_unification';

export interface CampaignCastleDef {
  gx: number;
  gz: number;
  owner: Faction;
  isMain: boolean;
  name: string;
  maxHp: number;
  isObjectiveTarget?: boolean;
}

export interface CampaignWaveSpec {
  wave: number;
  delaySeconds: number;
  squads: Array<{ faction: Faction; unitType: UnitId; gx: number; gz: number }>;
}

export interface CampaignLevelConfig {
  id: number;
  title: string;
  subtitle: string;
  ruleTag: string;
  objectiveType: CampaignObjectiveType;
  briefing: string;
  requirementText: string;
  timeLimitSeconds: number | null;
  targetCastlesCount?: number;
  targetAcres?: number;
  targetVillages?: number;
  targetKills?: number;
  enemyStatMult: number;
  startResources: { grain: number; iron: number; prestige: number };
  castles: CampaignCastleDef[];
  preOwnedVillages?: Array<{ key: string; owner: Faction }>;
  waves?: CampaignWaveSpec[];
}

export const CAMPAIGN_LEVELS: CampaignLevelConfig[] = [
  {
    id: 1,
    title: '第一關・渡河破橋',
    subtitle: '搶灘強渡・限時奪城',
    ruleTag: '限時 120 秒',
    objectiveType: 'capture_castles_timed',
    briefing:
      '敵軍於河岸對面築起兩座前線堡壘封鎖渡口。率領三軍經由木橋強渡，在敵軍援兵抵達前搶下指定要塞！',
    requirementText: '於 120 秒內佔領「中原古城」與「南陽關隘」（2 座城池）',
    timeLimitSeconds: 120,
    targetCastlesCount: 2,
    enemyStatMult: 0.9,
    startResources: { grain: 520, iron: 320, prestige: 160 },
    castles: [
      { gx: 2, gz: 13, owner: Faction.BLUE, isMain: true, name: '天藍主城', maxHp: 2600 },
      { gx: 6, gz: 9, owner: Faction.PURPLE, isMain: false, name: '中原古城', maxHp: 1150, isObjectiveTarget: true },
      { gx: 13, gz: 6, owner: Faction.YELLOW, isMain: false, name: '南陽關隘', maxHp: 1250, isObjectiveTarget: true },
      { gx: 3, gz: 1, owner: Faction.PURPLE, isMain: true, name: '北幽主城', maxHp: 2200 },
    ],
  },
  {
    id: 2,
    title: '第二關・孤城血戰',
    subtitle: '四波強襲・死守天藍',
    ruleTag: '4 波攻城防禦',
    objectiveType: 'survive_waves',
    briefing:
      '紫黃聯軍集結重兵發動四波強度遞增的圍城總攻！善用刀盾坦線、連弩箭雨與軍師火攻計策，堅守天藍主城並全殲來犯之敵。',
    requirementText: '守住天藍主城並擊退全部 4 波強度遞增的敵軍攻勢',
    timeLimitSeconds: null,
    enemyStatMult: 0.95,
    startResources: { grain: 580, iron: 360, prestige: 220 },
    castles: [
      { gx: 2, gz: 13, owner: Faction.BLUE, isMain: true, name: '天藍主城', maxHp: 3200 },
      { gx: 6, gz: 9, owner: Faction.BLUE, isMain: false, name: '前哨衛城', maxHp: 1400 },
    ],
    waves: [
      {
        wave: 1,
        delaySeconds: 3,
        squads: [
          { faction: Faction.PURPLE, unitType: 'sword', gx: 3, gz: 1 },
          { faction: Faction.YELLOW, unitType: 'archer', gx: 12, gz: 12 },
        ],
      },
      {
        wave: 2,
        delaySeconds: 26,
        squads: [
          { faction: Faction.PURPLE, unitType: 'shield', gx: 3, gz: 1 },
          { faction: Faction.PURPLE, unitType: 'archer', gx: 10, gz: 2 },
          { faction: Faction.YELLOW, unitType: 'sword', gx: 13, gz: 12 },
        ],
      },
      {
        wave: 3,
        delaySeconds: 30,
        squads: [
          { faction: Faction.PURPLE, unitType: 'shield', gx: 2, gz: 1 },
          { faction: Faction.PURPLE, unitType: 'sword', gx: 11, gz: 2 },
          { faction: Faction.YELLOW, unitType: 'sword', gx: 13, gz: 6 },
          { faction: Faction.YELLOW, unitType: 'archer', gx: 13, gz: 13 },
        ],
      },
      {
        wave: 4,
        delaySeconds: 34,
        squads: [
          { faction: Faction.PURPLE, unitType: 'shield', gx: 2, gz: 1 },
          { faction: Faction.PURPLE, unitType: 'sword', gx: 4, gz: 2 },
          { faction: Faction.PURPLE, unitType: 'archer', gx: 11, gz: 2 },
          { faction: Faction.YELLOW, unitType: 'shield', gx: 13, gz: 6 },
          { faction: Faction.YELLOW, unitType: 'sword', gx: 13, gz: 12 },
        ],
      },
    ],
  },
  {
    id: 3,
    title: '第三關・九萬畝閃擊',
    subtitle: '開疆拓土・疾風擴張',
    ruleTag: '限時 180 秒',
    objectiveType: 'territory_and_castles_timed',
    briefing:
      '敵方三座主城彼此呼應，但兵力分散。把握黃金三分鐘，同步奪取全部敵城並將我方領地版圖推進至 67,500 畝以上！',
    requirementText: '於 180 秒內拔除全部 3 座敵城且版圖達 67,500 畝（75%）',
    timeLimitSeconds: 180,
    targetAcres: 67500,
    enemyStatMult: 1.0,
    startResources: { grain: 640, iron: 420, prestige: 220 },
    castles: [
      { gx: 2, gz: 13, owner: Faction.BLUE, isMain: true, name: '天藍主城', maxHp: 2600 },
      { gx: 3, gz: 1, owner: Faction.PURPLE, isMain: true, name: '北幽主城', maxHp: 1900 },
      { gx: 13, gz: 6, owner: Faction.YELLOW, isMain: false, name: '南陽關隘', maxHp: 1350 },
      { gx: 13, gz: 13, owner: Faction.YELLOW, isMain: true, name: '南陽主城', maxHp: 1900 },
    ],
  },
  {
    id: 4,
    title: '第四關・火燒連營',
    subtitle: '斷糧焚營・村落爭奪',
    ruleTag: '奪 5 村 + 殲 10 隊',
    objectiveType: 'villages_and_kills',
    briefing:
      '敵軍搶佔全圖資源村落並依托重甲陣守備。優先鍛造長劍破盾並施展「赤壁火攻」焚毀連營，奪回 5 座村落並殲滅 10 支敵軍部隊！',
    requirementText: '控制至少 5 座資源村落，並累計殲滅 10 支敵軍部隊',
    timeLimitSeconds: null,
    targetVillages: 5,
    targetKills: 10,
    enemyStatMult: 1.1,
    startResources: { grain: 560, iron: 440, prestige: 260 },
    castles: [
      { gx: 2, gz: 13, owner: Faction.BLUE, isMain: true, name: '天藍主城', maxHp: 2600 },
      { gx: 3, gz: 1, owner: Faction.PURPLE, isMain: true, name: '北幽主城', maxHp: 2300 },
      { gx: 11, gz: 2, owner: Faction.PURPLE, isMain: false, name: '北幽重鎮', maxHp: 1500 },
      { gx: 13, gz: 13, owner: Faction.YELLOW, isMain: true, name: '南陽主城', maxHp: 2300 },
      { gx: 13, gz: 6, owner: Faction.YELLOW, isMain: false, name: '南陽關隘', maxHp: 1500 },
    ],
    preOwnedVillages: [
      { key: '4,11', owner: Faction.YELLOW },
      { key: '1,5', owner: Faction.PURPLE },
      { key: '7,3', owner: Faction.PURPLE },
      { key: '11,9', owner: Faction.YELLOW },
      { key: '14,9', owner: Faction.YELLOW },
      { key: '4,4', owner: Faction.PURPLE },
    ],
  },
  {
    id: 5,
    title: '第五關・天下一統',
    subtitle: '雙雄決戰・九萬畝終章',
    ruleTag: '限時 240 秒・精銳強敵',
    objectiveType: 'grand_unification',
    briefing:
      '終局之戰！紫幽與南陽雙雄強化精銳傾巢而出，五座重鎮嚴陣以待。請調遣名將陣法、升級神兵利器，於 240 秒內一統九萬畝江山！',
    requirementText: '於 240 秒內攻克全數 5 座敵方城池，且天藍主城不失',
    timeLimitSeconds: 240,
    enemyStatMult: 1.25,
    startResources: { grain: 720, iron: 480, prestige: 280 },
    castles: [
      { gx: 2, gz: 13, owner: Faction.BLUE, isMain: true, name: '天藍主城', maxHp: 2800 },
      { gx: 3, gz: 1, owner: Faction.PURPLE, isMain: true, name: '北幽主城', maxHp: 2500 },
      { gx: 11, gz: 2, owner: Faction.PURPLE, isMain: false, name: '北幽重鎮', maxHp: 1700 },
      { gx: 13, gz: 13, owner: Faction.YELLOW, isMain: true, name: '南陽主城', maxHp: 2500 },
      { gx: 13, gz: 6, owner: Faction.YELLOW, isMain: false, name: '南陽關隘', maxHp: 1700 },
      { gx: 6, gz: 9, owner: Faction.PURPLE, isMain: false, name: '中原虎牢', maxHp: 1500 },
    ],
  },
];

export interface GameStateData {
  mode: GameMode;
  campaignLevelId: number | null;
  timeRemaining: number | null;
  waveCurrent: number;
  waveTotal: number;
  waveCountdown: number;
  enemyStatMult: number;
  defeatReason: string | null;
  grain: number;
  iron: number;
  prestige: number;
  speedMult: 1 | 2;
  selectedUnitId: UnitId;
  targetingMode: TargetingMode;
  autoMarch: boolean;
  gameOver: boolean;
  victory: boolean;
  battlesWon: number;
  tacticsUsed: number;
  startTime: number;
  elapsedSeconds: number;
  tacticCooldowns: { fire: number; arrows: number };
  buildings: Record<BuildingId, number>;
  units: Record<UnitId, UnitLevelState>;
  generals: Record<GeneralId, boolean>;
}

export interface HudSnapshot {
  mode: GameMode;
  campaignLevelId: number | null;
  timeRemaining: number | null;
  waveCurrent: number;
  waveTotal: number;
  waveCountdown: number;
  objectiveTitle: string;
  objectiveProgressText: string;
  objectivePct: number;
  defeatReason: string | null;
  grain: number;
  iron: number;
  prestige: number;
  acres: number;
  enemyCastles: number;
  speedMult: 1 | 2;
  selectedUnitId: UnitId;
  targetingMode: TargetingMode;
  autoMarch: boolean;
  gameOver: boolean;
  victory: boolean;
  battlesWon: number;
  tacticsUsed: number;
  elapsedSeconds: number;
  tacticCooldowns: { fire: number; arrows: number };
  buildings: Record<BuildingId, number>;
  units: Record<UnitId, UnitLevelState>;
  generals: Record<GeneralId, boolean>;
  squadHpPct: Record<UnitId, number>;
}

export const RIVER_COORDS = new Set([
  '0,8', '1,8', '3,7', '4,7', '5,7', '7,6', '8,6', '9,6', '10,5', '12,4',
  '13,4', '14,3', '15,3', '8,7', '9,9', '9,10', '9,12', '10,13', '10,15',
]);

export const BRIDGE_COORDS = new Set([
  '2,8', '6,7', '11,5', '8,8', '9,11', '10,14',
]);

export const CASTLE_DEFS = [
  { gx: 2, gz: 13, owner: Faction.BLUE, isMain: true, name: '天藍主城', maxHp: 2600 },
  { gx: 3, gz: 1, owner: Faction.PURPLE, isMain: true, name: '北幽主城', maxHp: 2200 },
  { gx: 11, gz: 2, owner: Faction.PURPLE, isMain: false, name: '北幽重鎮', maxHp: 1400 },
  { gx: 13, gz: 13, owner: Faction.YELLOW, isMain: true, name: '南陽主城', maxHp: 2200 },
  { gx: 13, gz: 6, owner: Faction.YELLOW, isMain: false, name: '南陽關隘', maxHp: 1400 },
  { gx: 6, gz: 9, owner: Faction.NEUTRAL, isMain: false, name: '中原古城', maxHp: 1100 },
];

export const VILLAGE_COORDS = [
  '4,11', '1,5', '7,3', '11,9', '14,9', '5,14', '14,1', '4,4',
];

export const FOREST_COORDS = new Set([
  '0,11', '1,10', '0,3', '5,2', '8,1', '15,1', '15,7',
  '12,10', '6,13', '1,15', '14,15', '7,11', '10,7', '3,5',
]);

export function gridToWorld(gx: number, gz: number): { x: number; z: number } {
  return {
    x: gx * TILE_SIZE - HALF_OFFSET,
    z: gz * TILE_SIZE - HALF_OFFSET,
  };
}

export function tileKey(gx: number, gz: number): string {
  return `${gx},${gz}`;
}

export function inBounds(gx: number, gz: number): boolean {
  return gx >= 0 && gx < GRID_SIZE && gz >= 0 && gz < GRID_SIZE;
}

export function tileDistance(ax: number, az: number, bx: number, bz: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(az - bz));
}

export function getUnitStats(state: Pick<GameStateData, 'units' | 'buildings' | 'generals'>, unitId: UnitId) {
  const cfg = UNIT_CONFIG[unitId];
  const u = state.units[unitId];
  const b = state.buildings;
  const hpMult = (1 + (u.lv - 1) * 0.16 + (u.aLv - 1) * 0.18) * (1 + (b.barracks - 1) * 0.1);
  const atkMult = 1 + (u.lv - 1) * 0.15 + (u.wLv - 1) * 0.22;
  const spdMult = 1 + (u.lv - 1) * 0.05 + (b.barracks - 1) * 0.08;

  let range = cfg.range;
  if (unitId === 'archer' && state.generals.wolong) range = 3;

  return {
    maxHp: Math.round(cfg.baseHp * hpMult),
    atk: Math.round(cfg.baseAtk * atkMult),
    range,
    speed: +(cfg.speed * spdMult).toFixed(2),
    cooldown: cfg.cooldown,
  };
}

export function getSmithDiscount(smithLv: number): number {
  return Math.min(0.4, (smithLv - 1) * 0.08);
}

export function getUpgradeCost(
  state: Pick<GameStateData, 'units' | 'buildings'>,
  unitId: UnitId,
  type: UpgradeType,
): { grain: number; iron: number } {
  const u = state.units[unitId];
  const lv = type === 'lv' ? u.lv : type === 'wLv' ? u.wLv : u.aLv;
  const disc = 1 - getSmithDiscount(state.buildings.smith);
  if (type === 'lv') {
    return {
      grain: Math.round((80 + lv * 55) * disc),
      iron: Math.round((30 + lv * 20) * disc),
    };
  }
  if (type === 'wLv') {
    return {
      grain: Math.round((45 + lv * 30) * disc),
      iron: Math.round((65 + lv * 45) * disc),
    };
  }
  return {
    grain: Math.round((50 + lv * 35) * disc),
    iron: Math.round((55 + lv * 40) * disc),
  };
}

export function getBuildingUpgradeCost(
  cfg: BuildingConfigItem,
  lv: number,
): { grain: number; iron: number } {
  return {
    grain: Math.round(cfg.baseGrain * Math.pow(1.45, lv - 1)),
    iron: Math.round(cfg.baseIron * Math.pow(1.45, lv - 1)),
  };
}
