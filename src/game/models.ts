import * as THREE from 'three';
import { Faction, FACTION_COLORS, GRID_SIZE, TILE_SIZE, UnitId } from './config';

export interface StructureVisualRefs {
  flagMesh?: THREE.Mesh;
  flagMat: THREE.MeshStandardMaterial;
}

/**
 * Chinese-style tiered pagoda castle (6+ distinct composite parts with varied roughness).
 */
export function buildCastleMesh(owner: Faction, isMain: boolean): THREE.Group {
  const g = new THREE.Group();
  const s = isMain ? 1.05 : 0.84;

  const stoneBaseMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92, metalness: 0.05 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72, metalness: 0.02 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.15 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85, metalness: 0.0 });
  const flagMat = new THREE.MeshStandardMaterial({
    color: FACTION_COLORS[owner],
    emissive: FACTION_COLORS[owner],
    emissiveIntensity: 0.45,
    roughness: 0.6,
  });

  // 1. Stone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.48 * s, 0.14 * s, 1.48 * s), stoneBaseMat);
  plinth.position.y = 0.07 * s;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  // 2. White plastered fortress walls
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.32 * s, 0.58 * s, 1.32 * s), wallMat);
  base.position.y = 0.42 * s;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // 3. Timber gatehouse portal
  const gate = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.46 * s, 0.16 * s), woodMat);
  gate.position.set(0, 0.34 * s, 0.65 * s);
  gate.castShadow = true;
  g.add(gate);

  // 4. Lower pagoda eaves
  const roof1 = new THREE.Mesh(new THREE.ConeGeometry(1.14 * s, 0.34 * s, 4), roofMat);
  roof1.rotation.y = Math.PI / 4;
  roof1.position.y = 0.84 * s;
  roof1.castShadow = true;
  g.add(roof1);

  // 5. Upper keep
  const keep = new THREE.Mesh(new THREE.BoxGeometry(0.86 * s, 0.46 * s, 0.86 * s), wallMat);
  keep.position.y = 1.02 * s;
  keep.castShadow = true;
  g.add(keep);

  // 6. Upper tiered roof + brass finial
  const roof2 = new THREE.Mesh(new THREE.ConeGeometry(0.78 * s, 0.42 * s, 4), roofMat);
  roof2.rotation.y = Math.PI / 4;
  roof2.position.y = 1.4 * s;
  roof2.castShadow = true;
  g.add(roof2);

  const finialMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.75, roughness: 0.25 });
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * s, 0.07 * s, 0.18 * s, 6), finialMat);
  finial.position.y = 1.65 * s;
  g.add(finial);

  // 7. Flag pole & faction banner
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.82 * s, 6), woodMat);
  pole.position.set(0.38 * s, 1.56 * s, 0.38 * s);
  g.add(pole);

  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.44 * s, 0.25 * s, 0.04), flagMat);
  flag.position.set(0.58 * s, 1.84 * s, 0.38 * s);
  g.add(flag);

  g.userData.flagMesh = flag;
  g.userData.flagMat = flagMat;
  return g;
}

/**
 * Wooden resource village (composite huts, thatch roofs, grain crate & flag).
 */
export function buildVillageMesh(owner: Faction): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.86 });
  const thatchMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.92 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
  const flagMat = new THREE.MeshStandardMaterial({
    color: FACTION_COLORS[owner],
    emissive: FACTION_COLORS[owner],
    emissiveIntensity: 0.35,
    roughness: 0.6,
  });

  // Main hut
  const hut1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.55), woodMat);
  hut1.position.set(-0.32, 0.18, -0.22);
  hut1.castShadow = true;
  g.add(hut1);

  const r1 = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.3, 4), thatchMat);
  r1.rotation.y = Math.PI / 4;
  r1.position.set(-0.32, 0.5, -0.22);
  r1.castShadow = true;
  g.add(r1);

  // Secondary storehouse
  const hut2 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.3, 0.44), woodMat);
  hut2.position.set(0.36, 0.15, 0.25);
  hut2.castShadow = true;
  g.add(hut2);

  const r2 = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.26, 4), thatchMat);
  r2.rotation.y = Math.PI / 4;
  r2.position.set(0.36, 0.42, 0.25);
  r2.castShadow = true;
  g.add(r2);

  // Stone village well
  const well = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 6), stoneMat);
  well.position.set(-0.32, 0.09, 0.34);
  well.castShadow = true;
  g.add(well);

  // Flagpole & banner
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 5), woodMat);
  pole.position.set(0.36, 0.5, -0.35);
  g.add(pole);

  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.19, 0.03), flagMat);
  flag.position.set(0.5, 0.76, -0.35);
  g.add(flag);

  g.userData.flagMesh = flag;
  g.userData.flagMat = flagMat;
  return g;
}

/**
 * Multi-layered voxel pine/cypress cluster for forest tiles.
 */
export function buildForestGroup(): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 });
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e5c2f, roughness: 0.85 });
  const leafTopMat = new THREE.MeshStandardMaterial({ color: 0x2a7a3e, roughness: 0.82 });

  const offsets: Array<[number, number, number]> = [
    [-0.68, -0.68, 1.0],
    [0.68, -0.64, 0.9],
    [-0.64, 0.68, 1.08],
  ];

  offsets.forEach(([ox, oz, scale]) => {
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, 0.36 * scale, 0.14 * scale), trunkMat);
    trunk.position.set(ox, 0.18 * scale, oz);
    trunk.castShadow = true;
    g.add(trunk);

    const crownLower = new THREE.Mesh(new THREE.BoxGeometry(0.44 * scale, 0.3 * scale, 0.44 * scale), leafDarkMat);
    crownLower.position.set(ox, 0.44 * scale, oz);
    crownLower.castShadow = true;
    g.add(crownLower);

    const crownTop = new THREE.Mesh(new THREE.BoxGeometry(0.3 * scale, 0.24 * scale, 0.3 * scale), leafTopMat);
    crownTop.position.set(ox, 0.66 * scale, oz);
    crownTop.castShadow = true;
    g.add(crownTop);
  });
  return g;
}

/**
 * Composite Han Dynasty voxel soldier:
 * - Cross-collar Han tunic & flared skirt (交領戰袍) + waist belt & bronze buckle (革帶帶鉤)
 * - Han iron/leather lamellar armor (玄鐵札甲 / 魚鱗甲 / 皮札甲) + shoulder guards (披膊)
 * - Han helmet (玄鐵兜鍪 with neck flaps & red plume) or Han crimson cloth cap (赤幘)
 * - Han weapons: Ring-Pommel Dao + Han Tower Shield, Han Jian Longsword, or Han Repeating Crossbow + Quiver
 * - Lv.2+ forged weapons emit golden enhancement glow
 */
export function createVoxelSoldier(
  faction: Faction,
  unitType: UnitId,
  weaponGlowTier: number,
): THREE.Group {
  const soldier = new THREE.Group();
  const factionHex = FACTION_COLORS[faction];

  const tunicMat = new THREE.MeshStandardMaterial({ color: factionHex, roughness: 0.84, metalness: 0.04 });
  const darkClothMat = new THREE.MeshStandardMaterial({ color: 0x26211d, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.85 });
  const ironArmorMat = new THREE.MeshStandardMaterial({
    color: 0x2a3038,
    metalness: 0.62,
    roughness: 0.34,
  });
  const leatherArmorMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.78,
    metalness: 0.08,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xd4a038,
    metalness: 0.72,
    roughness: 0.28,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.72,
  });

  const isGlowing = weaponGlowTier >= 2;
  const weaponMat = new THREE.MeshStandardMaterial({
    color: isGlowing ? 0xfbbf24 : 0xdbe2ea,
    metalness: 0.8,
    roughness: 0.2,
    emissive: isGlowing ? 0xf59e0b : 0x000000,
    emissiveIntensity: isGlowing ? 0.55 + (weaponGlowTier - 2) * 0.25 : 0,
  });

  // 1. Han bound leggings & boots (行縢綁腿)
  [-0.065, 0.065].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.12, 0.11), darkClothMat);
    leg.position.set(lx, 0.06, 0);
    leg.castShadow = true;
    soldier.add(leg);
  });

  // 2. Flared Han tunic skirt (戰袍下襬)
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.21), tunicMat);
  skirt.position.y = 0.155;
  skirt.castShadow = true;
  soldier.add(skirt);

  // 3. Upper tunic & Han lamellar cuirass (漢代札甲)
  const chestBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.18), tunicMat);
  chestBase.position.y = 0.29;
  chestBase.castShadow = true;
  soldier.add(chestBase);

  const armorMat = unitType === 'archer' ? leatherArmorMat : ironArmorMat;
  const cuirass = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.165, 0.2), armorMat);
  cuirass.position.y = 0.295;
  cuirass.castShadow = true;
  soldier.add(cuirass);

  // Waist belt & Han bronze belt hook (革帶與青銅帶鉤)
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.038, 0.21), darkClothMat);
  belt.position.y = 0.21;
  soldier.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.042, 0.03), bronzeMat);
  buckle.position.set(0, 0.21, 0.105);
  soldier.add(buckle);

  // Shoulder guards (漢代披膊) for heavy melee classes
  if (unitType !== 'archer') {
    [-0.155, 0.155].forEach((sx) => {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.18), armorMat);
      pauldron.position.set(sx, 0.34, 0);
      pauldron.rotation.z = sx < 0 ? 0.22 : -0.22;
      pauldron.castShadow = true;
      soldier.add(pauldron);
    });
    // Crimson/gold lamellar chest trim (甲帶)
    const chestCord = new THREE.Mesh(new THREE.BoxGeometry(0.262, 0.028, 0.208), bronzeMat);
    chestCord.position.y = 0.345;
    soldier.add(chestCord);
  } else {
    // Cross-chest leather quiver strap for archer
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.208), leatherArmorMat);
    strap.position.y = 0.33;
    strap.rotation.z = 0.32;
    soldier.add(strap);
  }

  // 4. Head & Han Headgear
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.17), skinMat);
  head.position.y = 0.475;
  head.castShadow = true;
  soldier.add(head);

  if (unitType === 'archer') {
    // Han Crimson Cloth Cap / Headband (漢代赤幘)
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.06, 0.19), crimsonMat);
    band.position.y = 0.54;
    soldier.add(band);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.16), darkClothMat);
    topCap.position.y = 0.58;
    soldier.add(topCap);

    // Trailing ribbon tails at back
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.03), crimsonMat);
    tail.position.set(0, 0.49, -0.1);
    tail.rotation.x = 0.35;
    soldier.add(tail);
  } else {
    // Han Iron Helmet (玄鐵兜鍪) with neck/cheek guard flaps & crimson plume (朱纓)
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.095, 0.2), ironArmorMat);
    dome.position.y = 0.555;
    dome.castShadow = true;
    soldier.add(dome);

    const neckFlap = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.11, 0.045), ironArmorMat);
    neckFlap.position.set(0, 0.47, -0.095);
    soldier.add(neckFlap);

    const browTrim = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.025, 0.205), bronzeMat);
    browTrim.position.y = 0.52;
    soldier.add(browTrim);

    // Crimson plume crest (朱紅纓飾)
    const plumeH = unitType === 'sword' ? 0.12 : 0.08;
    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.045, plumeH, 0.09), crimsonMat);
    plume.position.set(0, 0.6 + plumeH * 0.4, -0.02);
    soldier.add(plume);
  }

  // 5. Authentic Han Dynasty Weapons
  if (unitType === 'shield') {
    // Left hand: Han Lacquered Rectangular Tower Shield (漢代雙弧旁牌)
    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(-0.2, 0.28, 0.11);

    const shieldBody = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.36, 0.26), darkClothMat);
    shieldBody.castShadow = true;
    shieldGroup.add(shieldBody);

    const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.38, 0.035), bronzeMat);
    shieldRim.position.z = 0.12;
    shieldGroup.add(shieldRim);

    const shieldRimBack = shieldRim.clone();
    shieldRimBack.position.z = -0.12;
    shieldGroup.add(shieldRimBack);

    const shieldBoss = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.11), weaponMat);
    shieldGroup.add(shieldBoss);
    soldier.add(shieldGroup);

    // Right hand: Han Ring-Pommel Dao (漢代環首刀)
    const daoGroup = new THREE.Group();
    daoGroup.position.set(0.18, 0.28, 0.09);
    daoGroup.rotation.x = 0.55;

    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.04), leatherArmorMat);
    hilt.position.y = -0.04;
    daoGroup.add(hilt);

    const ringPommel = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 12), bronzeMat);
    ringPommel.position.y = -0.11;
    ringPommel.rotation.y = Math.PI / 2;
    daoGroup.add(ringPommel);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.32, 0.055), weaponMat);
    blade.position.y = 0.16;
    blade.castShadow = true;
    daoGroup.add(blade);
    soldier.add(daoGroup);
  } else if (unitType === 'sword') {
    // Han Eight-Faceted Longsword / Jian (漢代八面漢劍・斬馬劍)
    const jianGroup = new THREE.Group();
    jianGroup.position.set(0.17, 0.34, 0.12);
    jianGroup.rotation.x = 0.42;
    jianGroup.rotation.z = -0.18;

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 0.036), leatherArmorMat);
    grip.position.y = -0.1;
    jianGroup.add(grip);

    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 8), bronzeMat);
    pommel.position.y = -0.18;
    jianGroup.add(pommel);

    // Wide Han bronze crossguard (青銅劍格)
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.035, 0.055), bronzeMat);
    guard.position.y = -0.02;
    jianGroup.add(guard);

    const longBlade = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.48, 0.026), weaponMat);
    longBlade.position.y = 0.23;
    longBlade.castShadow = true;
    jianGroup.add(longBlade);
    soldier.add(jianGroup);
  } else {
    // Han Repeating Crossbow (漢代連弩 / 臂張弩) + Back Quiver (矢箙)
    const quiver = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.07), leatherArmorMat);
    quiver.position.set(-0.06, 0.33, -0.13);
    quiver.rotation.z = 0.28;
    soldier.add(quiver);

    const fletchings = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.055), crimsonMat);
    fletchings.position.set(-0.1, 0.45, -0.13);
    fletchings.rotation.z = 0.28;
    soldier.add(fletchings);

    const xbowGroup = new THREE.Group();
    xbowGroup.position.set(0.1, 0.29, 0.16);

    // Wooden stock (弩臂)
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.34), leatherArmorMat);
    xbowGroup.add(stock);

    // Bronze trigger mechanism (青銅弩機)
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.068, 0.07), bronzeMat);
    trigger.position.z = -0.07;
    xbowGroup.add(trigger);

    // Repeating bolt magazine box (連弩箭匣)
    const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.065, 0.18), weaponMat);
    magazine.position.set(0, 0.055, 0.02);
    xbowGroup.add(magazine);

    // Curved composite bow prod (弩弓兩翼)
    const prodL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.045), weaponMat);
    prodL.position.set(-0.09, 0, 0.14);
    prodL.rotation.y = 0.28;
    xbowGroup.add(prodL);

    const prodR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.045), weaponMat);
    prodR.position.set(0.09, 0, 0.14);
    prodR.rotation.y = -0.28;
    xbowGroup.add(prodR);

    soldier.add(xbowGroup);
  }

  return soldier;
}

/**
 * Mounted Han Dynasty General with barded warhorse (漢式馬鎧),
 * class-authentic general silhouette (鐵壁名將 / 武聖名將 / 臥龍軍師 綸巾羽扇),
 * flowing cape, and tall Han war banner (漢軍牙旗).
 */
export function createGeneralHeroMesh(faction: Faction, unitType: UnitId): THREE.Group {
  const hero = new THREE.Group();
  const horseMat = new THREE.MeshStandardMaterial({
    color: unitType === 'sword' ? 0x7f1d1d : unitType === 'archer' ? 0xf1f5f9 : 0x3e220c,
    roughness: 0.68,
  });
  const bardingMat = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    metalness: 0.68,
    roughness: 0.3,
  });
  const capeMat = new THREE.MeshStandardMaterial({
    color: unitType === 'sword' ? 0xb91c1c : unitType === 'archer' ? 0xf8fafc : 0x0369a1,
    roughness: 0.65,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    metalness: 0.78,
    roughness: 0.25,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.75 });

  // Warhorse legs
  const legOffsets: Array<[number, number]> = [
    [-0.1, 0.18],
    [0.1, 0.18],
    [-0.1, -0.18],
    [0.1, -0.18],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.19, 0.07), horseMat);
    leg.position.set(lx, 0.095, lz);
    hero.add(leg);
  });

  // Warhorse body, neck, head & tail
  const horseBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.56), horseMat);
  horseBody.position.set(0, 0.27, 0);
  horseBody.castShadow = true;
  hero.add(horseBody);

  // Han saddlecloth (錦繡馬韂)
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.12, 0.28), crimsonMat);
  saddle.position.set(0, 0.34, -0.02);
  hero.add(saddle);

  // Horse chest barding (當胸馬鎧)
  const chestBarding = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.18, 0.08), bardingMat);
  chestBarding.position.set(0, 0.28, 0.27);
  hero.add(chestBarding);

  const horseNeck = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.17), horseMat);
  horseNeck.position.set(0, 0.43, 0.24);
  horseNeck.rotation.x = 0.2;
  hero.add(horseNeck);

  const horseHead = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.22), horseMat);
  horseHead.position.set(0, 0.53, 0.34);
  horseHead.rotation.x = 0.25;
  hero.add(horseHead);

  // Han chanfron face armor (馬面簾)
  const chanfron = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.18), goldMat);
  chanfron.position.set(0, 0.58, 0.35);
  chanfron.rotation.x = 0.25;
  hero.add(chanfron);

  const horseTail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), horseMat);
  horseTail.position.set(0, 0.26, -0.31);
  horseTail.rotation.x = -0.35;
  hero.add(horseTail);

  // Mounted General Rider
  if (unitType === 'archer') {
    // 臥龍軍師：漢代綸巾 + 白鶴氅深衣 + 白羽扇
    const strategist = new THREE.Group();
    strategist.position.set(0, 0.34, -0.04);

    const robe = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.35, 0.21),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }),
    );
    robe.position.y = 0.2;
    robe.castShadow = true;
    strategist.add(robe);

    const lapel = new THREE.Mesh(
      new THREE.BoxGeometry(0.27, 0.1, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }),
    );
    lapel.position.y = 0.25;
    strategist.add(lapel);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.17, 0.17),
      new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.85 }),
    );
    head.position.y = 0.46;
    strategist.add(head);

    // Tall Han scholar cap (綸巾 / 葛巾)
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.15, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 }),
    );
    cap.position.y = 0.59;
    strategist.add(cap);

    const capTrim = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.03, 0.19), goldMat);
    capTrim.position.y = 0.54;
    strategist.add(capTrim);

    // Feather Fan (白羽扇)
    const fanHandle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.025), goldMat);
    fanHandle.position.set(0.17, 0.3, 0.12);
    fanHandle.rotation.x = 0.4;
    strategist.add(fanHandle);

    const fanHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.15, 0.025),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
    );
    fanHead.position.set(0.17, 0.42, 0.17);
    fanHead.rotation.x = 0.4;
    strategist.add(fanHead);

    hero.add(strategist);
  } else {
    // 鐵壁名將 / 武聖名將：披掛漢式名將金甲
    const rider = createVoxelSoldier(faction, unitType, 3);
    rider.position.set(0, 0.33, -0.04);

    if (unitType === 'sword') {
      // Twin pheasant-tail helmet plumes (武將雙翎)
      [-0.06, 0.06].forEach((px) => {
        const feather = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.24, 0.05), goldMat);
        feather.position.set(px, 0.7, -0.06);
        feather.rotation.x = -0.35;
        feather.rotation.z = px < 0 ? 0.22 : -0.22;
        rider.add(feather);
      });
    }
    hero.add(rider);
  }

  // Flowing General Cape (戰袍披風)
  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.36, 0.05), capeMat);
  cape.position.set(0, 0.56, -0.23);
  cape.rotation.x = 0.36;
  hero.add(cape);

  // Tall Han General Banner (漢軍牙旗)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.12, 6), goldMat);
  pole.position.set(-0.18, 0.84, -0.16);
  hero.add(pole);

  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.34), goldMat);
  banner.position.set(-0.18, 1.18, -0.33);
  hero.add(banner);

  const bannerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.35), crimsonMat);
  bannerTrim.position.set(-0.18, 0.96, -0.33);
  hero.add(bannerTrim);

  return hero;
}

/**
 * Rotating 3D formation aura ring under general-led squad.
 */
export function createFormationAuraMesh(unitType: UnitId): THREE.Group {
  const group = new THREE.Group();
  let color = 0x38bdf8;
  let sides = 6;
  if (unitType === 'sword') {
    color = 0xef4444;
    sides = 3;
  } else if (unitType === 'archer') {
    color = 0xfbbf24;
    sides = 8;
  }

  const outerMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.86, sides), outerMat);
  outerRing.rotation.x = -Math.PI / 2;
  group.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.46, sides),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  innerRing.rotation.x = -Math.PI / 2;
  group.add(innerRing);

  group.position.y = 0.04;
  return group;
}

/**
 * Surrounding misty valley terrain & distant ridge ring so the tactical sandbox
 * rests in a natural landscape rather than floating in a bare void.
 */
export function buildOuterTerrainEnvironment(): THREE.Group {
  const envGroup = new THREE.Group();
  const boardSpan = GRID_SIZE * TILE_SIZE;

  // Extended valley ground plane fading into horizon fog
  const valleyGeo = new THREE.PlaneGeometry(180, 180);
  const valleyMat = new THREE.MeshStandardMaterial({
    color: 0x1e2c26,
    roughness: 0.96,
    metalness: 0.02,
  });
  const valley = new THREE.Mesh(valleyGeo, valleyMat);
  valley.rotation.x = -Math.PI / 2;
  valley.position.y = -0.88;
  valley.receiveShadow = true;
  envGroup.add(valley);

  // Carved dark timber sandbox frame & brass corner trim
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b2616, roughness: 0.85, metalness: 0.08 });
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(boardSpan + 1.6, 0.8, boardSpan + 1.6), frameMat);
  boardFrame.position.y = -0.45;
  boardFrame.receiveShadow = true;
  envGroup.add(boardFrame);

  const trimMat = new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.4, metalness: 0.65 });
  const rim = new THREE.Mesh(new THREE.BoxGeometry(boardSpan + 1.76, 0.14, boardSpan + 1.76), trimMat);
  rim.position.y = -0.78;
  envGroup.add(rim);

  // Subtle distant ridge silhouettes outside the board perimeter
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x18252a, roughness: 0.95 });
  const ridgeCount = 24;
  const radius = boardSpan * 0.95;
  for (let i = 0; i < ridgeCount; i++) {
    const angle = (i / ridgeCount) * Math.PI * 2;
    const dist = radius + (i % 3) * 6;
    const h = 4 + (i % 4) * 2.2;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(4.5 + (i % 2) * 1.5, h, 5), mountainMat);
    peak.position.set(Math.cos(angle) * dist, -0.88 + h * 0.45, Math.sin(angle) * dist);
    peak.rotation.y = angle;
    envGroup.add(peak);
  }

  return envGroup;
}
