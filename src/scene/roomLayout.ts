export interface Rect2D {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export type CameraPresetId =
  | 'overview'
  | 'pcCorner'
  | 'platform'
  | 'door'
  | 'ceiling'
  | 'topdown';
export type LightingMode = 'day' | 'warm' | 'gaming';
export type CeilingMode = 'full' | 'cutaway' | 'hidden';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  shortLabel: string;
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov: number;
  recommendedCeiling: CeilingMode;
}

export interface RoomDimensions {
  width: number; // X axis (3.2m)
  length: number; // Z axis (4.2m)
  height: number; // Y axis total height (2.85m)
  soffitHeight: number; // Dropped gypsum soffit bottom Y (2.60m)
  wallThickness: number; // 0.14m
}

export const ROOM: RoomDimensions = {
  width: 3.2,
  length: 4.2,
  height: 2.85,
  soffitHeight: 2.60,
  wallThickness: 0.14,
};

export interface BedPlatformSpec {
  mattressWidth: number; // 1.80m along Z
  mattressLength: number; // 2.00m along X
  step1Height: number;
  step1EastXMax: number;
  step1SouthZMax: number;
  step1SouthStartX: number;
  step1CornerRadius: number;
  step2Height: number;
  step2Bounds: Rect2D;
  step2CornerRadius: number;
  mattressHeight: number;
  headboardLShaped: true;
  /** Low-profile luxury L-headboard top elevation (<= 1.12m) */
  headboardTopY: number;
  hydraulicLiftMaxRad: number;
}

export const BED_PLATFORM: BedPlatformSpec = {
  mattressWidth: 1.80,
  mattressLength: 2.00,
  step1Height: 0.22,
  step1EastXMax: 2.20,
  step1SouthZMax: 2.08,
  step1SouthStartX: 0.68,
  step1CornerRadius: 0.20,
  step2Height: 0.44,
  step2Bounds: { xMin: 0, xMax: 2.02, zMin: 0, zMax: 1.82 },
  step2CornerRadius: 0.16,
  mattressHeight: 0.22,
  headboardLShaped: true,
  headboardTopY: 1.08, // Low, sleek luxury headboard (~42cm above mattress)
  hydraulicLiftMaxRad: 0.46,
};

/**
 * Refined Quiet-Luxury room footprints (3.2m x 4.2m):
 * - Enlarged Luxury Vanity Table: 0.86m wide x 0.58m deep (z: 1.84..2.70m)
 * - Dedicated Contained Gaming PC Corner: L-shaped rounded desk (z: 2.70..4.20m + South return x: 0.62..1.72m)
 * - Plush Architectural Area Rug beneath the PC Desk & Gaming Chair (x: 0.52..2.12m, z: 2.68..4.12m)
 * - Brushed-Alu Sliding-Door Wardrobe + Curved Outer Shelves along East 4.2m wall
 * - Xingfa Aluminum Soundproof Glass Door on 4.2m East wall corner
 */
export const FURNITURE_BOUNDS = {
  bedPlatformUpper: { xMin: 0, xMax: 2.02, zMin: 0, zMax: 1.82 } as Rect2D,
  // Enlarged luxury vanity dressing table (86cm wide x 58cm deep!)
  vanityWing: { xMin: 0, xMax: 0.58, zMin: 1.84, zMax: 2.70 } as Rect2D,
  // Contained pro-gamer L-shaped rounded PC desk
  pcDeskWest: { xMin: 0, xMax: 0.62, zMin: 2.70, zMax: 4.20 } as Rect2D,
  pcDeskSouth: { xMin: 0.62, xMax: 1.72, zMin: 3.64, zMax: 4.20 } as Rect2D,
  // Plush woven area rug grounding the PC desk & chair zone
  pcDeskRug: { xMin: 0.48, xMax: 2.12, zMin: 2.66, zMax: 4.14 } as Rect2D,
  pcFloatingShelves: { xMin: 0, xMax: 0.24, zMin: 2.74, zMax: 4.04 } as Rect2D,
  // Refined acoustic wood-slat instrument display wall on South wall
  southInstrumentRack: { xMin: 0.68, xMax: 2.34, zMin: 4.10, zMax: 4.20 } as Rect2D,
  // Brushed Alu Sliding-Door Main Wardrobe along East 4.2m wall (0.56m deep)
  mainWardrobeClosed: { xMin: 2.64, xMax: 3.20, zMin: 0, zMax: 2.36 } as Rect2D,
  mainWardrobeCurved: { xMin: 2.64, xMax: 3.20, zMin: 2.36, zMax: 2.76 } as Rect2D,
} as const;

export const WARDROBE_SPEC = {
  material: 'alu-composite' as const,
  doorType: 'sliding' as const,
  panelCount: 2,
  maxSlideDistance: 0.96,
} as const;

export const FINISHES_SPEC = {
  roomStyle: 'quiet-luxury-refined' as const,
  wallPaint: 'Jotun 1001 Egg White',
  wallHex: 0xefece3,
  floorTile: 'Gạch Greige khổ lớn',
  wardrobeMaterial: 'Tấm Alu xước ánh kim',
  doorMaterial: 'Nhôm Xingfa kính hộp cách âm',
  acousticTreated: true,
} as const;

export const DESK_ROUNDING = {
  vanityOuterRadius: 0.16,
  innerLRadius: 0.16,
  southReturnOuterRadius: 0.24,
} as const;

export interface DoorSpec {
  wall: 'east-4m2';
  material: 'xingfa-aluminum';
  x: number;
  zStart: number;
  zEnd: number;
  openingWidth: number;
  leafWidth: number;
  height: number;
  hinge: { x: number; z: number };
  maxSwingRad: number;
  acousticSealed: true;
}

export const DOOR_SPEC: DoorSpec = {
  wall: 'east-4m2',
  material: 'xingfa-aluminum',
  x: ROOM.width,
  zStart: 3.15,
  zEnd: 4.10,
  openingWidth: 0.95,
  leafWidth: 0.86,
  height: 2.18,
  hinge: { x: ROOM.width - 0.02, z: 4.06 },
  maxSwingRad: Math.PI / 2,
  acousticSealed: true,
};

export interface CeilingTraySpec {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  cornerRadius: number;
  linearBars: Array<{ xCenter: number; zCenter: number; length: number; width: number }>;
  downlights: Array<{ x: number; z: number }>;
  airVent: { x: number; z: number; radius: number };
}

export const CEILING_SPEC: CeilingTraySpec = {
  xMin: 0.72,
  xMax: 2.94,
  zMin: 0.96,
  zMax: 3.86,
  cornerRadius: 0.50,
  linearBars: [
    { xCenter: 1.88, zCenter: 1.72, length: 1.32, width: 0.042 },
    { xCenter: 1.76, zCenter: 2.38, length: 1.24, width: 0.042 },
    { xCenter: 1.94, zCenter: 3.04, length: 1.28, width: 0.042 },
  ],
  downlights: [
    { x: 0.92, z: 0.48 },
    { x: 2.52, z: 0.48 },
    { x: 0.36, z: 1.95 },
    { x: 0.36, z: 3.35 },
  ],
  airVent: { x: 1.72, z: 0.48, radius: 0.145 },
};

export function roomToWorld(x: number, y: number, z: number): Vec3Tuple {
  return {
    x: x - ROOM.width / 2,
    y,
    z: z - ROOM.length / 2,
  };
}

export function getDoorLeafTip(swingRad: number, spec: DoorSpec = DOOR_SPEC): { x: number; z: number } {
  return {
    x: spec.hinge.x - Math.sin(swingRad) * spec.leafWidth,
    z: spec.hinge.z - Math.cos(swingRad) * spec.leafWidth,
  };
}

export interface DoorClearanceReport {
  valid: boolean;
  minSouthDeskGap: number;
  wardrobeCurvedGap: number;
  maxOpenLeafX: number;
}

export function checkDoorSwingClearance(
  door: DoorSpec = DOOR_SPEC,
  southDesk: Rect2D = FURNITURE_BOUNDS.pcDeskSouth,
  wardrobeCurved: Rect2D = FURNITURE_BOUNDS.mainWardrobeCurved
): DoorClearanceReport {
  let minSouthDeskGap = Infinity;
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const angle = (door.maxSwingRad * i) / steps;
    const tip = getDoorLeafTip(angle, door);
    const dx = Math.max(0, tip.x - southDesk.xMax);
    const dz = Math.max(0, southDesk.zMin - tip.z);
    const dist = Math.hypot(dx, dz);
    if (dist < minSouthDeskGap) {
      minSouthDeskGap = dist;
    }
  }
  const maxOpenLeafX = door.hinge.x - door.leafWidth;
  const wardrobeCurvedGap = door.zStart - wardrobeCurved.zMax;
  const valid = maxOpenLeafX > southDesk.xMax && wardrobeCurvedGap > 0.25 && minSouthDeskGap > 0.15;

  return {
    valid,
    minSouthDeskGap: Number(minSouthDeskGap.toFixed(4)),
    wardrobeCurvedGap: Number(wardrobeCurvedGap.toFixed(4)),
    maxOpenLeafX: Number(maxOpenLeafX.toFixed(4)),
  };
}

export function verifyRoomBudgets() {
  const step1ClearOfVanity = BED_PLATFORM.step1SouthStartX > FURNITURE_BOUNDS.vanityWing.xMax;
  const vanityClearOfStep2 = FURNITURE_BOUNDS.vanityWing.zMin >= BED_PLATFORM.step2Bounds.zMax;
  const vanityWidth = Number(
    (FURNITURE_BOUNDS.vanityWing.zMax - FURNITURE_BOUNDS.vanityWing.zMin).toFixed(3)
  );
  const step1WiderThanStep2 =
    BED_PLATFORM.step1EastXMax > BED_PLATFORM.step2Bounds.xMax &&
    BED_PLATFORM.step1SouthZMax > BED_PLATFORM.step2Bounds.zMax;
  const cornersRounded =
    BED_PLATFORM.step1CornerRadius >= 0.15 &&
    BED_PLATFORM.step2CornerRadius >= 0.12 &&
    DESK_ROUNDING.vanityOuterRadius >= 0.12 &&
    DESK_ROUNDING.southReturnOuterRadius >= 0.18;
  const step1ToWardrobeFloorGap = Number(
    (FURNITURE_BOUNDS.mainWardrobeClosed.xMin - BED_PLATFORM.step1EastXMax).toFixed(3)
  );
  const wardrobeDepth = Number(
    (FURNITURE_BOUNDS.mainWardrobeClosed.xMax - FURNITURE_BOUNDS.mainWardrobeClosed.xMin).toFixed(3)
  );
  const southEntryClearance = Number(
    (ROOM.width - FURNITURE_BOUNDS.pcDeskSouth.xMax).toFixed(3)
  );
  const isKingBed = BED_PLATFORM.mattressWidth === 1.8 && BED_PLATFORM.mattressLength === 2.0;
  const lowHeadboard = BED_PLATFORM.headboardTopY <= 1.15;
  const hasPcDeskRug =
    FURNITURE_BOUNDS.pcDeskRug.xMax - FURNITURE_BOUNDS.pcDeskRug.xMin >= 1.4 &&
    FURNITURE_BOUNDS.pcDeskRug.zMax - FURNITURE_BOUNDS.pcDeskRug.zMin >= 1.3;

  return {
    isKingBed,
    lowHeadboard,
    vanityWidth,
    vanityEnlarged: vanityWidth >= 0.80,
    hasPcDeskRug,
    step1ClearOfVanity,
    vanityClearOfStep2,
    step1WiderThanStep2,
    cornersRounded,
    headboardLShaped: BED_PLATFORM.headboardLShaped,
    slidingAluWardrobe:
      WARDROBE_SPEC.doorType === 'sliding' && WARDROBE_SPEC.material === 'alu-composite',
    xingfaDoor: DOOR_SPEC.material === 'xingfa-aluminum' && DOOR_SPEC.acousticSealed,
    acousticTreated: FINISHES_SPEC.acousticTreated && DOOR_SPEC.acousticSealed,
    step1ToWardrobeFloorGap,
    wardrobeDepth,
    southEntryClearance,
    doorOn4m2Wall: DOOR_SPEC.wall === 'east-4m2' && DOOR_SPEC.x === ROOM.width,
  };
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  overview: {
    id: 'overview',
    label: 'Toàn cảnh 3D',
    shortLabel: 'Toàn cảnh',
    position: { x: -0.45, y: 2.34, z: -4.65 },
    target: { x: 0.08, y: 0.96, z: 0.42 },
    fov: 46,
    recommendedCeiling: 'full',
  },
  pcCorner: {
    id: 'pcCorner',
    label: 'Góc PC, Bàn trang điểm & Thảm',
    shortLabel: 'PC & Trang điểm',
    position: { x: 0.82, y: 1.48, z: -0.22 },
    target: { x: -0.62, y: 1.02, z: 1.18 },
    fov: 58,
    recommendedCeiling: 'full',
  },
  platform: {
    id: 'platform',
    label: 'Giường 1m8×2m & Đầu giường thấp',
    shortLabel: 'Giường 1m8×2m',
    position: { x: 0.68, y: 1.64, z: 1.66 },
    target: { x: -0.10, y: 0.72, z: -0.78 },
    fov: 55,
    recommendedCeiling: 'full',
  },
  door: {
    id: 'door',
    label: 'Cửa nhôm Xingfa & Tủ Alu lùa',
    shortLabel: 'Cửa Xingfa & Tủ',
    position: { x: -0.96, y: 1.46, z: 0.96 },
    target: { x: 1.26, y: 1.22, z: 0.35 },
    fov: 58,
    recommendedCeiling: 'full',
  },
  ceiling: {
    id: 'ceiling',
    label: 'Trần thạch cao bo cong',
    shortLabel: 'Trần nhà',
    position: { x: 0.78, y: 0.98, z: 1.58 },
    target: { x: -0.1, y: 2.48, z: -0.42 },
    fov: 58,
    recommendedCeiling: 'full',
  },
  topdown: {
    id: 'topdown',
    label: 'Mặt bằng bố trí',
    shortLabel: 'Mặt bằng',
    position: { x: 0.0, y: 6.75, z: 0.08 },
    target: { x: 0.0, y: 0.0, z: 0.0 },
    fov: 40,
    recommendedCeiling: 'hidden',
  },
};

export interface LightingProfile {
  id: LightingMode;
  label: string;
  backgroundHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  keyColorHex: number;
  keyIntensity: number;
  linearLedColorHex: number;
  linearLedEmissiveIntensity: number;
  coveColorHex: number;
  coveEmissiveIntensity: number;
  downlightColorHex: number;
  downlightEmissiveIntensity: number;
  interiorFillColorHex: number;
  interiorFillIntensity: number;
  pcAccentColorHex: number;
  pcSecondaryColorHex: number;
  pcAccentIntensity: number;
  exposure: number;
}

/**
 * Refined Boutique-Luxury lighting rig:
 * - 'day': Serene natural architectural daylight with warm champagne accents & crisp subtle PC corner LEDs
 * - 'warm': Luxurious 5-star hotel evening ambiance (soft warm 2700K cove & sconce glow)
 * - 'gaming': Room stays refined warm/dim boutique ambiance while ONLY the PC desk corner ignites with focused gaming RGB!
 */
export const LIGHTING_PROFILES: Record<LightingMode, LightingProfile> = {
  day: {
    id: 'day',
    label: 'Ban ngày',
    backgroundHex: 0x22201d,
    hemiSkyHex: 0xedf1f6,
    hemiGroundHex: 0x968c7f,
    hemiIntensity: 0.92,
    keyColorHex: 0xfff8ec,
    keyIntensity: 1.44,
    linearLedColorHex: 0xfffaf2,
    linearLedEmissiveIntensity: 1.55,
    coveColorHex: 0xffdca8,
    coveEmissiveIntensity: 1.28,
    downlightColorHex: 0xfff6e8,
    downlightEmissiveIntensity: 1.35,
    interiorFillColorHex: 0xfbf3e8,
    interiorFillIntensity: 1.85,
    pcAccentColorHex: 0x38bdf8,
    pcSecondaryColorHex: 0x818cf8,
    pcAccentIntensity: 0.95,
    exposure: 1.12,
  },
  warm: {
    id: 'warm',
    label: 'Ấm áp',
    backgroundHex: 0x181614,
    hemiSkyHex: 0x828894,
    hemiGroundHex: 0x5c4f41,
    hemiIntensity: 0.52,
    keyColorHex: 0xffd6a5,
    keyIntensity: 0.68,
    linearLedColorHex: 0xffd9a0,
    linearLedEmissiveIntensity: 2.05,
    coveColorHex: 0xffb76b,
    coveEmissiveIntensity: 2.15,
    downlightColorHex: 0xffd194,
    downlightEmissiveIntensity: 1.90,
    interiorFillColorHex: 0xffc685,
    interiorFillIntensity: 2.55,
    pcAccentColorHex: 0xf59e0b,
    pcSecondaryColorHex: 0xfbbf24,
    pcAccentIntensity: 1.05,
    exposure: 1.09,
  },
  gaming: {
    id: 'gaming',
    label: 'Góc PC',
    backgroundHex: 0x141315,
    hemiSkyHex: 0x626675,
    hemiGroundHex: 0x3e3832,
    hemiIntensity: 0.36,
    keyColorHex: 0xe6dacb,
    keyIntensity: 0.42,
    // Keep the rest of the room refined & warm-dimmed; ONLY the PC corner pops with RGB!
    linearLedColorHex: 0xffdfb3,
    linearLedEmissiveIntensity: 0.85,
    coveColorHex: 0xffb86c,
    coveEmissiveIntensity: 1.35,
    downlightColorHex: 0xffd49e,
    downlightEmissiveIntensity: 0.75,
    interiorFillColorHex: 0xffe0b8,
    interiorFillIntensity: 1.15,
    pcAccentColorHex: 0x06b6d4,
    pcSecondaryColorHex: 0xc026d3,
    pcAccentIntensity: 2.85,
    exposure: 1.06,
  },
};
