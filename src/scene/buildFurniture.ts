import * as THREE from 'three';
import {
  BED_PLATFORM,
  DESK_ROUNDING,
  DOOR_SPEC,
  FURNITURE_BOUNDS,
  ROOM,
  WARDROBE_SPEC,
  roomToWorld,
} from './roomLayout';
import { createDimensionTagTexture, type ProceduralTextureSet } from './textures';

export interface PlatformDrawerHandle {
  group: THREE.Group;
  closedPos: THREE.Vector3;
  slideDelta: THREE.Vector3;
}

export interface SlidingDoorHandle {
  mesh: THREE.Group;
  closedZ: number;
  slideDeltaZ: number;
}

export interface FurnitureHandles {
  root: THREE.Group;
  northHeadboardGroup: THREE.Group;
  bedLiftPivot: THREE.Group;
  bedLiftStruts: THREE.Mesh[];
  dimensionGroup: THREE.Group;
  pcAccentMaterials: THREE.MeshStandardMaterial[];
  pcSecondaryMaterials: THREE.MeshStandardMaterial[];
  shelfLedMaterials: THREE.MeshStandardMaterial[];
  platformDrawers: PlatformDrawerHandle[];
  wardrobeSlidingDoors: SlidingDoorHandle[];
}

function addContactShadow(
  parent: THREE.Group,
  tex: THREE.CanvasTexture,
  w: number,
  d: number,
  x: number,
  z: number,
  opacity = 0.34
) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity,
      depthWrite: false,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.004, z);
  parent.add(mesh);
}

/**
 * Extrudes a 2D shape authored in room-local (x, z) coordinates vertically upward from yBottom to yBottom + height.
 * Shape points use (shapeX = roomX, shapeY = -roomZ).
 */
function extrudeRoomShape(
  shape: THREE.Shape,
  height: number,
  yBottom: number,
  bevelSize = 0.004
): THREE.ExtrudeGeometry {
  const effectiveDepth = Math.max(0.004, height - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: effectiveDepth,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(-ROOM.width / 2, yBottom + bevelSize, -ROOM.length / 2);
  return geo;
}

/** Helper to create a slide-out storage drawer with folded off-season clothes & organizer bins inside. */
function buildStorageDrawerBox(
  width: number,
  height: number,
  depth: number,
  faceMat: THREE.Material,
  innerWoodMat: THREE.Material,
  pullMat: THREE.Material,
  axis: 'south' | 'east',
  seedOffset: number
): THREE.Group {
  const drawer = new THREE.Group();
  const wallT = 0.016;

  const frontW = axis === 'south' ? width : 0.02;
  const frontD = axis === 'south' ? 0.02 : depth;
  const front = new THREE.Mesh(new THREE.BoxGeometry(frontW, height, frontD), faceMat);
  if (axis === 'south') {
    front.position.set(0, 0, depth / 2);
  } else {
    front.position.set(width / 2, 0, 0);
  }
  front.castShadow = true;
  front.receiveShadow = true;
  drawer.add(front);

  const pullW = axis === 'south' ? Math.min(0.24, width * 0.45) : 0.008;
  const pullD = axis === 'south' ? 0.008 : Math.min(0.24, depth * 0.45);
  const pull = new THREE.Mesh(new THREE.BoxGeometry(pullW, 0.014, pullD), pullMat);
  if (axis === 'south') {
    pull.position.set(0, height / 2 - 0.024, depth / 2 + 0.011);
  } else {
    pull.position.set(width / 2 + 0.011, height / 2 - 0.024, 0);
  }
  drawer.add(pull);

  const innerW = width - wallT * 2;
  const innerD = depth - wallT * 2;
  const innerH = height - 0.03;

  const bottom = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.014, innerD), innerWoodMat);
  bottom.position.set(0, -height / 2 + 0.014, 0);
  drawer.add(bottom);

  const sideA = new THREE.Mesh(new THREE.BoxGeometry(wallT, innerH, innerD), innerWoodMat);
  sideA.position.set(-innerW / 2, -0.008, 0);
  drawer.add(sideA);

  const sideB = new THREE.Mesh(new THREE.BoxGeometry(wallT, innerH, innerD), innerWoodMat);
  sideB.position.set(innerW / 2, -0.008, 0);
  drawer.add(sideB);

  const back = new THREE.Mesh(new THREE.BoxGeometry(innerW, innerH, wallT), innerWoodMat);
  if (axis === 'south') {
    back.position.set(0, -0.008, -innerD / 2);
  } else {
    back.rotation.y = Math.PI / 2;
    back.position.set(-innerW / 2, -0.008, 0);
  }
  drawer.add(back);

  const itemColors = [0xd8d3cb, 0x7b7873, 0x475569, 0xb8a898, 0x334155];
  for (let i = 0; i < 2; i++) {
    const cHex = itemColors[(seedOffset + i) % itemColors.length];
    const itemMat = new THREE.MeshStandardMaterial({ color: cHex, roughness: 0.9 });
    const itemW = axis === 'south' ? innerW * 0.42 : innerW * 0.68;
    const itemD = axis === 'south' ? innerD * 0.68 : innerD * 0.42;
    const item = new THREE.Mesh(new THREE.BoxGeometry(itemW, innerH * 0.68, itemD), itemMat);
    if (axis === 'south') {
      item.position.set((i === 0 ? -0.23 : 0.23) * innerW, -0.015, 0.02);
    } else {
      item.position.set(0.02, -0.015, (i === 0 ? -0.23 : 0.23) * innerD);
    }
    drawer.add(item);
  }

  return drawer;
}

/**
 * 1. King-Size 1.8m x 2.0m Raised 2-Step Bed Platform with:
 *    - Rounded safety corners on Step 1 & Step 2
 *    - Slide-out under-step storage drawers (ngăn kéo bục bậc 1)
 *    - Hydraulic Gas-Strut Lift-Up Bed Vault (hệ nâng piston thủy lực dưới mặt giường 1m8x2m)
 *    - Redesigned Harmonious L-Shaped Acoustic + Greige Channeled Upholstered + Brushed Alu Headboard
 */
function buildRaisedBedPlatform(
  textures: ProceduralTextureSet,
  shelfLedMaterials: THREE.MeshStandardMaterial[],
  platformDrawers: PlatformDrawerHandle[]
): {
  platformGroup: THREE.Group;
  northHeadboardGroup: THREE.Group;
  bedLiftPivot: THREE.Group;
  bedLiftStruts: THREE.Mesh[];
} {
  const platformGroup = new THREE.Group();
  platformGroup.name = 'KingRaisedBedPlatform';

  const northHeadboardGroup = new THREE.Group();
  northHeadboardGroup.name = 'NorthHeadboardWing';

  const h1 = BED_PLATFORM.step1Height; // 0.22
  const h2 = BED_PLATFORM.step2Height; // 0.44
  const b2 = BED_PLATFORM.step2Bounds; // x: 0..2.02, z: 0..1.82
  const r1 = BED_PLATFORM.step1CornerRadius; // 0.20
  const r2 = BED_PLATFORM.step2CornerRadius; // 0.16

  // Harmonious Quiet-Luxury Palette: Warm Walnut-Oak, Cashmere-Ivory, Brushed Champagne-Brass & Bouclé
  const platformOakMat = new THREE.MeshStandardMaterial({
    color: 0xc2ab90,
    map: textures.woodMelamineColor,
    roughness: 0.46,
    metalness: 0.03,
  });
  const smokedOakMat = new THREE.MeshStandardMaterial({
    color: 0x7b634b,
    roughness: 0.48,
    metalness: 0.04,
  });
  const drawerFaceMat = new THREE.MeshStandardMaterial({
    color: 0xe2dbd0,
    roughness: 0.48,
    metalness: 0.03,
  });
  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x262422,
    roughness: 0.72,
    metalness: 0.14,
  });
  const hydraulicMetalMat = new THREE.MeshStandardMaterial({
    color: 0x222326,
    roughness: 0.30,
    metalness: 0.84,
  });
  const champagneBrassMat = new THREE.MeshStandardMaterial({
    color: 0xd0b48a,
    roughness: 0.28,
    metalness: 0.82,
  });
  const boucleUpholsteryMat = new THREE.MeshStandardMaterial({
    color: 0xcbc2b6, // Warm greige-taupe bouclé/linen cushions
    map: textures.linenColor,
    roughness: 0.92,
  });
  const stepLedMat = new THREE.MeshStandardMaterial({
    color: 0xffe4bc,
    emissive: 0xffcf8b,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  shelfLedMaterials.push(stepLedMat);

  const wPos = (x: number, y: number, z: number) => roomToWorld(x, y, z);

  // Soft floor contact shadow
  const pCenter = wPos(1.10, 0, 1.04);
  addContactShadow(platformGroup, textures.contactShadow, 2.42, 2.28, pCenter.x, pCenter.z, 0.34);

  // --- STEP 1 (Lower Platform, y = 0..0.22m, smooth ROUNDED outer corners!) ---
  const x1 = BED_PLATFORM.step1EastXMax; // 2.20
  const z1 = BED_PLATFORM.step1SouthZMax; // 2.08
  const xStart = BED_PLATFORM.step1SouthStartX; // 0.68 (clean clearance from enlarged 0.58m deep vanity)
  const rSW = 0.14;

  function makeStep1Shape(inset = 0): THREE.Shape {
    const s = new THREE.Shape();
    const xe = x1 - inset;
    const zs = z1 - inset;
    const xs = xStart + inset;
    const re = Math.max(0.04, r1 - inset);
    const rw = Math.max(0.04, rSW - inset);

    s.moveTo(0, 0);
    s.lineTo(0, -b2.zMax);
    s.lineTo(xs, -b2.zMax);
    s.lineTo(xs, -(zs - rw));
    s.absarc(xs + rw, -(zs - rw), rw, Math.PI, Math.PI * 1.5, false);
    s.lineTo(xe - re, -zs);
    s.absarc(xe - re, -(zs - re), re, Math.PI * 1.5, Math.PI * 2, false);
    s.lineTo(xe, 0);
    s.closePath();
    return s;
  }

  const step1BodyMesh = new THREE.Mesh(
    extrudeRoomShape(makeStep1Shape(0.025), h1 - 0.032, 0, 0.002),
    darkRecessMat
  );
  step1BodyMesh.receiveShadow = true;
  platformGroup.add(step1BodyMesh);

  const step1DeckMesh = new THREE.Mesh(
    extrudeRoomShape(makeStep1Shape(0), 0.034, h1 - 0.034, 0.005),
    platformOakMat
  );
  step1DeckMesh.castShadow = true;
  step1DeckMesh.receiveShadow = true;
  platformGroup.add(step1DeckMesh);

  const step1LedMesh = new THREE.Mesh(
    extrudeRoomShape(makeStep1Shape(0.015), 0.008, h1 - 0.040, 0),
    stepLedMat
  );
  platformGroup.add(step1LedMesh);

  // --- STEP 2 (Upper Raised Platform Surround, y = 0.22..0.44m, HOLLOW VAULT INSIDE!) ---
  const step2H = h2 - h1; // 0.22m
  function makeStep2PerimeterShape(): THREE.Shape {
    const outer = new THREE.Shape();
    outer.moveTo(0, 0);
    outer.lineTo(0, -b2.zMax);
    outer.lineTo(b2.xMax - r2, -b2.zMax);
    outer.absarc(b2.xMax - r2, -(b2.zMax - r2), r2, Math.PI * 1.5, Math.PI * 2, false);
    outer.lineTo(b2.xMax, 0);
    outer.closePath();

    // Cut out deep rectangular under-bed storage vault cavity inside Step 2!
    const hole = new THREE.Path();
    const hx0 = 0.16;
    const hx1 = b2.xMax - 0.12;
    const hz0 = 0.14;
    const hz1 = b2.zMax - 0.12;
    hole.moveTo(hx0, -hz0);
    hole.lineTo(hx1, -hz0);
    hole.lineTo(hx1, -hz1);
    hole.lineTo(hx0, -hz1);
    hole.closePath();
    outer.holes.push(hole);
    return outer;
  }

  // Hollow Step 2 outer rim walls
  const step2ShellMesh = new THREE.Mesh(
    extrudeRoomShape(makeStep2PerimeterShape(), step2H, h1, 0.004),
    platformOakMat
  );
  step2ShellMesh.castShadow = true;
  step2ShellMesh.receiveShadow = true;
  platformGroup.add(step2ShellMesh);

  // Vault interior floor & compartment dividers (visible when hydraulic bed lifts up!)
  const vaultFloorPos = wPos(1.03, h1 + 0.012, 0.92);
  const vaultFloor = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.016, 1.56), darkRecessMat);
  vaultFloor.position.set(vaultFloorPos.x, vaultFloorPos.y, vaultFloorPos.z);
  platformGroup.add(vaultFloor);

  // Cross wooden compartment dividers inside the under-bed vault
  const divXPos = wPos(1.02, h1 + 0.10, 0.92);
  const divX = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.17, 1.54), smokedOakMat);
  divX.position.set(divXPos.x, divXPos.y, divXPos.z);
  platformGroup.add(divX);

  const divZPos = wPos(1.02, h1 + 0.10, 0.92);
  const divZ = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.17, 0.022), smokedOakMat);
  divZ.position.set(divZPos.x, divZPos.y, divZPos.z);
  platformGroup.add(divZ);

  // Organized seasonal items stored inside the 4 hydraulic under-bed vault bays!
  const suitcaseMat = new THREE.MeshStandardMaterial({ color: 0x4b4844, roughness: 0.36, metalness: 0.32 });
  const binLightMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.88 });
  const binGreyMat = new THREE.MeshStandardMaterial({ color: 0x9c9285, roughness: 0.88 });
  const duvetBagMat = new THREE.MeshStandardMaterial({ color: 0xd5cabd, roughness: 0.90 });

  // Bay 1 (NW): Hard-shell travel suitcase
  const scPos = wPos(0.58, h1 + 0.105, 0.52);
  const suitcase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.42), suitcaseMat);
  suitcase.position.set(scPos.x, scPos.y, scPos.z);
  platformGroup.add(suitcase);

  // Bay 2 (NE): Folded winter quilt vacuum storage pack
  const bagPos = wPos(1.46, h1 + 0.105, 0.52);
  const quiltBag = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.54), duvetBagMat);
  quiltBag.position.set(bagPos.x, bagPos.y, bagPos.z);
  platformGroup.add(quiltBag);

  // Bay 3 (SW): Twin linen organizer storage cubes
  for (const bx of [0.38, 0.78]) {
    const p = wPos(bx, h1 + 0.10, 1.32);
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.56), binLightMat);
    cube.position.set(p.x, p.y, p.z);
    platformGroup.add(cube);
  }

  // Bay 4 (SE): Off-season winter garment boxes
  for (const bx of [1.26, 1.66]) {
    const p = wPos(bx, h1 + 0.10, 1.32);
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.56), binGreyMat);
    cube.position.set(p.x, p.y, p.z);
    platformGroup.add(cube);
  }

  // Twin Hydraulic Gas-Lift Piston Struts inside North & South vault walls!
  const bedLiftStruts: THREE.Mesh[] = [];
  for (const sz of [0.22, 1.62]) {
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.58, 12),
      hydraulicMetalMat
    );
    const sp = wPos(0.86, h1 + 0.12, sz);
    strut.position.set(sp.x, sp.y, sp.z);
    strut.rotation.z = Math.PI / 2 - 0.12;
    platformGroup.add(strut);
    bedLiftStruts.push(strut);
  }

  // --- INTERACTIVE SLIDE-OUT UNDER-STEP STORAGE DRAWERS (Step 1) with Champagne-Brass Pulls ---
  // A) 3 South Lower-Step Drawers (x: 0.82..2.00)
  const s1SpanStart = xStart + rSW; // 0.82
  const s1SpanEnd = x1 - r1; // 2.00
  const s1DrawerW = (s1SpanEnd - s1SpanStart) / 3;
  const s1DrawerDepth = 0.52;
  for (let i = 0; i < 3; i++) {
    const dx = s1SpanStart + (i + 0.5) * s1DrawerW;
    const dGroup = buildStorageDrawerBox(
      s1DrawerW - 0.014,
      h1 - 0.048,
      s1DrawerDepth,
      drawerFaceMat,
      smokedOakMat,
      champagneBrassMat,
      'south',
      i
    );
    const closedWorld = wPos(dx, (h1 - 0.038) / 2, z1 - s1DrawerDepth / 2 - 0.016);
    dGroup.position.set(closedWorld.x, closedWorld.y, closedWorld.z);
    platformGroup.add(dGroup);
    platformDrawers.push({
      group: dGroup,
      closedPos: new THREE.Vector3(closedWorld.x, closedWorld.y, closedWorld.z),
      slideDelta: new THREE.Vector3(0, 0, 0.34),
    });
  }

  // B) 2 East Lower-Step Drawers (z: 0.08..1.84)
  const e1SpanStart = 0.08;
  const e1SpanEnd = z1 - r1 - 0.04; // 1.84
  const e1DrawerD = (e1SpanEnd - e1SpanStart) / 2;
  const e1DrawerW = 0.46;
  for (let i = 0; i < 2; i++) {
    const dz = e1SpanStart + (i + 0.5) * e1DrawerD;
    const dGroup = buildStorageDrawerBox(
      e1DrawerW,
      h1 - 0.048,
      e1DrawerD - 0.016,
      drawerFaceMat,
      smokedOakMat,
      champagneBrassMat,
      'east',
      i + 3
    );
    const closedWorld = wPos(x1 - e1DrawerW / 2 - 0.016, (h1 - 0.038) / 2, dz);
    dGroup.position.set(closedWorld.x, closedWorld.y, closedWorld.z);
    platformGroup.add(dGroup);
    platformDrawers.push({
      group: dGroup,
      closedPos: new THREE.Vector3(closedWorld.x, closedWorld.y, closedWorld.z),
      slideDelta: new THREE.Vector3(0.28, 0, 0),
    });
  }

  // --- HYDRAULIC LIFT-UP BED FRAME + KING 1.8m x 2.0m MATTRESS (Pivots cleanly at West hinge!) ---
  const hingeRoomX = 0.14;
  const hingeWorld = wPos(hingeRoomX, h2, 0.92);
  const bedLiftPivot = new THREE.Group();
  bedLiftPivot.name = 'HydraulicBedLiftPivot';
  bedLiftPivot.position.set(hingeWorld.x, hingeWorld.y, hingeWorld.z);
  platformGroup.add(bedLiftPivot);

  const frameLen = 1.80;
  const frameWid = 1.62;
  const frameCenterX = 0.92;
  const railGeoLong = new THREE.BoxGeometry(frameLen, 0.032, 0.035);
  for (const lz of [-frameWid / 2, frameWid / 2]) {
    const rail = new THREE.Mesh(railGeoLong, hydraulicMetalMat);
    rail.position.set(frameCenterX, 0.008, lz);
    bedLiftPivot.add(rail);
  }
  const railGeoShort = new THREE.BoxGeometry(0.035, 0.032, frameWid);
  for (const lx of [0.02, frameLen]) {
    const cross = new THREE.Mesh(railGeoShort, hydraulicMetalMat);
    cross.position.set(lx, 0.008, 0);
    bedLiftPivot.add(cross);
  }
  for (let i = 0; i < 11; i++) {
    const sx = 0.14 + (i / 10) * (frameLen - 0.24);
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.014, frameWid - 0.06), platformOakMat);
    slat.position.set(sx, 0.012, 0);
    bedLiftPivot.add(slat);
  }

  // Pull-strap handle at the foot of the lifting mattress frame
  const strap = new THREE.Mesh(
    new THREE.TorusGeometry(0.045, 0.008, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x7b634b, roughness: 0.7 })
  );
  strap.rotation.y = Math.PI / 2;
  strap.rotation.z = -Math.PI / 2;
  strap.position.set(1.86, 0.03, 0);
  bedLiftPivot.add(strap);

  // KING-SIZE 1.8m x 2.0m MATTRESS & 5-STAR QUIET-LUXURY IVORY-LINEN & CASHMERE BEDDING
  const mattressMat = new THREE.MeshStandardMaterial({
    color: 0xf8f5ef,
    map: textures.linenColor,
    roughness: 0.90,
  });
  const duvetMat = new THREE.MeshStandardMaterial({
    color: 0xf3eee5, // Crisp 5-star warm ivory hotel linen duvet
    map: textures.linenColor,
    roughness: 0.90,
  });
  const runnerMat = new THREE.MeshStandardMaterial({
    color: 0xb6a796, // Refined cashmere-taupe woven bed throw runner
    map: textures.linenColor,
    roughness: 0.88,
  });
  const accentPillowMat = new THREE.MeshStandardMaterial({
    color: 0xd8cec0,
    roughness: 0.88,
  });
  const pillowMat = new THREE.MeshStandardMaterial({
    color: 0xfcfaf6,
    roughness: 0.84,
  });

  const mw = 1.88;
  const md = 1.68;
  const mr = 0.09;
  const mShape = new THREE.Shape();
  mShape.moveTo(-mw / 2 + mr, -md / 2);
  mShape.lineTo(mw / 2 - mr, -md / 2);
  mShape.absarc(mw / 2 - mr, -md / 2 + mr, mr, -Math.PI / 2, 0, false);
  mShape.lineTo(mw / 2, md / 2 - mr);
  mShape.absarc(mw / 2 - mr, md / 2 - mr, mr, 0, Math.PI / 2, false);
  mShape.lineTo(-mw / 2 + mr, md / 2);
  mShape.absarc(-mw / 2 + mr, md / 2 - mr, mr, Math.PI / 2, Math.PI, false);
  mShape.lineTo(-mw / 2, -md / 2 + mr);
  mShape.absarc(-mw / 2 + mr, -md / 2 + mr, mr, Math.PI, Math.PI * 1.5, false);

  const mattressGeo = new THREE.ExtrudeGeometry(mShape, {
    depth: BED_PLATFORM.mattressHeight - 0.04,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.024,
    bevelSegments: 3,
  });
  mattressGeo.rotateX(Math.PI / 2);

  const localMatX = 1.05 - hingeRoomX;
  const localMatZ = 0.95 - 0.92;
  const mattress = new THREE.Mesh(mattressGeo, mattressMat);
  mattress.position.set(localMatX, BED_PLATFORM.mattressHeight, localMatZ);
  mattress.castShadow = true;
  mattress.receiveShadow = true;
  bedLiftPivot.add(mattress);

  const localTopY = BED_PLATFORM.mattressHeight + 0.02;

  const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.068, 1.72), duvetMat);
  duvet.position.set(localMatX + 0.21, localTopY + 0.01, localMatZ);
  duvet.castShadow = true;
  duvet.receiveShadow = true;
  bedLiftPivot.add(duvet);

  const runner = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.072, 1.74), runnerMat);
  runner.position.set(localMatX + 0.56, localTopY + 0.02, localMatZ);
  runner.castShadow = true;
  bedLiftPivot.add(runner);

  // Two wide plush white King pillows + cashmere-taupe accent pillows + refined bolster
  const pillowGeo = new THREE.SphereGeometry(0.24, 18, 14);
  pillowGeo.scale(0.84, 0.34, 1.52);
  for (const pzOffset of [-0.42, 0.42]) {
    const p = new THREE.Mesh(pillowGeo, pillowMat);
    p.position.set(0.25, localTopY + 0.055, localMatZ + pzOffset);
    p.rotation.z = -0.18;
    p.castShadow = true;
    bedLiftPivot.add(p);

    const pFront = new THREE.Mesh(pillowGeo, accentPillowMat);
    pFront.scale.set(0.76, 0.85, 0.72);
    pFront.position.set(0.39, localTopY + 0.048, localMatZ + pzOffset * 0.94);
    pFront.rotation.z = -0.26;
    pFront.castShadow = true;
    bedLiftPivot.add(pFront);
  }

  const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.66, 16), runnerMat);
  bolster.rotation.x = Math.PI / 2;
  bolster.position.set(0.54, localTopY + 0.055, localMatZ);
  bolster.castShadow = true;
  bedLiftPivot.add(bolster);

  // --- SLEEK LOW-PROFILE QUIET-LUXURY L-SHAPED HEADBOARD (y: 0.50m -> 1.08m, ~42cm above mattress!) ---
  const hbBaseY = 0.50;
  const hbTopY = BED_PLATFORM.headboardTopY; // 1.08m
  const totalH = hbTopY - hbBaseY; // 0.58m sleek architectural height
  const cushionH = totalH - 0.06; // 0.52m tailored bouclé cushions framed inside walnut & brass rails

  const sconceGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d6,
    emissive: 0xffd79e,
    emissiveIntensity: 1.55,
    roughness: 0.25,
  });
  shelfLedMaterials.push(sconceGlowMat);

  // 1) WEST WALL LOW HEADBOARD WING (x = 0, z: 0.00 -> 1.82m)
  const wFramePos = wPos(0.014, hbBaseY + totalH / 2, b2.zMax / 2);
  const wFrame = new THREE.Mesh(new THREE.BoxGeometry(0.028, totalH, b2.zMax), smokedOakMat);
  wFrame.position.set(wFramePos.x, wFramePos.y, wFramePos.z);
  wFrame.castShadow = true;
  platformGroup.add(wFrame);

  // 6 Tailored Low-Profile Warm Greige-Taupe Bouclé Cushions along West wall
  const wChCount = 6;
  const wChSpan = (b2.zMax - 0.08) / wChCount;
  for (let i = 0; i < wChCount; i++) {
    const cz = 0.06 + (i + 0.5) * wChSpan;
    const cp = wPos(0.050, hbBaseY + totalH / 2, cz);
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.058, cushionH, wChSpan - 0.012),
      boucleUpholsteryMat
    );
    cushion.position.set(cp.x, cp.y, cp.z);
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    platformGroup.add(cushion);
  }

  // Razor-thin Brushed Champagne-Brass Top & Bottom Trim Rails on West headboard
  for (const ry of [hbBaseY + 0.010, hbTopY - 0.007]) {
    const rp = wPos(0.044, ry, b2.zMax / 2);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.014, b2.zMax + 0.006), champagneBrassMat);
    rail.position.set(rp.x, rp.y, rp.z);
    platformGroup.add(rail);
  }

  // Soft Warm Indirect Top LED Wash grazing the Jotun 1001 wall right above the low headboard
  const wLedPos = wPos(0.012, hbTopY + 0.008, b2.zMax / 2);
  const wLed = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, b2.zMax - 0.06), stepLedMat);
  wLed.position.set(wLedPos.x, wLedPos.y, wLedPos.z);
  platformGroup.add(wLed);

  // Minimalist Brushed Champagne-Brass & Warm Alabaster Bedside Wall Sconce (West wall, z = 1.62, y = 1.24m)
  const sconceP = wPos(0.025, 1.24, 1.62);
  const sconcePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.016, 18),
    champagneBrassMat
  );
  sconcePlate.rotation.z = Math.PI / 2;
  sconcePlate.position.set(sconceP.x, sconceP.y, sconceP.z);
  platformGroup.add(sconcePlate);

  const sconceStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.007, 0.007, 0.06, 12),
    champagneBrassMat
  );
  sconceStem.rotation.z = Math.PI / 2;
  sconceStem.position.set(sconceP.x + 0.032, sconceP.y, sconceP.z);
  platformGroup.add(sconceStem);

  const sconceGlobe = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 18, 14),
    sconceGlowMat
  );
  sconceGlobe.position.set(sconceP.x + 0.075, sconceP.y + 0.015, sconceP.z);
  platformGroup.add(sconceGlobe);

  // 2) NORTH WALL LOW HEADBOARD WING (z = 0, x: 0.00 -> 2.02m) - synced with North wall cutaway!
  const nFramePos = wPos(b2.xMax / 2, hbBaseY + totalH / 2, 0.014);
  const nFrame = new THREE.Mesh(new THREE.BoxGeometry(b2.xMax, totalH, 0.028), smokedOakMat);
  nFrame.position.set(nFramePos.x, nFramePos.y, nFramePos.z);
  nFrame.castShadow = true;
  northHeadboardGroup.add(nFrame);

  const nChCount = 7;
  const nChSpan = (b2.xMax - 0.10) / nChCount;
  for (let i = 0; i < nChCount; i++) {
    const cx = 0.08 + (i + 0.5) * nChSpan;
    const cp = wPos(cx, hbBaseY + totalH / 2, 0.050);
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(nChSpan - 0.012, cushionH, 0.058),
      boucleUpholsteryMat
    );
    cushion.position.set(cp.x, cp.y, cp.z);
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    northHeadboardGroup.add(cushion);
  }

  for (const ry of [hbBaseY + 0.010, hbTopY - 0.007]) {
    const rp = wPos(b2.xMax / 2, ry, 0.044);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(b2.xMax + 0.006, 0.014, 0.072), champagneBrassMat);
    rail.position.set(rp.x, rp.y, rp.z);
    northHeadboardGroup.add(rail);
  }

  const nLedPos = wPos(b2.xMax / 2, hbTopY + 0.008, 0.012);
  const nLed = new THREE.Mesh(new THREE.BoxGeometry(b2.xMax - 0.06, 0.008, 0.012), stepLedMat);
  nLed.position.set(nLedPos.x, nLedPos.y, nLedPos.z);
  northHeadboardGroup.add(nLed);

  platformGroup.add(northHeadboardGroup);

  return { platformGroup, northHeadboardGroup, bedLiftPivot, bedLiftStruts };
}

/**
 * Helper: Builds a sculpted hanging Electric Guitar (Superstrat style) facing North (-Z) on the South wall rack.
 */
function buildElectricGuitar(xRoom: number, yRoom: number, zWall: number): THREE.Group {
  const g = new THREE.Group();
  const pos = roomToWorld(xRoom, yRoom, zWall);
  g.position.set(pos.x, pos.y, pos.z);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e, // Metallic deep teal gamer/studio finish
    roughness: 0.24,
    metalness: 0.52,
  });
  const pickguardMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.35 });
  const mapleMat = new THREE.MeshStandardMaterial({ color: 0xe3c699, roughness: 0.48 });
  const fretboardMat = new THREE.MeshStandardMaterial({ color: 0x2a1f18, roughness: 0.6 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe0e6, roughness: 0.18, metalness: 0.92 });

  // Double-cutaway electric guitar silhouette
  const s = new THREE.Shape();
  s.moveTo(0, -0.22);
  s.bezierCurveTo(0.14, -0.22, 0.18, -0.10, 0.14, -0.01);
  s.bezierCurveTo(0.11, 0.06, 0.17, 0.14, 0.12, 0.20);
  s.bezierCurveTo(0.08, 0.22, 0.05, 0.14, 0.03, 0.14);
  s.lineTo(-0.03, 0.14);
  s.bezierCurveTo(-0.05, 0.14, -0.09, 0.26, -0.13, 0.23);
  s.bezierCurveTo(-0.18, 0.17, -0.11, 0.06, -0.14, -0.01);
  s.bezierCurveTo(-0.18, -0.10, -0.14, -0.22, 0, -0.22);

  const bodyGeo = new THREE.ExtrudeGeometry(s, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.set(0, -0.34, -0.068);
  body.castShadow = true;
  g.add(body);

  // Pickguard + 3 pickups + chrome bridge on front (-Z facing room)
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.006), pickguardMat);
  guard.position.set(0.01, -0.32, -0.078);
  g.add(guard);

  for (const py of [-0.25, -0.32, -0.39]) {
    const pickup = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.018, 0.01), chromeMat);
    pickup.position.set(0, py, -0.083);
    g.add(pickup);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.036, 0.012), chromeMat);
  bridge.position.set(0, -0.45, -0.082);
  g.add(bridge);

  // Neck + fretboard + headstock
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.56, 0.024), mapleMat);
  neck.position.set(0, 0.05, -0.048);
  g.add(neck);

  const board = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.52, 0.008), fretboardMat);
  board.position.set(0, 0.03, -0.062);
  g.add(board);

  const headstock = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.16, 0.02), bodyMat);
  headstock.position.set(0.012, 0.39, -0.048);
  headstock.rotation.z = -0.08;
  g.add(headstock);

  // 6 chrome tuning pegs
  for (let i = 0; i < 6; i++) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.022, 8), chromeMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(-0.032, 0.33 + i * 0.022, -0.048);
    g.add(peg);
  }

  // Wall Y-yoke hanger bracket gripping right beneath the headstock
  const yokeMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.4, metalness: 0.7 });
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.085), yokeMat);
  arm.position.set(0, 0.31, -0.03);
  g.add(arm);
  for (const sx of [-0.034, 0.034]) {
    const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 8), yokeMat);
    prong.rotation.x = Math.PI / 2;
    prong.position.set(sx, 0.31, -0.065);
    g.add(prong);
  }

  return g;
}

/**
 * Helper: Builds a Dreadnought Acoustic Guitar hanging on the South wall instrument rack.
 */
function buildAcousticGuitar(xRoom: number, yRoom: number, zWall: number): THREE.Group {
  const g = new THREE.Group();
  const pos = roomToWorld(xRoom, yRoom, zWall);
  g.position.set(pos.x, pos.y, pos.z);

  const spruceMat = new THREE.MeshStandardMaterial({ color: 0xdfb27c, roughness: 0.38, metalness: 0.04 });
  const mahoganyMat = new THREE.MeshStandardMaterial({ color: 0x6b3d24, roughness: 0.45 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x241913, roughness: 0.65 });
  const holeMat = new THREE.MeshStandardMaterial({ color: 0x120d0a, roughness: 0.95 });
  const yokeMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.4, metalness: 0.7 });

  // Classic figure-8 acoustic guitar body
  const s = new THREE.Shape();
  s.moveTo(0, -0.25);
  s.bezierCurveTo(0.18, -0.25, 0.21, -0.10, 0.14, 0.01);
  s.bezierCurveTo(0.11, 0.06, 0.16, 0.16, 0.12, 0.22);
  s.bezierCurveTo(0.07, 0.26, -0.07, 0.26, -0.12, 0.22);
  s.bezierCurveTo(-0.16, 0.16, -0.11, 0.06, -0.14, 0.01);
  s.bezierCurveTo(-0.21, -0.10, -0.18, -0.25, 0, -0.25);

  const bodyGeo = new THREE.ExtrudeGeometry(s, {
    depth: 0.092,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  const body = new THREE.Mesh(bodyGeo, mahoganyMat);
  body.position.set(0, -0.35, -0.118);
  body.castShadow = true;
  g.add(body);

  // Light spruce soundboard front face
  const topGeo = new THREE.ShapeGeometry(s);
  const topFace = new THREE.Mesh(topGeo, spruceMat);
  topFace.rotation.y = Math.PI;
  topFace.position.set(0, -0.35, -0.126);
  g.add(topFace);

  // Soundhole + rosette ring + wooden bridge
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.052, 24), holeMat);
  hole.rotation.y = Math.PI;
  hole.position.set(0, -0.27, -0.128);
  g.add(hole);

  const rosette = new THREE.Mesh(new THREE.RingGeometry(0.052, 0.064, 24), mahoganyMat);
  rosette.rotation.y = Math.PI;
  rosette.position.set(0, -0.27, -0.1285);
  g.add(rosette);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.028, 0.012), darkWoodMat);
  bridge.position.set(0, -0.44, -0.13);
  g.add(bridge);

  // Neck + headstock
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.50, 0.024), mahoganyMat);
  neck.position.set(0, 0.08, -0.095);
  g.add(neck);

  const board = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.48, 0.008), darkWoodMat);
  board.position.set(0, 0.05, -0.11);
  g.add(board);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.14, 0.022), darkWoodMat);
  head.position.set(0, 0.39, -0.095);
  g.add(head);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.12), yokeMat);
  arm.position.set(0, 0.31, -0.05);
  g.add(arm);

  return g;
}

/**
 * Helper: Builds a Warm Koa Concert Ukulele hanging on the right side of the instrument rack.
 */
function buildUkulele(xRoom: number, yRoom: number, zWall: number): THREE.Group {
  const g = new THREE.Group();
  const pos = roomToWorld(xRoom, yRoom, zWall);
  g.position.set(pos.x, pos.y, pos.z);

  const koaMat = new THREE.MeshStandardMaterial({ color: 0xb06d3c, roughness: 0.42 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.65 });
  const yokeMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.4, metalness: 0.7 });

  const s = new THREE.Shape();
  s.moveTo(0, -0.14);
  s.bezierCurveTo(0.10, -0.14, 0.12, -0.05, 0.08, 0.01);
  s.bezierCurveTo(0.06, 0.04, 0.09, 0.09, 0.07, 0.13);
  s.bezierCurveTo(0.04, 0.15, -0.04, 0.15, -0.07, 0.13);
  s.bezierCurveTo(-0.09, 0.09, -0.06, 0.04, -0.08, 0.01);
  s.bezierCurveTo(-0.12, -0.05, -0.10, -0.14, 0, -0.14);

  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(s, { depth: 0.058, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004 }),
    koaMat
  );
  body.position.set(0, -0.18, -0.092);
  body.castShadow = true;
  g.add(body);

  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.028, 18), darkMat);
  hole.rotation.y = Math.PI;
  hole.position.set(0, -0.14, -0.098);
  g.add(hole);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.28, 0.016), darkMat);
  neck.position.set(0, 0.06, -0.075);
  g.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.09, 0.016), koaMat);
  head.position.set(0, 0.23, -0.075);
  g.add(head);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.095), yokeMat);
  arm.position.set(0, 0.18, -0.04);
  g.add(arm);

  return g;
}

/**
 * 2. Enlarged Quiet-Luxury Vanity Dressing Table (0.86m wide)
 *    + Dedicated Contained Pro-Gamer L-Shaped PC Corner (RGB only at PC corner!)
 *    + Plush Architectural Woven Area Rug beneath PC Desk & Chair
 *    + Refined South Wall Instrument Display Rack (Giàn treo nhạc cụ + MIDI + Amp)
 */
function buildGamerAndMusicCorner(
  textures: ProceduralTextureSet,
  pcAccentMaterials: THREE.MeshStandardMaterial[],
  pcSecondaryMaterials: THREE.MeshStandardMaterial[],
  shelfLedMaterials: THREE.MeshStandardMaterial[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'LuxuryVanityAndGamerCorner';

  const wPos = (x: number, y: number, z: number) => roomToWorld(x, y, z);

  // Materials — Clear contrast between Quiet-Luxury Vanity (cream travertine + champagne brass + ivory bouclé)
  // and Contained Gaming PC Corner (matte charcoal + smoked oak + focused RGB)
  const travertineCreamMat = new THREE.MeshStandardMaterial({
    color: 0xf1eae0,
    roughness: 0.34,
    metalness: 0.04,
  });
  const vanityLacquerMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd3,
    roughness: 0.42,
    metalness: 0.04,
  });
  const champagneBrassMat = new THREE.MeshStandardMaterial({
    color: 0xd0b48a,
    roughness: 0.28,
    metalness: 0.82,
  });
  const ivoryBoucleMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    map: textures.linenColor,
    roughness: 0.92,
  });
  const deskCharcoalMat = new THREE.MeshStandardMaterial({
    color: 0x262930, // Matte dark-charcoal gaming desktop
    roughness: 0.42,
    metalness: 0.14,
  });
  const smokedOakMat = new THREE.MeshStandardMaterial({
    color: 0x7b634b,
    map: textures.woodMelamineColor,
    roughness: 0.48,
    metalness: 0.03,
  });
  const aluAccentMat = new THREE.MeshStandardMaterial({
    color: 0xcbd0d6,
    map: textures.aluPanelColor,
    roughness: 0.30,
    metalness: 0.65,
  });
  const acousticCharcoalMat = new THREE.MeshStandardMaterial({
    color: 0x2a2c32,
    bumpMap: textures.acousticFeltBump,
    bumpScale: 0.008,
    roughness: 0.94,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1b1d22,
    roughness: 0.34,
    metalness: 0.80,
  });
  const matteBlackMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.56,
    metalness: 0.18,
  });
  const warmLedMat = new THREE.MeshStandardMaterial({
    color: 0xffe4bc,
    emissive: 0xffd292,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  shelfLedMaterials.push(warmLedMat);

  const pcPrimaryRgbMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  pcAccentMaterials.push(pcPrimaryRgbMat);

  const pcSecondaryRgbMat = new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0xa855f7,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  pcSecondaryMaterials.push(pcSecondaryRgbMat);

  // =========================================================================
  // A) ENLARGED QUIET-LUXURY VANITY DRESSING TABLE (x: 0..0.58m, z: 1.84..2.70m — 86cm wide!)
  // =========================================================================
  const vBounds = FURNITURE_BOUNDS.vanityWing;
  const vZ0 = vBounds.zMin; // 1.84
  const vZ1 = vBounds.zMax; // 2.70
  const vW = vZ1 - vZ0; // 0.86m wide!
  const vDepth = vBounds.xMax; // 0.58m deep
  const vMidZ = (vZ0 + vZ1) / 2; // 2.27m
  const rVanity = DESK_ROUNDING.vanityOuterRadius; // 0.16m

  // 1) Rounded Cream-Travertine Vanity Tabletop (y = 0.720..0.754m, smooth NE corner!)
  function makeVanityTopShape(inset = 0): THREE.Shape {
    const s = new THREE.Shape();
    const xw = vDepth - inset;
    const zt = vZ0 + inset;
    const zb = vZ1 - 0.008; // Clean 8mm architectural shadow reveal before gaming desk
    const rv = Math.max(0.04, rVanity - inset);

    s.moveTo(0, -zb);
    s.lineTo(xw, -zb);
    s.lineTo(xw, -(zt + rv));
    s.absarc(xw - rv, -(zt + rv), rv, 0, Math.PI / 2, false);
    s.lineTo(0, -zt);
    s.closePath();
    return s;
  }

  const vanityTop = new THREE.Mesh(
    extrudeRoomShape(makeVanityTopShape(0), 0.034, 0.720, 0.005),
    travertineCreamMat
  );
  vanityTop.castShadow = true;
  vanityTop.receiveShadow = true;
  group.add(vanityTop);

  // Subtle brushed champagne-brass apron inlay trim wrapping the vanity top edge
  const vanityBrassTrim = new THREE.Mesh(
    extrudeRoomShape(makeVanityTopShape(0.008), 0.012, 0.708, 0.002),
    champagneBrassMat
  );
  group.add(vanityBrassTrim);

  // 2) Floating 2-Drawer Fluted Vanity Apron (y = 0.576..0.708m, keeping generous legroom underneath!)
  const vanityApron = new THREE.Mesh(
    extrudeRoomShape(makeVanityTopShape(0.022), 0.132, 0.576, 0.003),
    vanityLacquerMat
  );
  vanityApron.castShadow = true;
  vanityApron.receiveShadow = true;
  group.add(vanityApron);

  // Vertical luxury fluted reeding along the outer front face of the 2 vanity drawers
  const fluteCount = 16;
  for (let i = 0; i < fluteCount; i++) {
    const fz = vZ0 + 0.16 + (i / (fluteCount - 1)) * (vW - 0.22);
    const fp = wPos(vDepth - 0.018, 0.642, fz);
    const flute = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.118, 8),
      vanityLacquerMat
    );
    flute.position.set(fp.x, fp.y, fp.z);
    group.add(flute);
  }

  // Twin brushed champagne-brass slim bar drawer pulls (left & right vanity drawers)
  for (const pz of [vZ0 + 0.30, vZ0 + 0.62]) {
    const pp = wPos(vDepth - 0.006, 0.642, pz);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.14), champagneBrassMat);
    pull.position.set(pp.x, pp.y, pp.z);
    group.add(pull);
  }

  // Soft warm ambient LED glow under floating vanity apron
  const vanityLedP = wPos(0.18, 0.570, vMidZ);
  const vanityLed = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.008, vW - 0.18), warmLedMat);
  vanityLed.position.set(vanityLedP.x, vanityLedP.y, vanityLedP.z);
  group.add(vanityLed);

  // Slender brushed champagne-brass tapered side legs (at north & south ends of vanity)
  for (const [lx, lz] of [
    [0.36, vZ0 + 0.07],
    [0.08, vZ0 + 0.07],
    [0.48, vZ1 - 0.05],
    [0.08, vZ1 - 0.05],
  ] as const) {
    const lp = wPos(lx, 0.288, lz);
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.011, 0.576, 14),
      champagneBrassMat
    );
    leg.position.set(lp.x, lp.y, lp.z);
    leg.castShadow = true;
    group.add(leg);
  }

  // 3) Large Backlit Arched/Oval Champagne-Brass Vanity Mirror (centered at z = 2.27m, y = 1.34m!)
  const mirrorPos = wPos(0.016, 1.34, vMidZ);
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(mirrorPos.x, mirrorPos.y, mirrorPos.z);

  const mirrorHalo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.285, 0.285, 0.010, 36),
    warmLedMat
  );
  mirrorHalo.rotation.z = Math.PI / 2;
  mirrorHalo.scale.set(1.36, 1, 1); // Tall elegant oval (0.57m wide along Z x 0.77m tall along Y!)
  mirrorGroup.add(mirrorHalo);

  const mirrorBrassRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.272, 0.272, 0.020, 36),
    champagneBrassMat
  );
  mirrorBrassRim.rotation.z = Math.PI / 2;
  mirrorBrassRim.scale.set(1.36, 1, 1);
  mirrorBrassRim.position.x = 0.008;
  mirrorGroup.add(mirrorBrassRim);

  const mirrorGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.258, 0.258, 0.024, 36),
    new THREE.MeshPhysicalMaterial({
      color: 0xecf2f7,
      roughness: 0.04,
      metalness: 0.94,
      clearcoat: 0.9,
    })
  );
  mirrorGlass.rotation.z = Math.PI / 2;
  mirrorGlass.scale.set(1.36, 1, 1);
  mirrorGlass.position.x = 0.012;
  mirrorGroup.add(mirrorGlass);
  group.add(mirrorGroup);

  // 4) Sculpted Ivory Bouclé Vanity Stool with Brushed Champagne-Brass Plinth Ring (x = 0.45, z = 2.27m)
  const stoolGroup = new THREE.Group();
  const stoolWorld = wPos(0.45, 0, vMidZ);
  stoolGroup.position.set(stoolWorld.x, 0, stoolWorld.z);
  addContactShadow(stoolGroup, textures.contactShadow, 0.46, 0.46, 0, 0, 0.30);

  const stoolPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.165, 0.172, 0.045, 24),
    champagneBrassMat
  );
  stoolPlinth.position.y = 0.0225;
  stoolPlinth.castShadow = true;
  stoolGroup.add(stoolPlinth);

  const stoolBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.178, 0.34, 24),
    ivoryBoucleMat
  );
  stoolBody.position.y = 0.215;
  stoolBody.castShadow = true;
  stoolBody.receiveShadow = true;
  stoolGroup.add(stoolBody);

  const stoolTopCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.184, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    ivoryBoucleMat
  );
  stoolTopCap.scale.set(1, 0.24, 1);
  stoolTopCap.position.y = 0.382;
  stoolGroup.add(stoolTopCap);
  group.add(stoolGroup);

  // 5) Curated Quiet-Luxury Vanity Tabletop Styling (Brass Perfume Tray, Bottles, Vase & Jewelry Box)
  const deskTopY = 0.754;
  const trayP = wPos(0.24, deskTopY + 0.008, vZ0 + 0.18);
  const brassTray = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105, 0.10, 0.014, 24),
    champagneBrassMat
  );
  brassTray.position.set(trayP.x, trayP.y, trayP.z);
  group.add(brassTray);

  // 3 Sculpted Perfume Bottles on Brass Tray
  const perfumeSpecs: Array<[number, number, number, number, number]> = [
    [0.0, -0.02, 0.022, 0.088, 0xe8d5b7],
    [-0.04, 0.03, 0.018, 0.068, 0xf2d9d0],
    [0.042, 0.025, 0.016, 0.078, 0xd8c3a5],
  ];
  for (const [ox, oz, rad, h, hex] of perfumeSpecs) {
    const btl = new THREE.Mesh(
      new THREE.CylinderGeometry(rad, rad * 1.05, h, 14),
      new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.12, metalness: 0.08, clearcoat: 0.8 })
    );
    btl.position.set(trayP.x + ox, trayP.y + h / 2 + 0.007, trayP.z + oz);
    group.add(btl);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.65, rad * 0.65, 0.018, 12), champagneBrassMat);
    cap.position.set(trayP.x + ox, trayP.y + h + 0.015, trayP.z + oz);
    group.add(cap);
  }

  // Cream Ceramic Vase with Organic Dried Stems (South side of vanity)
  const vaseP = wPos(0.16, deskTopY + 0.095, vZ1 - 0.14);
  const vanityVase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.048, 0.19, 18),
    new THREE.MeshStandardMaterial({ color: 0xebe4d8, roughness: 0.42 })
  );
  vanityVase.position.set(vaseP.x, vaseP.y, vaseP.z);
  vanityVase.castShadow = true;
  group.add(vanityVase);

  const stemMat = new THREE.MeshStandardMaterial({ color: 0xbda98e, roughness: 0.86 });
  for (const [angZ, angX, h] of [
    [0.14, 0.12, 0.24],
    [-0.12, -0.10, 0.28],
    [0.04, -0.16, 0.22],
  ] as const) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, h, 6), stemMat);
    stem.position.set(vaseP.x, vaseP.y + 0.14, vaseP.z);
    stem.rotation.set(angX, 0, angZ);
    group.add(stem);
  }

  // Cream Leather Jewelry Box with Brass Clasp
  const jBoxP = wPos(0.32, deskTopY + 0.032, vZ1 - 0.18);
  const jBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.064, 0.19),
    new THREE.MeshStandardMaterial({ color: 0xf4efe7, roughness: 0.52 })
  );
  jBox.position.set(jBoxP.x, jBoxP.y, jBoxP.z);
  jBox.castShadow = true;
  group.add(jBox);
  const jClasp = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.034), champagneBrassMat);
  jClasp.position.set(jBoxP.x + 0.076, jBoxP.y + 0.005, jBoxP.z);
  group.add(jClasp);

  // =========================================================================
  // B) PLUSH ARCHITECTURAL WOVEN AREA RUG BENEATH PC DESK & GAMING CHAIR!
  // =========================================================================
  const rugB = FURNITURE_BOUNDS.pcDeskRug; // x: 0.48..2.12 (1.64m), z: 2.66..4.14 (1.48m)
  const rugW = rugB.xMax - rugB.xMin;
  const rugD = rugB.zMax - rugB.zMin;
  const rugH = 0.010;
  const rugCenter = wPos((rugB.xMin + rugB.xMax) / 2, rugH / 2 + 0.001, (rugB.zMin + rugB.zMax) / 2);

  const rugEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x7a7267, // Woven stone-taupe stitched binding edge
    roughness: 0.94,
    metalness: 0.0,
  });
  const rugTopMat = new THREE.MeshStandardMaterial({
    map: textures.rugColor,
    bumpMap: textures.rugBump,
    bumpScale: 0.006,
    roughness: 0.94,
    metalness: 0.0,
  });

  // BoxGeometry material array: [+x, -x, +y (top woven face!), -y, +z, -z]
  const pcAreaRug = new THREE.Mesh(new THREE.BoxGeometry(rugW, rugH, rugD), [
    rugEdgeMat,
    rugEdgeMat,
    rugTopMat,
    rugEdgeMat,
    rugEdgeMat,
    rugEdgeMat,
  ]);
  pcAreaRug.position.set(rugCenter.x, rugCenter.y, rugCenter.z);
  pcAreaRug.receiveShadow = true;
  group.add(pcAreaRug);

  // =========================================================================
  // C) CONTAINED PRO-GAMER ROUNDED L-SHAPED PC DESK (z: 2.70..4.20m + South return!)
  // =========================================================================
  const pcZStart = FURNITURE_BOUNDS.pcDeskWest.zMin; // 2.70m
  const xWest = FURNITURE_BOUNDS.pcDeskWest.xMax; // 0.62m
  const xSouthEnd = FURNITURE_BOUNDS.pcDeskSouth.xMax; // 1.72m
  const zSouthFront = FURNITURE_BOUNDS.pcDeskSouth.zMin; // 3.64m
  const zBot = ROOM.length; // 4.20m

  const rInner = DESK_ROUNDING.innerLRadius; // 0.16m
  const rSouthEnd = DESK_ROUNDING.southReturnOuterRadius; // 0.24m

  function makePcDeskShape(inset = 0): THREE.Shape {
    const s = new THREE.Shape();
    const xse = xSouthEnd - inset;
    const zsf = zSouthFront + inset;
    const xw = xWest - inset;
    const zt = pcZStart + inset;
    const rse = Math.max(0.04, rSouthEnd - inset);
    const ri = Math.max(0.04, rInner + inset);
    const rFront = Math.max(0.02, 0.04 - inset * 0.5);

    s.moveTo(0, -zBot);
    s.lineTo(xse, -zBot);
    s.lineTo(xse, -(zsf + rse));
    s.absarc(xse - rse, -(zsf + rse), rse, 0, Math.PI / 2, false);
    s.lineTo(xw + ri, -zsf);
    s.absarc(xw + ri, -(zsf - ri), ri, Math.PI * 1.5, Math.PI, true);
    s.lineTo(xw, -(zt + rFront));
    s.absarc(xw - rFront, -(zt + rFront), rFront, 0, Math.PI / 2, false);
    s.lineTo(0, -zt);
    s.closePath();
    return s;
  }

  const deskMesh = new THREE.Mesh(
    extrudeRoomShape(makePcDeskShape(0), 0.038, 0.716, 0.004),
    deskCharcoalMat
  );
  deskMesh.castShadow = true;
  deskMesh.receiveShadow = true;
  group.add(deskMesh);

  // Recessed RGB Underglow LED Lip STRICTLY on the PC gaming desk (does NOT extend to vanity!)
  const deskRgbLip = new THREE.Mesh(
    extrudeRoomShape(makePcDeskShape(0.012), 0.010, 0.706, 0),
    pcPrimaryRgbMat
  );
  group.add(deskRgbLip);

  // Under-PC-Desk 3-Drawer Matte-Black/Alu Pedestal neatly separating vanity & PC legroom (z: 2.72..3.00m)
  const chestPos = wPos(0.29, 0.355, 2.86);
  const chestBody = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.71, 0.28), matteBlackMat);
  chestBody.position.set(chestPos.x, chestPos.y, chestPos.z);
  chestBody.castShadow = true;
  group.add(chestBody);

  for (const gy of [0.16, 0.36, 0.56]) {
    const fp = wPos(0.564, gy, 2.86);
    const drawerFront = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.175, 0.25), aluAccentMat);
    drawerFront.position.set(fp.x, fp.y, fp.z);
    group.add(drawerFront);
  }

  for (const [lx, lz] of [
    [1.46, 3.82],
    [1.46, 4.10],
    [0.08, 4.08],
  ] as const) {
    const lp = wPos(lx, 0.355, lz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.020, 0.71, 16), darkMetalMat);
    leg.position.set(lp.x, lp.y, lp.z);
    leg.castShadow = true;
    group.add(leg);
  }

  // =========================================================================
  // D) CONTAINED GAMING ACOUSTIC WALL + HEXAGONAL RGB + PEGBOARD + FLOATING SHELVES (z: 2.72..4.06m)
  // =========================================================================
  const pcWallFeltPos = wPos(0.012, 1.64, 3.39);
  const pcWallFelt = new THREE.Mesh(new THREE.BoxGeometry(0.024, 1.76, 1.34), acousticCharcoalMat);
  pcWallFelt.position.set(pcWallFeltPos.x, pcWallFeltPos.y, pcWallFeltPos.z);
  group.add(pcWallFelt);

  // Slim Smoked-Oak Acoustic Slats framing left & right edges of the contained PC gaming zone
  for (let i = 0; i < 3; i++) {
    const sz = 2.74 + i * 0.044;
    const sp = wPos(0.028, 1.64, sz);
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.016, 1.74, 0.024), smokedOakMat);
    slat.position.set(sp.x, sp.y, sp.z);
    group.add(slat);
  }
  for (let i = 0; i < 3; i++) {
    const sz = 3.94 + i * 0.044;
    const sp = wPos(0.028, 1.64, sz);
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.016, 1.74, 0.024), smokedOakMat);
    slat.position.set(sp.x, sp.y, sp.z);
    group.add(slat);
  }

  // 7 Modular Hexagonal RGB Ambient Light Panels clustered tightly above triple monitors
  const hexTileGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.018, 6);
  hexTileGeo.rotateZ(Math.PI / 2);
  const hexCoords: Array<[number, number, boolean]> = [
    [3.20, 1.44, true],
    [3.35, 1.53, false],
    [3.50, 1.44, true],
    [3.65, 1.53, false],
    [3.80, 1.44, true],
    [3.28, 1.68, true],
    [3.58, 1.68, false],
  ];
  for (const [hz, hy, primary] of hexCoords) {
    const hp = wPos(0.032, hy, hz);
    const hexMesh = new THREE.Mesh(hexTileGeo, primary ? pcPrimaryRgbMat : pcSecondaryRgbMat);
    hexMesh.position.set(hp.x, hp.y, hp.z);
    group.add(hexMesh);
  }

  // Compact Matte-Black Gamer Pegboard at z: 2.86..3.12m, y: 1.26..1.70m
  const pegPos = wPos(0.034, 1.48, 2.98);
  const pegboard = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.42, 0.28), matteBlackMat);
  pegboard.position.set(pegPos.x, pegPos.y, pegPos.z);
  group.add(pegboard);

  // Hanging Wireless Gamepad Controller
  const padPos = wPos(0.054, 1.56, 2.92);
  const padBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.064, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 })
  );
  padBody.position.set(padPos.x, padPos.y, padPos.z);
  group.add(padBody);
  const padGlow = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.04), pcPrimaryRgbMat);
  padGlow.position.set(padPos.x + 0.005, padPos.y + 0.014, padPos.z);
  group.add(padGlow);

  // Hanging Over-Ear RGB Gaming Headset
  const hsPos = wPos(0.056, 1.42, 3.04);
  const hsBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.062, 0.011, 10, 18, Math.PI),
    matteBlackMat
  );
  hsBand.rotation.y = Math.PI / 2;
  hsBand.position.set(hsPos.x, hsPos.y + 0.036, hsPos.z);
  group.add(hsBand);
  for (const ez of [-0.058, 0.058]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.024, 14), matteBlackMat);
    cup.rotation.x = Math.PI / 2;
    cup.position.set(hsPos.x, hsPos.y, hsPos.z + ez);
    group.add(cup);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.004, 8, 16), pcSecondaryRgbMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(hsPos.x + 0.013, hsPos.y, hsPos.z + ez);
    group.add(ring);
  }

  // 2 Sleek Open Floating Shelves strictly over the PC corner (y = 1.90m & y = 2.26m)
  const shDepth = 0.24;
  const shR = 0.055;
  function makeFloatingShelfShape(z0: number, z1: number): THREE.Shape {
    const s = new THREE.Shape();
    s.moveTo(0, -z1);
    s.lineTo(shDepth - shR, -z1);
    s.absarc(shDepth - shR, -(z1 - shR), shR, Math.PI * 1.5, Math.PI * 2, false);
    s.lineTo(shDepth, -(z0 + shR));
    s.absarc(shDepth - shR, -(z0 + shR), shR, 0, Math.PI / 2, false);
    s.lineTo(0, -z0);
    s.closePath();
    return s;
  }

  const shelfTiers = [
    { y: 1.90, z0: 2.76, z1: 4.02, mat: pcPrimaryRgbMat },
    { y: 2.26, z0: 2.94, z1: 3.96, mat: pcSecondaryRgbMat },
  ];
  for (const tier of shelfTiers) {
    const shMesh = new THREE.Mesh(
      extrudeRoomShape(makeFloatingShelfShape(tier.z0, tier.z1), 0.034, tier.y, 0.004),
      deskCharcoalMat
    );
    shMesh.castShadow = true;
    group.add(shMesh);

    const len = tier.z1 - tier.z0 - 0.14;
    const ledP = wPos(0.055, tier.y - 0.006, (tier.z0 + tier.z1) / 2);
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.008, len), tier.mat);
    ledStrip.position.set(ledP.x, ledP.y, ledP.z);
    group.add(ledStrip);
  }

  // Curated gamer collectibles & plant on the open PC shelves
  const collectorBoxes: Array<[number, number, number, number, number, number, number]> = [
    [0.13, 2.02, 3.80, 0.18, 0.17, 0.24, 0x1e293b],
    [0.13, 2.01, 3.48, 0.16, 0.15, 0.22, 0x3b1d5a],
    [0.13, 2.38, 3.66, 0.18, 0.16, 0.26, 0x134e4a],
  ];
  for (const [bx, by, bz, bw, bh, bd, col] of collectorBoxes) {
    const p = wPos(bx, by, bz);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.25 })
    );
    box.position.set(p.x, p.y, p.z);
    group.add(box);
  }

  for (const [fz, col] of [
    [2.96, 0x38bdf8],
    [3.14, 0xf43f5e],
    [3.28, 0xe2e8f0],
  ] as const) {
    const fp = wPos(0.13, 1.94, fz);
    const figMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.32, metalness: 0.35 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 0.10, 12), figMat);
    body.position.set(fp.x, fp.y + 0.05, fp.z);
    group.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), figMat);
    head.position.set(fp.x, fp.y + 0.125, fp.z);
    group.add(head);
  }

  const lushMat = new THREE.MeshStandardMaterial({ color: 0x3e6b34, roughness: 0.74 });
  const potP = wPos(0.14, 2.34, 3.12);
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.054, 0.044, 0.10, 14),
    new THREE.MeshStandardMaterial({ color: 0x2d3036, roughness: 0.6 })
  );
  pot.position.set(potP.x, potP.y, potP.z);
  group.add(pot);
  for (const [vx, vy, vz, vr] of [
    [0, 0.07, 0, 0.066],
    [0.05, 0.03, 0.03, 0.048],
    [0.08, -0.04, -0.02, 0.04],
  ] as const) {
    const lf = new THREE.Mesh(new THREE.SphereGeometry(vr, 10, 8), lushMat);
    lf.position.set(potP.x + vx, potP.y + vy, potP.z + vz);
    group.add(lf);
  }

  // =========================================================================
  // E) TRIPLE-MONITOR PRO GAMING RIG + MIC + STUDIO SPEAKERS + GLASS RGB PC
  // =========================================================================
  const pcCenterZ = 3.44;

  // Extended Desk Mat
  const matPos = wPos(0.39, deskTopY + 0.003, pcCenterZ);
  const deskMat = new THREE.Mesh(
    new THREE.BoxGeometry(0.33, 0.005, 0.88),
    new THREE.MeshStandardMaterial({ color: 0x11141c, roughness: 0.92 })
  );
  deskMat.position.set(matPos.x, matPos.y, matPos.z);
  group.add(deskMat);

  // Custom RGB Mechanical Keyboard + Wireless Gaming Mouse
  const kbPos = wPos(0.39, deskTopY + 0.014, pcCenterZ + 0.04);
  const kbBase = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, 0.34), matteBlackMat);
  kbBase.position.set(kbPos.x, kbPos.y, kbPos.z);
  group.add(kbBase);
  const kbGlow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.006, 0.31), pcPrimaryRgbMat);
  kbGlow.position.set(kbPos.x, kbPos.y + 0.01, kbPos.z);
  group.add(kbGlow);

  const mousePos = wPos(0.40, deskTopY + 0.016, pcCenterZ - 0.28);
  const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.030, 12, 10), matteBlackMat);
  mouse.scale.set(1.5, 0.62, 0.92);
  mouse.position.set(mousePos.x, mousePos.y, mousePos.z);
  group.add(mouse);
  const mouseGlow = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.008, 0.01), pcSecondaryRgbMat);
  mouseGlow.position.set(mousePos.x, mousePos.y + 0.014, mousePos.z);
  group.add(mouseGlow);

  // Compact USB Audio Interface
  const ifacePos = wPos(0.34, deskTopY + 0.022, 2.86);
  const iface = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.040, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.32, metalness: 0.65 })
  );
  iface.position.set(ifacePos.x, ifacePos.y, ifacePos.z);
  group.add(iface);

  // Dual Compact Studio Monitor Speakers flanking triple screens cleanly inside PC corner
  const wooferMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.2 });
  for (const [sz, yaw] of [
    [2.78, 0.34],
    [4.04, -0.36],
  ] as const) {
    const spkG = new THREE.Group();
    const sp = wPos(0.22, deskTopY + 0.11, sz);
    spkG.position.set(sp.x, sp.y, sp.z);
    spkG.rotation.y = yaw;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.21, 0.13), matteBlackMat);
    cab.castShadow = true;
    spkG.add(cab);
    const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.012, 18), wooferMat);
    woofer.rotation.z = Math.PI / 2;
    woofer.position.set(0.068, -0.036, 0);
    spkG.add(woofer);
    const tweeter = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 14), darkMetalMat);
    tweeter.rotation.z = Math.PI / 2;
    tweeter.position.set(0.068, 0.048, 0);
    spkG.add(tweeter);
    group.add(spkG);
  }

  // Triple-Monitor Articulated Rig centered at z = 3.44m
  const armPolePos = wPos(0.13, deskTopY + 0.19, pcCenterZ);
  const armPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.38, 12), darkMetalMat);
  armPole.position.set(armPolePos.x, armPolePos.y, armPolePos.z);
  group.add(armPole);

  const monitors = [
    { x: 0.22, z: 3.01, w: 0.40, h: 0.26, yaw: 0.24, tex: textures.monitorLeftColor, bar: false },
    { x: 0.17, z: 3.44, w: 0.52, h: 0.30, yaw: 0.0, tex: textures.monitorMainColor, bar: true },
    { x: 0.22, z: 3.87, w: 0.40, h: 0.26, yaw: -0.24, tex: textures.monitorRightColor, bar: false },
  ];
  for (const m of monitors) {
    const mGroup = new THREE.Group();
    const mp = wPos(m.x, deskTopY + 0.30, m.z);
    mGroup.position.set(mp.x, mp.y, mp.z);
    mGroup.rotation.y = m.yaw;

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.022, m.h, m.w), matteBlackMat);
    bezel.castShadow = true;
    mGroup.add(bezel);

    const bias = new THREE.Mesh(new THREE.BoxGeometry(0.01, m.h * 0.72, m.w * 0.78), pcSecondaryRgbMat);
    bias.position.x = -0.012;
    mGroup.add(bias);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(m.w - 0.016, m.h - 0.016),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: m.tex,
        emissive: 0xffffff,
        emissiveMap: m.tex,
        emissiveIntensity: 0.72,
        roughness: 0.18,
      })
    );
    screen.rotation.y = Math.PI / 2;
    screen.position.x = 0.012;
    mGroup.add(screen);

    if (m.bar) {
      const lightBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.011, 0.34, 12),
        darkMetalMat
      );
      lightBar.rotation.x = Math.PI / 2;
      lightBar.position.set(0.02, m.h / 2 + 0.016, 0);
      mGroup.add(lightBar);
    }
    group.add(mGroup);
  }

  // Boom-Arm Studio Streaming Microphone clamped inside PC corner (z = 2.86m)
  const micClampP = wPos(0.14, deskTopY + 0.02, 2.86);
  const micArm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 8), darkMetalMat);
  micArm1.position.set(micClampP.x + 0.06, micClampP.y + 0.15, micClampP.z + 0.07);
  micArm1.rotation.z = -0.32;
  micArm1.rotation.x = 0.40;
  group.add(micArm1);
  const micArm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.30, 8), darkMetalMat);
  micArm2.position.set(micClampP.x + 0.21, micClampP.y + 0.22, micClampP.z + 0.24);
  micArm2.rotation.z = -1.25;
  micArm2.rotation.y = -0.45;
  group.add(micArm2);
  const micBody = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.11, 14), matteBlackMat);
  micBody.position.set(micClampP.x + 0.30, micClampP.y + 0.19, micClampP.z + 0.32);
  micBody.rotation.z = 0.35;
  group.add(micBody);
  const micRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 8, 16), pcPrimaryRgbMat);
  micRing.rotation.x = Math.PI / 2;
  micRing.position.set(micClampP.x + 0.30, micClampP.y + 0.17, micClampP.z + 0.32);
  group.add(micRing);

  // Showcase Panoramic Tempered-Glass RGB Gaming PC Tower on rounded South L-return!
  const pcWorld = wPos(1.06, deskTopY, 3.92);
  const pcGroup = new THREE.Group();
  pcGroup.position.set(pcWorld.x, pcWorld.y, pcWorld.z);

  const pcCase = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.46, 0.25), matteBlackMat);
  pcCase.position.y = 0.23;
  pcCase.castShadow = true;
  pcGroup.add(pcCase);

  const glassFront = new THREE.Mesh(
    new THREE.PlaneGeometry(0.40, 0.41),
    new THREE.MeshStandardMaterial({
      color: 0x09101d,
      roughness: 0.10,
      metalness: 0.78,
      transparent: true,
      opacity: 0.65,
    })
  );
  glassFront.rotation.y = Math.PI;
  glassFront.position.set(0, 0.23, -0.127);
  pcGroup.add(glassFront);

  for (let i = 0; i < 3; i++) {
    const fan = new THREE.Mesh(
      new THREE.TorusGeometry(0.046, 0.007, 8, 22),
      i === 1 ? pcSecondaryRgbMat : pcPrimaryRgbMat
    );
    fan.position.set(0.12, 0.10 + i * 0.12, -0.12);
    pcGroup.add(fan);
  }
  const aioPump = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.016, 18), pcSecondaryRgbMat);
  aioPump.rotation.x = Math.PI / 2;
  aioPump.position.set(-0.07, 0.29, -0.118);
  pcGroup.add(aioPump);

  const gpuStrip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.014, 0.012), pcPrimaryRgbMat);
  gpuStrip.position.set(-0.06, 0.19, -0.118);
  pcGroup.add(gpuStrip);
  group.add(pcGroup);

  // =========================================================================
  // F) PRO GAMING CHAIR RESTING CLEANLY ON TOP OF THE WOVEN PC AREA RUG
  // =========================================================================
  const chair = new THREE.Group();
  const chairPos = wPos(1.12, rugH + 0.001, 3.38);
  chair.position.set(chairPos.x, chairPos.y, chairPos.z);
  chair.rotation.y = -0.18;
  addContactShadow(chair, textures.contactShadow, 0.72, 0.72, 0, 0, 0.34);

  const leatherBlackMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.48, metalness: 0.08 });
  const bolsterGreyMat = new THREE.MeshStandardMaterial({ color: 0x2e323c, roughness: 0.55 });

  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.024, 0.032), darkMetalMat);
    spoke.position.set(Math.cos(ang) * 0.14, 0.062, Math.sin(ang) * 0.14);
    spoke.rotation.y = -ang;
    chair.add(spoke);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.024, 12), matteBlackMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(Math.cos(ang) * 0.27, 0.026, Math.sin(ang) * 0.27);
    chair.add(wheel);
  }
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.34, 14), darkMetalMat);
  piston.position.y = 0.24;
  chair.add(piston);

  const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.085, 0.48), leatherBlackMat);
  seatCushion.position.set(0, 0.44, 0);
  seatCushion.castShadow = true;
  chair.add(seatCushion);

  for (const bz of [-0.24, 0.24]) {
    const seatWing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.06), bolsterGreyMat);
    seatWing.position.set(0, 0.47, bz);
    chair.add(seatWing);
  }

  const backMain = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.82, 0.44), leatherBlackMat);
  backMain.position.set(0.24, 0.86, 0);
  backMain.rotation.z = -0.14;
  backMain.castShadow = true;
  chair.add(backMain);

  for (const bz of [-0.22, 0.22]) {
    const backBolster = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.06), bolsterGreyMat);
    backBolster.position.set(0.21, 0.84, bz);
    backBolster.rotation.z = -0.14;
    chair.add(backBolster);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.62, 0.012), pcPrimaryRgbMat);
    trim.position.set(0.165, 0.84, bz * 0.9);
    trim.rotation.z = -0.14;
    chair.add(trim);
  }

  const neckPillow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.24), bolsterGreyMat);
  neckPillow.position.set(0.23, 1.16, 0);
  chair.add(neckPillow);

  const lumbarPillow = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.13, 0.30), bolsterGreyMat);
  lumbarPillow.position.set(0.14, 0.62, 0);
  chair.add(lumbarPillow);

  for (const az of [-0.265, 0.265]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.032), darkMetalMat);
    post.position.set(0.04, 0.55, az);
    chair.add(post);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.028, 0.078), matteBlackMat);
    pad.position.set(0.02, 0.675, az);
    chair.add(pad);
  }
  group.add(chair);

  // =========================================================================
  // G) REFINED SOUTH WALL ACOUSTIC INSTRUMENT RACK (Warm Walnut + Champagne-Brass Trim)
  // =========================================================================
  const rackW = 1.60;
  const rackH = 1.54;
  const rackCenterX = 1.50;
  const rackCenterY = 1.67;

  const rackFeltP = wPos(rackCenterX, rackCenterY, ROOM.length - 0.015);
  const rackFelt = new THREE.Mesh(new THREE.BoxGeometry(rackW, rackH, 0.024), acousticCharcoalMat);
  rackFelt.position.set(rackFeltP.x, rackFeltP.y, rackFeltP.z);
  group.add(rackFelt);

  const rackSlatCount = 24;
  for (let i = 0; i < rackSlatCount; i++) {
    const sx = 0.74 + (i / (rackSlatCount - 1)) * (rackW - 0.08);
    const sp = wPos(sx, rackCenterY, ROOM.length - 0.032);
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.028, rackH - 0.04, 0.016), smokedOakMat);
    slat.position.set(sp.x, sp.y, sp.z);
    group.add(slat);
  }

  // Brushed Champagne-Brass Top & Bottom Frame Caps + Warm Indirect LED Halo
  for (const ry of [rackCenterY + rackH / 2 + 0.008, rackCenterY - rackH / 2 - 0.008]) {
    const capP = wPos(rackCenterX, ry, ROOM.length - 0.024);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(rackW + 0.02, 0.016, 0.042), champagneBrassMat);
    cap.position.set(capP.x, capP.y, capP.z);
    group.add(cap);
  }
  const rackTopLedP = wPos(rackCenterX, rackCenterY + rackH / 2 + 0.022, ROOM.length - 0.016);
  const rackTopLed = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.06, 0.01, 0.012), warmLedMat);
  rackTopLed.position.set(rackTopLedP.x, rackTopLedP.y, rackTopLedP.z);
  group.add(rackTopLed);

  const railP = wPos(rackCenterX, 2.18, ROOM.length - 0.046);
  const hangerRail = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.10, 0.055, 0.022), darkMetalMat);
  hangerRail.position.set(railP.x, railP.y, railP.z);
  group.add(hangerRail);

  group.add(buildElectricGuitar(1.06, 1.88, ROOM.length - 0.035));
  group.add(buildAcousticGuitar(1.58, 1.88, ROOM.length - 0.035));
  group.add(buildUkulele(2.06, 2.00, ROOM.length - 0.035));

  const midiShelfP = wPos(1.94, 1.04, ROOM.length - 0.14);
  const midiShelf = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.028, 0.24), smokedOakMat);
  midiShelf.position.set(midiShelfP.x, midiShelfP.y, midiShelfP.z);
  midiShelf.castShadow = true;
  group.add(midiShelf);

  const midiBodyP = wPos(1.94, 1.078, ROOM.length - 0.14);
  const midiBody = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.044, 0.18), matteBlackMat);
  midiBody.position.set(midiBodyP.x, midiBodyP.y, midiBodyP.z);
  group.add(midiBody);

  const whiteKeys = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.016, 0.095),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
  );
  whiteKeys.position.set(midiBodyP.x - 0.05, midiBodyP.y + 0.022, midiBodyP.z - 0.032);
  group.add(whiteKeys);
  for (let k = 0; k < 12; k++) {
    if (k % 7 === 2 || k % 7 === 6) continue;
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, 0.055), matteBlackMat);
    bk.position.set(midiBodyP.x - 0.25 + k * 0.038, midiBodyP.y + 0.032, midiBodyP.z - 0.014);
    group.add(bk);
  }
  for (let p = 0; p < 4; p++) {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.008, 0.024),
      champagneBrassMat
    );
    pad.position.set(midiBodyP.x + 0.21 + (p % 2) * 0.032, midiBodyP.y + 0.025, midiBodyP.z - 0.02 + Math.floor(p / 2) * 0.034);
    group.add(pad);
  }

  // Practice Guitar Amp sitting cleanly near South wall (partially overlaps rug corner edge smoothly)
  const ampP = wPos(1.94, rugH + 0.001, ROOM.length - 0.18);
  const ampGroup = new THREE.Group();
  ampGroup.position.set(ampP.x, ampP.y, ampP.z);
  addContactShadow(ampGroup, textures.contactShadow, 0.42, 0.30, 0, 0, 0.34);

  const ampCab = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.22), matteBlackMat);
  ampCab.position.y = 0.19;
  ampCab.castShadow = true;
  ampGroup.add(ampCab);

  const ampGrill = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.26, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x35373d, bumpMap: textures.acousticFeltBump, bumpScale: 0.01, roughness: 0.92 })
  );
  ampGrill.position.set(0, 0.16, -0.112);
  ampGroup.add(ampGrill);

  const ampGoldPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.065, 0.014),
    champagneBrassMat
  );
  ampGoldPanel.position.set(0, 0.33, -0.112);
  ampGroup.add(ampGoldPanel);
  group.add(ampGroup);

  return group;
}

/**
 * 3. Brushed-Alu Composite Sliding-Door Main Wardrobe (Tủ quần áo tấm Alu cửa lùa ray trượt)
 *    + Curved Outer Corner Display Shelves along East 4.2m Wall!
 */
function buildAluSlidingWardrobe(
  textures: ProceduralTextureSet,
  shelfLedMaterials: THREE.MeshStandardMaterial[],
  wardrobeSlidingDoors: SlidingDoorHandle[]
): THREE.Group {
  const closed = FURNITURE_BOUNDS.mainWardrobeClosed;
  const curved = FURNITURE_BOUNDS.mainWardrobeCurved;
  const group = new THREE.Group();
  group.name = 'AluSlidingMainWardrobe';

  const totalH = ROOM.soffitHeight; // 2.60m
  const depth = closed.xMax - closed.xMin; // 0.56m
  const closedLen = closed.zMax - closed.zMin; // 2.36m
  const curveLen = curved.zMax - curved.zMin; // 0.40m

  // Brushed Satin Aluminum Composite Panel (Tấm Alu xước ánh kim cao cấp)
  const aluPanelMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d2,
    map: textures.aluPanelColor,
    bumpMap: textures.aluPanelBump,
    bumpScale: 0.004,
    roughness: 0.30,
    metalness: 0.64,
  });
  const aluDarkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x202226, // Matte-black anodized aluminum frame & track extrusions
    roughness: 0.32,
    metalness: 0.82,
  });
  const interiorCarcassMat = new THREE.MeshStandardMaterial({
    color: 0x3b3936,
    roughness: 0.62,
    metalness: 0.08,
  });
  const oakShelfMat = new THREE.MeshStandardMaterial({
    color: 0xb69c7e,
    map: textures.woodMelamineColor,
    roughness: 0.48,
    metalness: 0.04,
  });
  const chromeRodMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const ledStripMat = new THREE.MeshStandardMaterial({
    color: 0xffe4be,
    emissive: 0xffcf8b,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });
  shelfLedMaterials.push(ledStripMat);

  const wPos = (x: number, y: number, z: number) => roomToWorld(x, y, z);

  // Soft floor contact shadow
  const shadowC = wPos(closed.xMin + depth / 2 - 0.04, 0, (closed.zMin + curved.zMax) / 2);
  addContactShadow(
    group,
    textures.contactShadow,
    depth + 0.16,
    curved.zMax - closed.zMin + 0.14,
    shadowC.x,
    shadowC.z,
    0.36
  );

  // --- HOLLOW WARDROBE CARCASS WITH DETAILED CLOSET INTERIOR (Visible when sliding doors open!) ---
  // Back panel against East wall
  const backP = wPos(closed.xMax - 0.015, totalH / 2, closedLen / 2);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.028, totalH, closedLen), interiorCarcassMat);
  backWall.position.set(backP.x, backP.y, backP.z);
  group.add(backWall);

  // North end, South divider (separating closed section from curved shelves), & Center partition
  for (const pz of [closed.zMin + 0.014, closedLen / 2, closed.zMax - 0.014]) {
    const p = wPos(closed.xMin + depth / 2, totalH / 2, pz);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(depth, totalH, 0.026), aluPanelMat);
    panel.position.set(p.x, p.y, p.z);
    panel.castShadow = true;
    panel.receiveShadow = true;
    group.add(panel);
  }

  // Top & Bottom horizontal Alu carcass caps + Dual Recessed Anodized Black Sliding Tracks (ray trượt trên/dưới)
  for (const py of [0.04, totalH - 0.025]) {
    const p = wPos(closed.xMin + depth / 2, py, closedLen / 2);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(depth, 0.05, closedLen), aluPanelMat);
    cap.position.set(p.x, p.y, p.z);
    group.add(cap);
  }
  for (const trackY of [0.068, totalH - 0.055]) {
    const tp = wPos(closed.xMin + 0.042, trackY, closedLen / 2);
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.018, closedLen - 0.04), aluDarkTrimMat);
    track.position.set(tp.x, tp.y, tp.z);
    group.add(track);
  }

  // Interior Closet Fittings:
  // Upper luggage shelf across both bays (y = 2.02m)
  const topShelfP = wPos(closed.xMin + depth / 2 + 0.04, 2.02, closedLen / 2);
  const topShelf = new THREE.Mesh(new THREE.BoxGeometry(depth - 0.10, 0.022, closedLen - 0.06), oakShelfMat);
  topShelf.position.set(topShelfP.x, topShelfP.y, topShelfP.z);
  group.add(topShelf);

  // Bay 1 (North half: z 0.04..1.16) -> Brushed Chrome Hanging Rod + Hanging Garments!
  const rodP = wPos(closed.xMin + depth / 2 + 0.04, 1.88, 0.60);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.08, 12), chromeRodMat);
  rod.rotation.x = Math.PI / 2;
  rod.position.set(rodP.x, rodP.y, rodP.z);
  group.add(rod);

  const garmentCols = [0x1e293b, 0x334155, 0x94a3b8, 0x475569, 0xe2e8f0, 0x0f172a, 0x64748b, 0x27272a];
  garmentCols.forEach((hex, idx) => {
    const gz = 0.14 + idx * 0.125;
    const gp = wPos(closed.xMin + depth / 2 + 0.04, 1.48, gz);
    const shirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.68 - (idx % 2) * 0.08, 0.046),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85 })
    );
    shirt.position.set(gp.x, gp.y, gp.z);
    group.add(shirt);
  });

  // Bay 2 (South half: z 1.20..2.32) -> Folded Knitwear Shelves + Interior Sensor LED + Lower Drawers!
  for (const sy of [0.68, 1.08, 1.48]) {
    const sp = wPos(closed.xMin + depth / 2 + 0.04, sy, 1.76);
    const sh = new THREE.Mesh(new THREE.BoxGeometry(depth - 0.10, 0.02, 1.08), oakShelfMat);
    sh.position.set(sp.x, sp.y, sp.z);
    group.add(sh);

    // Folded clothing stacks on each interior shelf
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const fz = 1.44 + sIdx * 0.48;
      const fp = wPos(closed.xMin + depth / 2 + 0.04, sy + 0.09, fz);
      const stack = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.34),
        new THREE.MeshStandardMaterial({
          color: (sIdx + Math.round(sy * 10)) % 2 === 0 ? 0xd6d1c8 : 0x52525b,
          roughness: 0.9,
        })
      );
      stack.position.set(fp.x, fp.y, fp.z);
      group.add(stack);
    }
  }

  // Interior warm vertical sensor LED strip inside wardrobe back corners
  for (const lz of [0.06, 2.30]) {
    const lp = wPos(closed.xMax - 0.045, 1.32, lz);
    const lStrip = new THREE.Mesh(new THREE.BoxGeometry(0.012, totalH - 0.24, 0.012), ledStripMat);
    lStrip.position.set(lp.x, lp.y, lp.z);
    group.add(lStrip);
  }

  // --- 2 WIDE OVERLAPPING BRUSHED-ALU SLIDING DOORS (Cửa lùa tấm Alu trên 2 ray song song!) ---
  const doorH = totalH - 0.14;
  const doorW = closedLen / 2 + 0.04; // Slight overlap in closed state (1.22m wide each)
  const frontTrackX = closed.xMin + 0.022;
  const backTrackX = closed.xMin + 0.058;

  const doorConfigs = [
    {
      name: 'AluSlidingDoorNorth',
      trackX: backTrackX,
      closedCenterZ: closed.zMin + doorW / 2,
      // Slides South (+Z) to open North hanging bay
      slideDeltaZ: WARDROBE_SPEC.maxSlideDistance * 0.95,
      handleOffsetZ: -doorW / 2 + 0.04,
    },
    {
      name: 'AluSlidingDoorSouth',
      trackX: frontTrackX,
      closedCenterZ: closed.zMax - doorW / 2,
      // Slides North (-Z) to open South shelf bay when needed (we slide South door slightly less or keep North open; sliding South door North reveals Bay 2!)
      slideDeltaZ: -WARDROBE_SPEC.maxSlideDistance * 0.92,
      handleOffsetZ: doorW / 2 - 0.04,
    },
  ];

  // Note: To reveal ONE full bay cleanly without both doors colliding at the center,
  // we animate Door South (front track) sliding smoothly North over Door North!
  // Let's slide Door South by -0.96m while keeping Door North parked (or shifting slightly +0.04m) so Bay 2 opens completely wide!
  doorConfigs[0].slideDeltaZ = 0.0;
  doorConfigs[1].slideDeltaZ = -WARDROBE_SPEC.maxSlideDistance;

  for (const dc of doorConfigs) {
    const dGroup = new THREE.Group();
    dGroup.name = dc.name;
    const p = wPos(dc.trackX, totalH / 2, dc.closedCenterZ);
    dGroup.position.set(p.x, p.y, p.z);

    // Main Brushed-Alu Composite Door Slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.022, doorH, doorW), aluPanelMat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    dGroup.add(slab);

    // Slim Matte-Black Anodized Aluminum Perimeter Frame Stile & Rails (signature modern Alu sliding door aesthetic!)
    const frameT = 0.026;
    const stileW = 0.024;
    for (const sz of [-doorW / 2 + stileW / 2, doorW / 2 - stileW / 2]) {
      const stile = new THREE.Mesh(new THREE.BoxGeometry(frameT, doorH, stileW), aluDarkTrimMat);
      stile.position.z = sz;
      dGroup.add(stile);
    }
    for (const sy of [-doorH / 2 + stileW / 2, doorH / 2 - stileW / 2]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(frameT, stileW, doorW), aluDarkTrimMat);
      rail.position.y = sy;
      dGroup.add(rail);
    }

    // Subtle horizontal architectural Alu panel divider reveals (modern 3-panel look)
    for (const gy of [-0.42, 0.52]) {
      const div = new THREE.Mesh(new THREE.BoxGeometry(frameT + 0.002, 0.010, doorW - 0.04), aluDarkTrimMat);
      div.position.y = gy;
      dGroup.add(div);
    }

    // Sleek recessed full-height matte-black finger pull profile on leading edge
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.85, 0.018), aluDarkTrimMat);
    pull.position.set(-0.015, -0.05, dc.handleOffsetZ);
    dGroup.add(pull);

    group.add(dGroup);
    wardrobeSlidingDoors.push({
      mesh: dGroup,
      closedZ: p.z,
      slideDeltaZ: dc.slideDeltaZ,
    });
  }

  // --- CURVED OUTER CORNER SHELVING UNIT (Kệ bo góc ngoài tủ Alu) ---
  const shelfShape = new THREE.Shape();
  shelfShape.moveTo(0, 0);
  shelfShape.lineTo(depth, 0);
  const segs = 24;
  for (let i = 1; i <= segs; i++) {
    const theta = (i / segs) * (Math.PI / 2);
    shelfShape.lineTo(Math.cos(theta) * depth, Math.sin(theta) * curveLen);
  }
  shelfShape.closePath();

  const shelfGeo = new THREE.ExtrudeGeometry(shelfShape, {
    depth: 0.030,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  shelfGeo.rotateX(-Math.PI / 2);
  shelfGeo.rotateY(Math.PI);

  const curveAnchor = wPos(ROOM.width, 0, curved.zMin);

  const backPanelPos = wPos(ROOM.width - 0.014, totalH / 2, curved.zMin + curveLen / 2);
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.028, totalH, curveLen), aluPanelMat);
  backPanel.position.set(backPanelPos.x, backPanelPos.y, backPanelPos.z);
  group.add(backPanel);

  const shelfYs = [0.06, 0.50, 0.94, 1.38, 1.82, 2.22, totalH - 0.034];
  for (const sy of shelfYs) {
    const shelf = new THREE.Mesh(shelfGeo, sy < 0.1 || sy > 2.5 ? aluPanelMat : oakShelfMat);
    shelf.position.set(curveAnchor.x, sy, curveAnchor.z);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    group.add(shelf);
  }

  const vLedPos = wPos(ROOM.width - 0.038, totalH / 2, curved.zMin + 0.018);
  const vLed = new THREE.Mesh(new THREE.BoxGeometry(0.014, totalH - 0.16, 0.014), ledStripMat);
  vLed.position.set(vLedPos.x, vLedPos.y, vLedPos.z);
  group.add(vLed);

  // Curated quiet-luxury decor on the curved Alu shelves (cognac leather clutch, sculptural ivory & bronze ceramic vases, woven basket)
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x7b5e47, roughness: 0.45, metalness: 0.12 });
  const bagPos = wPos(2.94, 1.07, 2.52);
  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.19, 0.13), bagMat);
  bagBody.position.set(bagPos.x, bagPos.y, bagPos.z);
  bagBody.rotation.y = 0.32;
  group.add(bagBody);

  const vase1Pos = wPos(2.96, 1.52, 2.50);
  const vase1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.064, 0.22, 18),
    new THREE.MeshStandardMaterial({ color: 0xf0eae0, roughness: 0.36 })
  );
  vase1.position.set(vase1Pos.x, vase1Pos.y, vase1Pos.z);
  group.add(vase1);

  const vase2Pos = wPos(2.84, 1.47, 2.57);
  const vase2 = new THREE.Mesh(
    new THREE.SphereGeometry(0.058, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xc8ae84, roughness: 0.30, metalness: 0.72 })
  );
  vase2.position.set(vase2Pos.x, vase2Pos.y, vase2Pos.z);
  group.add(vase2);

  const baskPos = wPos(2.94, 0.20, 2.53);
  const basket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.11, 0.22, 18),
    new THREE.MeshStandardMaterial({ color: 0x9c8e7c, roughness: 0.85 })
  );
  basket.position.set(baskPos.x, baskPos.y, baskPos.z);
  group.add(basket);

  return group;
}

/**
 * 4. Architectural Dimension Guides Overlay.
 */
function buildDimensionGuides(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'DimensionGuides';

  const lineMat = new THREE.LineBasicMaterial({
    color: 0xeae4d9,
    transparent: true,
    opacity: 0.85,
  });
  const accentLineMat = new THREE.LineBasicMaterial({
    color: 0xd4a96a, // Refined warm champagne-gold dimension accents
    transparent: true,
    opacity: 0.94,
  });

  function addSegment(p1: THREE.Vector3, p2: THREE.Vector3, label: string, accent = false) {
    const geo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
    group.add(new THREE.Line(geo, accent ? accentLineMat : lineMat));

    const tex = createDimensionTagTexture(label, accent);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
    );
    sprite.position.copy(p1).add(p2).multiplyScalar(0.5);
    sprite.position.y += 0.12;
    sprite.scale.set(0.76, 0.21, 1);
    sprite.renderOrder = 20;
    group.add(sprite);
  }

  const w = (x: number, y: number, z: number) => {
    const p = roomToWorld(x, y, z);
    return new THREE.Vector3(p.x, p.y, p.z);
  };

  addSegment(w(0, 0.05, -0.32), w(ROOM.width, 0.05, -0.32), '3,2m');
  addSegment(w(ROOM.width + 0.34, 0.05, 0), w(ROOM.width + 0.34, 0.05, ROOM.length), '4,2m');

  addSegment(w(0, 0.56, 1.82), w(2.02, 0.56, 1.82), 'Giường 1m8×2m', true);
  addSegment(w(0.06, 0.84, 1.84), w(0.06, 0.84, 2.70), 'Bàn TĐ 0,86m', true);
  addSegment(w(2.64, 0.08, 1.1), w(3.20, 0.08, 1.1), 'Tủ Alu lùa 0,56m', true);
  addSegment(w(0.70, 2.24, 4.12), w(2.30, 2.24, 4.12), 'Giàn nhạc cụ');

  addSegment(
    w(ROOM.width + 0.02, 2.34, DOOR_SPEC.zStart),
    w(ROOM.width + 0.02, 2.34, DOOR_SPEC.zEnd),
    'Cửa Xingfa 0,95m',
    true
  );

  const arcPts: THREE.Vector3[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const a = (DOOR_SPEC.maxSwingRad * i) / steps;
    const x = DOOR_SPEC.hinge.x - Math.sin(a) * DOOR_SPEC.leafWidth;
    const z = DOOR_SPEC.hinge.z - Math.cos(a) * DOOR_SPEC.leafWidth;
    arcPts.push(w(x, 0.025, z));
  }
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(arcPts), accentLineMat));

  return group;
}

export function buildFurniture(textures: ProceduralTextureSet): FurnitureHandles {
  const root = new THREE.Group();
  root.name = 'RoomFurniture';

  const pcAccentMaterials: THREE.MeshStandardMaterial[] = [];
  const pcSecondaryMaterials: THREE.MeshStandardMaterial[] = [];
  const shelfLedMaterials: THREE.MeshStandardMaterial[] = [];
  const platformDrawers: PlatformDrawerHandle[] = [];
  const wardrobeSlidingDoors: SlidingDoorHandle[] = [];

  const { platformGroup, northHeadboardGroup, bedLiftPivot, bedLiftStruts } =
    buildRaisedBedPlatform(textures, shelfLedMaterials, platformDrawers);
  root.add(platformGroup);
  root.add(
    buildGamerAndMusicCorner(
      textures,
      pcAccentMaterials,
      pcSecondaryMaterials,
      shelfLedMaterials
    )
  );
  root.add(buildAluSlidingWardrobe(textures, shelfLedMaterials, wardrobeSlidingDoors));

  const dimensionGroup = buildDimensionGuides();
  dimensionGroup.visible = false;
  root.add(dimensionGroup);

  return {
    root,
    northHeadboardGroup,
    bedLiftPivot,
    bedLiftStruts,
    dimensionGroup,
    pcAccentMaterials,
    pcSecondaryMaterials,
    shelfLedMaterials,
    platformDrawers,
    wardrobeSlidingDoors,
  };
}
