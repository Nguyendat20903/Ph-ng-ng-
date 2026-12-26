import * as THREE from 'three';
import { CEILING_SPEC, DOOR_SPEC, FINISHES_SPEC, ROOM, roomToWorld } from './roomLayout';
import type { ProceduralTextureSet } from './textures';

export interface RoomShellHandles {
  root: THREE.Group;
  walls: {
    north: THREE.Group;
    south: THREE.Group;
    west: THREE.Group;
    east: THREE.Group;
  };
  ceilingGroup: THREE.Group;
  ceilingRoofCap: THREE.Mesh;
  doorPivot: THREE.Group;
  linearLedMaterials: THREE.MeshStandardMaterial[];
  coveLedMaterial: THREE.MeshStandardMaterial;
  downlightMaterials: THREE.MeshStandardMaterial[];
}

function addRoundedRectPath(
  path: THREE.Path,
  xMin: number,
  yMin: number,
  xMax: number,
  yMax: number,
  r: number
) {
  path.moveTo(xMin + r, yMin);
  path.lineTo(xMax - r, yMin);
  path.absarc(xMax - r, yMin + r, r, -Math.PI / 2, 0, false);
  path.lineTo(xMax, yMax - r);
  path.absarc(xMax - r, yMax - r, r, 0, Math.PI / 2, false);
  path.lineTo(xMin + r, yMax);
  path.absarc(xMin + r, yMax - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(xMin, yMin + r);
  path.absarc(xMin + r, yMin + r, r, Math.PI, Math.PI * 1.5, false);
}

/**
 * Builds the circular white louvered HVAC air diffuser visible in the center of the ceiling soffit photo.
 */
function buildCircularAirVent(radius: number): THREE.Group {
  const group = new THREE.Group();

  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4f2ee,
    roughness: 0.35,
    metalness: 0.12,
  });
  const darkPlenumMat = new THREE.MeshStandardMaterial({
    color: 0x252422,
    roughness: 0.9,
    metalness: 0.05,
  });

  const outerBezel = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.018, 12, 32),
    whiteMat
  );
  outerBezel.rotation.x = Math.PI / 2;
  group.add(outerBezel);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.78, 0.01, 10, 28),
    whiteMat
  );
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 0.008;
  group.add(innerRing);

  const cavity = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, 0.025, 28),
    darkPlenumMat
  );
  cavity.position.y = 0.016;
  group.add(cavity);

  const bladeCount = 7;
  for (let i = 0; i < bladeCount; i++) {
    const t = -0.68 + (i / (bladeCount - 1)) * 1.36;
    const zOffset = t * radius;
    const chord = 2 * Math.sqrt(Math.max(0.01, (radius * 0.8) ** 2 - zOffset ** 2));
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(chord, 0.012, 0.006),
      whiteMat
    );
    blade.position.set(0, 0.006, zOffset);
    blade.rotation.x = 0.42;
    group.add(blade);
  }

  return group;
}

/**
 * Builds a recessed architectural downlight fixture (white trim bezel + recessed baffle + glowing lens).
 */
function buildRecessedDownlight(lensMat: THREE.MeshStandardMaterial): THREE.Group {
  const group = new THREE.Group();
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf7f5f0,
    roughness: 0.35,
    metalness: 0.15,
  });
  const baffleMat = new THREE.MeshStandardMaterial({
    color: 0x2a2927,
    roughness: 0.7,
    metalness: 0.1,
  });

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.011, 10, 24), trimMat);
  bezel.rotation.x = Math.PI / 2;
  group.add(bezel);

  const baffle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.064, 0.026, 20, 1, true),
    baffleMat
  );
  baffle.position.y = 0.013;
  group.add(baffle);

  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.055, 20), lensMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.y = 0.016;
  group.add(lens);

  return group;
}

/**
 * Builds an authentic Xingfa System-55 Powder-Coated Aluminum Acoustic Door
 * (Cửa nhôm Xingfa hệ 55 xám ghi + kính hộp 2 lớp cách âm + gioăng EPDM + tay nắm Kinlong).
 */
function buildRelocatedDoor(
  textures: ProceduralTextureSet,
  wallMat: THREE.MeshStandardMaterial
): { frameGroup: THREE.Group; doorPivot: THREE.Group } {
  const frameGroup = new THREE.Group();

  // Signature Xingfa Charcoal-Grey Powder-Coated Aluminum Profile (Nhôm Xingfa xám ghi ánh kim mịn)
  const xingfaFrameMat = new THREE.MeshStandardMaterial({
    color: 0x3b3e44,
    roughness: 0.30,
    metalness: 0.72,
  });
  const xingfaBeadMat = new THREE.MeshStandardMaterial({
    color: 0x2c2f34,
    roughness: 0.34,
    metalness: 0.76,
  });
  const gasketRubberMat = new THREE.MeshStandardMaterial({
    color: 0x141518,
    roughness: 0.85,
    metalness: 0.04,
  });
  // Double-Glazed Soundproof Tinted-Grey Tempered Glass (Kính hộp cường lực 2 lớp cách âm)
  const acousticGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8a959e,
    roughness: 0.08,
    metalness: 0.12,
    transmission: 0.38,
    transparent: true,
    opacity: 0.62,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });
  // Lower solid Xingfa aluminum acoustic kick-panel (Pano nhôm Xingfa chấn gân cách âm phía dưới)
  const xingfaPanoMat = new THREE.MeshStandardMaterial({
    color: 0x42464d,
    map: textures.aluPanelColor,
    roughness: 0.34,
    metalness: 0.68,
  });
  const kinlongHandleMat = new THREE.MeshStandardMaterial({
    color: 0x1b1d21,
    roughness: 0.24,
    metalness: 0.88,
  });

  const t = ROOM.wallThickness;
  const h = DOOR_SPEC.height;
  const w = DOOR_SPEC.openingWidth;
  const jambW = 0.055; // Xingfa system-55 extruded frame width
  const zCenter = (DOOR_SPEC.zStart + DOOR_SPEC.zEnd) / 2;
  const wallXWorld = ROOM.width / 2;
  const zCenterWorld = zCenter - ROOM.length / 2;

  // Outer Xingfa Aluminum Frame Jambs (Khung bao nhôm Xingfa hệ 55)
  const jambGeoV = new THREE.BoxGeometry(t + 0.022, h, jambW);
  const jambNorth = new THREE.Mesh(jambGeoV, xingfaFrameMat);
  jambNorth.position.set(wallXWorld + t / 2, h / 2, DOOR_SPEC.zStart - ROOM.length / 2 + jambW / 2);
  jambNorth.castShadow = true;
  jambNorth.receiveShadow = true;
  frameGroup.add(jambNorth);

  const jambSouth = new THREE.Mesh(jambGeoV, xingfaFrameMat);
  jambSouth.position.set(wallXWorld + t / 2, h / 2, DOOR_SPEC.zEnd - ROOM.length / 2 - jambW / 2);
  jambSouth.castShadow = true;
  jambSouth.receiveShadow = true;
  frameGroup.add(jambSouth);

  const jambTop = new THREE.Mesh(new THREE.BoxGeometry(t + 0.022, jambW, w), xingfaFrameMat);
  jambTop.position.set(wallXWorld + t / 2, h - jambW / 2, zCenterWorld);
  jambTop.castShadow = true;
  frameGroup.add(jambTop);

  // Dual-Seal EPDM Acoustic Rubber Gaskets (Gioăng kép EPDM cách âm tiêu chuẩn Xingfa)
  const gasketV = new THREE.BoxGeometry(0.014, h - jambW, 0.010);
  const gasketN = new THREE.Mesh(gasketV, gasketRubberMat);
  gasketN.position.set(wallXWorld + 0.012, (h - jambW) / 2, DOOR_SPEC.zStart - ROOM.length / 2 + jambW + 0.004);
  frameGroup.add(gasketN);

  const gasketS = new THREE.Mesh(gasketV, gasketRubberMat);
  gasketS.position.set(wallXWorld + 0.012, (h - jambW) / 2, DOOR_SPEC.zEnd - ROOM.length / 2 - jambW - 0.004);
  frameGroup.add(gasketS);

  const gasketT = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.010, w - jambW * 2), gasketRubberMat);
  gasketT.position.set(wallXWorld + 0.012, h - jambW - 0.004, zCenterWorld);
  frameGroup.add(gasketT);

  // Sleek Xingfa interior aluminum casing trim (Phào chỉ khung bao nhôm Xingfa ghép góc khít)
  const trimT = 0.014;
  const trimW = 0.048;
  const outerOverhang = 0.012;
  const totalTrimH = h + trimW - 0.012;
  const trimLeft = new THREE.Mesh(new THREE.BoxGeometry(trimT, totalTrimH, trimW), xingfaFrameMat);
  trimLeft.position.set(
    wallXWorld - trimT / 2,
    totalTrimH / 2,
    DOOR_SPEC.zStart - ROOM.length / 2 - outerOverhang + trimW / 2
  );
  frameGroup.add(trimLeft);

  const trimRight = new THREE.Mesh(new THREE.BoxGeometry(trimT, totalTrimH, trimW), xingfaFrameMat);
  trimRight.position.set(
    wallXWorld - trimT / 2,
    totalTrimH / 2,
    DOOR_SPEC.zEnd - ROOM.length / 2 + outerOverhang - trimW / 2
  );
  frameGroup.add(trimRight);

  const trimTop = new THREE.Mesh(
    new THREE.BoxGeometry(trimT, trimW, w + outerOverhang * 2),
    xingfaFrameMat
  );
  trimTop.position.set(wallXWorld - trimT / 2, totalTrimH - trimW / 2, zCenterWorld);
  frameGroup.add(trimTop);

  // Acoustic anodized aluminum floor threshold
  const threshold = new THREE.Mesh(
    new THREE.BoxGeometry(t + 0.02, 0.012, w - jambW * 2),
    xingfaBeadMat
  );
  threshold.position.set(wallXWorld + t / 2, 0.006, zCenterWorld);
  frameGroup.add(threshold);

  // Brushed Champagne-Gold luxury wall switch plate next to Xingfa door on South wall corner
  const switchPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.092, 0.112, 0.010),
    new THREE.MeshStandardMaterial({ color: 0xcab494, roughness: 0.30, metalness: 0.72 })
  );
  const swPos = roomToWorld(2.74, 1.18, ROOM.length - 0.006);
  switchPlate.position.set(swPos.x, swPos.y, swPos.z);
  frameGroup.add(switchPlate);

  // Hinged Xingfa System-55 Aluminum Leaf Group
  const doorPivot = new THREE.Group();
  const hingeWorld = roomToWorld(DOOR_SPEC.hinge.x, 0, DOOR_SPEC.hinge.z);
  doorPivot.position.set(hingeWorld.x, 0, hingeWorld.z);

  const leafW = DOOR_SPEC.leafWidth; // 0.86m
  const leafH = h - jambW - 0.012; // ~2.11m
  const leafT = 0.055; // True 55mm Xingfa system-55 extrusion thickness!
  const stileW = 0.072; // Wide aluminum perimeter stiles

  // Vertical Left (Hinge) & Right (Lock) Aluminum Stiles
  const hingeStile = new THREE.Mesh(new THREE.BoxGeometry(leafT, leafH, stileW), xingfaFrameMat);
  hingeStile.position.set(0, leafH / 2 + 0.01, -stileW / 2);
  hingeStile.castShadow = true;
  doorPivot.add(hingeStile);

  const lockStile = new THREE.Mesh(new THREE.BoxGeometry(leafT, leafH, stileW), xingfaFrameMat);
  lockStile.position.set(0, leafH / 2 + 0.01, -leafW + stileW / 2);
  lockStile.castShadow = true;
  doorPivot.add(lockStile);

  // Top Rail, Bottom Rail, and Horizontal Xingfa Divider Mullions (Đố ngang chia ô nhôm Xingfa!)
  const innerSpan = leafW - stileW * 2;
  const innerCenterZ = -leafW / 2;

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(leafT, stileW, innerSpan), xingfaFrameMat);
  topRail.position.set(0, leafH + 0.01 - stileW / 2, innerCenterZ);
  doorPivot.add(topRail);

  const bottomRail = new THREE.Mesh(new THREE.BoxGeometry(leafT, stileW + 0.015, innerSpan), xingfaFrameMat);
  bottomRail.position.set(0, 0.01 + (stileW + 0.015) / 2, innerCenterZ);
  doorPivot.add(bottomRail);

  // Lower solid Xingfa fluted aluminum acoustic panel (y: 0.09..0.52m) + mid horizontal transom bar
  const lowerPanoH = 0.42;
  const lowerPano = new THREE.Mesh(
    new THREE.BoxGeometry(0.030, lowerPanoH, innerSpan + 0.01),
    xingfaPanoMat
  );
  lowerPano.position.set(0, 0.095 + lowerPanoH / 2, innerCenterZ);
  doorPivot.add(lowerPano);

  // Two crisp horizontal Xingfa aluminum divider bars (at y = 0.54m and y = 1.48m)
  for (const my of [0.54, 1.48]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(leafT - 0.004, 0.048, innerSpan), xingfaFrameMat);
    mullion.position.set(0, my, innerCenterZ);
    doorPivot.add(mullion);
  }

  // Two Double-Glazed Soundproof Tinted Glass Panes (Mid: 0.56..1.46m, Top: 1.50..2.05m)
  const midGlass = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.89, innerSpan), acousticGlassMat);
  midGlass.position.set(0, 1.01, innerCenterZ);
  doorPivot.add(midGlass);

  const topGlass = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.54, innerSpan), acousticGlassMat);
  topGlass.position.set(0, 1.77, innerCenterZ);
  doorPivot.add(topGlass);

  // Slim black EPDM glass glazing beads on interior/exterior faces around glass panes
  for (const gy of [0.565, 1.455, 1.505, 2.04]) {
    const bead = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, innerSpan), gasketRubberMat);
    bead.position.set(0, gy, innerCenterZ);
    doorPivot.add(bead);
  }

  // Automatic drop-down acoustic bottom door sweep
  const bottomSweep = new THREE.Mesh(
    new THREE.BoxGeometry(leafT + 0.004, 0.026, leafW - 0.01),
    gasketRubberMat
  );
  bottomSweep.position.set(0, 0.013, -leafW / 2);
  doorPivot.add(bottomSweep);

  // Authentic Kinlong Long Escutcheon Multipoint Lever Handle (Khóa đa điểm Kinlong cửa nhôm Xingfa)
  const handleZ = -leafW + stileW / 2;
  const handleY = 1.02;
  for (const side of [-1, 1]) {
    const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.23, 0.030), kinlongHandleMat);
    backplate.position.set(side * (leafT / 2 + 0.005), handleY - 0.02, handleZ);
    doorPivot.add(backplate);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.044, 12),
      kinlongHandleMat
    );
    stem.rotation.z = Math.PI / 2;
    stem.position.set(side * (leafT / 2 + 0.024), handleY + 0.02, handleZ);
    doorPivot.add(stem);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.13), kinlongHandleMat);
    lever.position.set(side * (leafT / 2 + 0.046), handleY + 0.02, handleZ + 0.055);
    doorPivot.add(lever);
  }

  // Three Heavy-Duty Xingfa 3D Barrel Hinges
  for (const hy of [0.28, 1.08, 1.85]) {
    const hingeCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.010, 0.010, 0.105, 10),
      kinlongHandleMat
    );
    hingeCyl.position.set(-leafT / 2 - 0.004, hy, -0.008);
    doorPivot.add(hingeCyl);
  }

  void wallMat;
  return { frameGroup, doorPivot };
}

export function buildRoomShell(textures: ProceduralTextureSet): RoomShellHandles {
  const root = new THREE.Group();
  root.name = 'RoomShell';

  const W = ROOM.width;
  const L = ROOM.length;
  const H = ROOM.height;
  const T = ROOM.wallThickness;

  // 1. FLOOR: Large-Format Honed Greige Porcelain Tiles (Gạch Greige sang trọng)
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.greigeTileColor,
    bumpMap: textures.greigeTileBump,
    bumpScale: 0.008,
    roughness: 0.48,
    metalness: 0.04,
  });

  // 2. WALLS: Jotun 1001 Egg White (#efece3)
  const wallMat = new THREE.MeshStandardMaterial({
    color: FINISHES_SPEC.wallHex,
    bumpMap: textures.plasterBump,
    bumpScale: 0.0025,
    roughness: 0.84,
    metalness: 0.0,
  });

  const exteriorCutMat = new THREE.MeshStandardMaterial({
    color: 0xc2bcb2,
    roughness: 0.9,
    metalness: 0.0,
  });

  // Refined champagne-greige anodized baseboard trim
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: 0xc5beb3,
    roughness: 0.42,
    metalness: 0.20,
  });

  const gypsumMat = new THREE.MeshStandardMaterial({
    color: 0xf5f3ee,
    bumpMap: textures.plasterBump,
    bumpScale: 0.002,
    roughness: 0.82,
    metalness: 0.0,
  });

  // Refined luxury acoustic fabric & warm walnut diffuser trim (blends seamlessly into boutique aesthetic!)
  const acousticWarmTaupeMat = new THREE.MeshStandardMaterial({
    color: 0xafa79c,
    bumpMap: textures.acousticFeltBump,
    bumpScale: 0.006,
    roughness: 0.92,
    metalness: 0.02,
  });
  const acousticCharcoalMat = new THREE.MeshStandardMaterial({
    color: 0x3b3c40,
    bumpMap: textures.acousticFeltBump,
    bumpScale: 0.007,
    roughness: 0.94,
    metalness: 0.02,
  });
  const acousticSlatWoodMat = new THREE.MeshStandardMaterial({
    color: 0x8f7357,
    roughness: 0.50,
    metalness: 0.04,
  });
  const champagneBrassMat = new THREE.MeshStandardMaterial({
    color: 0xcbb28a,
    roughness: 0.28,
    metalness: 0.78,
  });

  // Floor slab + outer plinth lip
  const floorSlab = new THREE.Mesh(
    new THREE.BoxGeometry(W + T * 2, 0.14, L + T * 2),
    exteriorCutMat
  );
  floorSlab.position.set(0, -0.075, 0);
  floorSlab.receiveShadow = true;
  root.add(floorSlab);

  const floorSurface = new THREE.Mesh(new THREE.PlaneGeometry(W, L), floorMat);
  floorSurface.rotation.x = -Math.PI / 2;
  floorSurface.position.set(0, 0.001, 0);
  floorSurface.receiveShadow = true;
  root.add(floorSurface);

  const walls = {
    north: new THREE.Group(),
    south: new THREE.Group(),
    west: new THREE.Group(),
    east: new THREE.Group(),
  };

  // NORTH WALL (z = -L/2) - Clean Jotun 1001 + Refined Framed Acoustic Wall Paneling (Luxury Hotel Moulding!)
  const northMesh = new THREE.Mesh(new THREE.BoxGeometry(W + T * 2, H, T), wallMat);
  northMesh.position.set(0, H / 2, -L / 2 - T / 2);
  northMesh.receiveShadow = true;
  northMesh.castShadow = true;
  walls.north.add(northMesh);

  const northBase = new THREE.Mesh(new THREE.BoxGeometry(W, 0.08, 0.014), baseboardMat);
  northBase.position.set(0, 0.04, -L / 2 + 0.007);
  walls.north.add(northBase);

  // Subtle recessed architectural champagne-brass picture rail + acoustic linen wall panels above low North headboard
  for (const px of [0.68, 1.56]) {
    const panelP = roomToWorld(px, 1.76, 0.012);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.02, 0.016), champagneBrassMat);
    frame.position.set(panelP.x, panelP.y, panelP.z);
    walls.north.add(frame);

    const fabric = new THREE.Mesh(new THREE.BoxGeometry(0.73, 0.99, 0.020), acousticWarmTaupeMat);
    fabric.position.set(panelP.x, panelP.y, panelP.z + 0.002);
    walls.north.add(fabric);
  }

  // SOUTH WALL (z = +L/2) - Jotun 1001 solid wall
  const southMesh = new THREE.Mesh(new THREE.BoxGeometry(W + T * 2, H, T), wallMat);
  southMesh.position.set(0, H / 2, L / 2 + T / 2);
  southMesh.receiveShadow = true;
  southMesh.castShadow = true;
  walls.south.add(southMesh);

  const southBase = new THREE.Mesh(new THREE.BoxGeometry(W, 0.08, 0.014), baseboardMat);
  southBase.position.set(0, 0.04, L / 2 - 0.007);
  walls.south.add(southBase);

  // WEST WALL (x = -W/2) - Jotun 1001 + SW Corner Acoustic Bass Trap Column tucked neatly in gaming corner
  const westMesh = new THREE.Mesh(new THREE.BoxGeometry(T, H, L), wallMat);
  westMesh.position.set(-W / 2 - T / 2, H / 2, 0);
  westMesh.receiveShadow = true;
  westMesh.castShadow = true;
  walls.west.add(westMesh);

  const westBase = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.08, L), baseboardMat);
  westBase.position.set(-W / 2 + 0.007, 0.04, 0);
  walls.west.add(westBase);

  // Architectural Corner Bass Trap in South-West corner above desk (y: 0.78 -> 2.58m)
  const bassTrapShape = new THREE.Shape();
  bassTrapShape.moveTo(0, 0);
  bassTrapShape.lineTo(0.22, 0);
  bassTrapShape.lineTo(0, 0.22);
  bassTrapShape.closePath();
  const bassTrapGeo = new THREE.ExtrudeGeometry(bassTrapShape, {
    depth: 1.80,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  bassTrapGeo.rotateX(-Math.PI / 2);
  const swTrap = new THREE.Mesh(bassTrapGeo, acousticCharcoalMat);
  swTrap.position.set(-W / 2, 0.78, L / 2);
  swTrap.castShadow = true;
  walls.west.add(swTrap);

  for (let i = 0; i < 4; i++) {
    const tFrac = 0.2 + (i / 3) * 0.6;
    const bx = tFrac * 0.22;
    const bz = L - (1 - tFrac) * 0.22;
    const p = roomToWorld(bx, 1.68, bz);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.016, 1.76, 0.014), acousticSlatWoodMat);
    fin.position.set(p.x, p.y, p.z);
    fin.rotation.y = Math.PI / 4;
    walls.west.add(fin);
  }

  // EAST WALL (x = +W/2) - Jotun 1001 + Relocated Xingfa Aluminum Acoustic Door at SE Corner
  const seg1Len = DOOR_SPEC.zStart;
  const eastSeg1 = new THREE.Mesh(new THREE.BoxGeometry(T, H, seg1Len), wallMat);
  eastSeg1.position.set(W / 2 + T / 2, H / 2, seg1Len / 2 - L / 2);
  eastSeg1.receiveShadow = true;
  eastSeg1.castShadow = true;
  walls.east.add(eastSeg1);

  const eastBase1 = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.08, seg1Len), baseboardMat);
  eastBase1.position.set(W / 2 - 0.007, 0.04, seg1Len / 2 - L / 2);
  walls.east.add(eastBase1);

  const transomH = H - DOOR_SPEC.height;
  const eastTransom = new THREE.Mesh(
    new THREE.BoxGeometry(T, transomH, DOOR_SPEC.openingWidth),
    wallMat
  );
  eastTransom.position.set(
    W / 2 + T / 2,
    DOOR_SPEC.height + transomH / 2,
    (DOOR_SPEC.zStart + DOOR_SPEC.zEnd) / 2 - L / 2
  );
  eastTransom.receiveShadow = true;
  eastTransom.castShadow = true;
  walls.east.add(eastTransom);

  const seg3Len = L - DOOR_SPEC.zEnd;
  const eastSeg3 = new THREE.Mesh(new THREE.BoxGeometry(T, H, seg3Len), wallMat);
  eastSeg3.position.set(W / 2 + T / 2, H / 2, DOOR_SPEC.zEnd + seg3Len / 2 - L / 2);
  eastSeg3.receiveShadow = true;
  eastSeg3.castShadow = true;
  walls.east.add(eastSeg3);

  const { frameGroup, doorPivot } = buildRelocatedDoor(textures, wallMat);
  walls.east.add(frameGroup);
  walls.east.add(doorPivot);

  root.add(walls.north, walls.south, walls.west, walls.east);

  // 3. CUSTOM CURVED GYPSUM CEILING + RECESSED ACOUSTIC FELT CEILING CLOUDS
  const ceilingGroup = new THREE.Group();
  ceilingGroup.name = 'CurvedGypsumCeiling';

  const soffitBottomY = ROOM.soffitHeight; // 2.60m
  const soffitThickness = ROOM.height - soffitBottomY; // 0.25m

  const outerShape = new THREE.Shape();
  outerShape.moveTo(0, 0);
  outerShape.lineTo(W, 0);
  outerShape.lineTo(W, L);
  outerShape.lineTo(0, L);
  outerShape.closePath();

  const trayHole = new THREE.Path();
  addRoundedRectPath(
    trayHole,
    CEILING_SPEC.xMin,
    CEILING_SPEC.zMin,
    CEILING_SPEC.xMax,
    CEILING_SPEC.zMax,
    CEILING_SPEC.cornerRadius
  );
  outerShape.holes.push(trayHole);

  const soffitGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: soffitThickness,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 28,
  });
  soffitGeo.rotateX(Math.PI / 2);
  soffitGeo.translate(-W / 2, H, -L / 2);

  const soffitMesh = new THREE.Mesh(soffitGeo, gypsumMat);
  soffitMesh.receiveShadow = true;
  soffitMesh.castShadow = true;
  ceilingGroup.add(soffitMesh);

  // Angled architectural ceiling bulkhead beam along North edge
  const beamShape = new THREE.Shape();
  beamShape.moveTo(0, 0);
  beamShape.lineTo(0.28, 0);
  beamShape.lineTo(0.10, -0.22);
  beamShape.lineTo(0, -0.22);
  beamShape.closePath();
  const beamGeo = new THREE.ExtrudeGeometry(beamShape, {
    depth: W,
    bevelEnabled: false,
  });
  beamGeo.rotateY(Math.PI / 2);
  beamGeo.translate(-W / 2, soffitBottomY, -L / 2 + 0.28);
  const northChamferBeam = new THREE.Mesh(beamGeo, gypsumMat);
  northChamferBeam.receiveShadow = true;
  ceilingGroup.add(northChamferBeam);

  // Upper recessed ceiling tray slab
  const ceilingRoofCap = new THREE.Mesh(
    new THREE.BoxGeometry(W + T * 2, 0.08, L + T * 2),
    gypsumMat
  );
  ceilingRoofCap.position.set(0, H + 0.04, 0);
  ceilingRoofCap.receiveShadow = true;
  ceilingGroup.add(ceilingRoofCap);

  // Recessed acoustic absorption baffles tucked neatly between the 3 linear ceiling LED bars
  for (const az of [2.05, 2.71]) {
    const cloudPos = roomToWorld(1.85, H - 0.012, az);
    const acousticCloud = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.022, 0.36),
      acousticWarmTaupeMat
    );
    acousticCloud.position.set(cloudPos.x, cloudPos.y, cloudPos.z);
    ceilingGroup.add(acousticCloud);
  }

  // Recessed inner cove lip & indirect LED glow strip following the rounded tray contour
  const coveLedMaterial = new THREE.MeshStandardMaterial({
    color: 0xffe4be,
    emissive: 0xffd7a3,
    emissiveIntensity: 1.30,
    roughness: 0.3,
    metalness: 0.0,
  });

  const coveOuter = new THREE.Shape();
  addRoundedRectPath(
    coveOuter,
    CEILING_SPEC.xMin - 0.018,
    CEILING_SPEC.zMin - 0.018,
    CEILING_SPEC.xMax + 0.018,
    CEILING_SPEC.zMax + 0.018,
    CEILING_SPEC.cornerRadius + 0.018
  );
  const coveInner = new THREE.Path();
  addRoundedRectPath(
    coveInner,
    CEILING_SPEC.xMin + 0.006,
    CEILING_SPEC.zMin + 0.006,
    CEILING_SPEC.xMax - 0.006,
    CEILING_SPEC.zMax - 0.006,
    CEILING_SPEC.cornerRadius - 0.006
  );
  coveOuter.holes.push(coveInner);

  const coveGeo = new THREE.ExtrudeGeometry(coveOuter, {
    depth: 0.022,
    bevelEnabled: false,
    curveSegments: 24,
  });
  coveGeo.rotateX(Math.PI / 2);
  coveGeo.translate(-W / 2, soffitBottomY + 0.075, -L / 2);
  const coveStripMesh = new THREE.Mesh(coveGeo, coveLedMaterial);
  ceilingGroup.add(coveStripMesh);

  // 3 Parallel Recessed Linear LED Light Bars in the Central Tray
  const linearChannelMat = new THREE.MeshStandardMaterial({
    color: 0x1e1d1c,
    roughness: 0.45,
    metalness: 0.65,
  });
  const linearLedMaterials: THREE.MeshStandardMaterial[] = [];

  for (const bar of CEILING_SPEC.linearBars) {
    const pos = roomToWorld(bar.xCenter, H - 0.008, bar.zCenter);
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfffaf0,
      emissiveIntensity: 1.60,
      roughness: 0.25,
      metalness: 0.0,
    });
    linearLedMaterials.push(ledMat);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(bar.length + 0.024, 0.016, bar.width + 0.018),
      linearChannelMat
    );
    frame.position.set(pos.x, pos.y, pos.z);
    ceilingGroup.add(frame);

    const diffuser = new THREE.Mesh(
      new THREE.BoxGeometry(bar.length, 0.008, bar.width * 0.72),
      ledMat
    );
    diffuser.position.set(pos.x, pos.y - 0.006, pos.z);
    ceilingGroup.add(diffuser);
  }

  // Circular White Louvered HVAC Air Diffuser
  const ventPos = roomToWorld(CEILING_SPEC.airVent.x, soffitBottomY - 0.004, CEILING_SPEC.airVent.z);
  const airVent = buildCircularAirVent(CEILING_SPEC.airVent.radius);
  airVent.position.set(ventPos.x, ventPos.y, ventPos.z);
  ceilingGroup.add(airVent);

  // 4 Recessed Circular LED Downlights
  const downlightMaterials: THREE.MeshStandardMaterial[] = [];
  for (const dl of CEILING_SPEC.downlights) {
    const dlMat = new THREE.MeshStandardMaterial({
      color: 0xfffdf8,
      emissive: 0xfff5e4,
      emissiveIntensity: 1.38,
      roughness: 0.2,
      metalness: 0.0,
    });
    downlightMaterials.push(dlMat);
    const fixture = buildRecessedDownlight(dlMat);
    const dlPos = roomToWorld(dl.x, soffitBottomY - 0.003, dl.z);
    fixture.position.set(dlPos.x, dlPos.y, dlPos.z);
    ceilingGroup.add(fixture);
  }

  root.add(ceilingGroup);

  return {
    root,
    walls,
    ceilingGroup,
    ceilingRoofCap,
    doorPivot,
    linearLedMaterials,
    coveLedMaterial,
    downlightMaterials,
  };
}
