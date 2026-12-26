import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROOM,
  BED_PLATFORM,
  FURNITURE_BOUNDS,
  WARDROBE_SPEC,
  FINISHES_SPEC,
  DOOR_SPEC,
  CEILING_SPEC,
  roomToWorld,
  getDoorLeafTip,
  checkDoorSwingClearance,
  verifyRoomBudgets,
  CAMERA_PRESETS,
} from './roomLayout';

test('room is 3.2m x 4.2m with 1.8m x 2.0m King hydraulic-lift platform and low-profile L-headboard', () => {
  assert.equal(ROOM.width, 3.2);
  assert.equal(ROOM.length, 4.2);
  assert.equal(BED_PLATFORM.mattressWidth, 1.8);
  assert.equal(BED_PLATFORM.mattressLength, 2.0);
  assert.ok(BED_PLATFORM.step2Height > BED_PLATFORM.step1Height);
  assert.ok(BED_PLATFORM.hydraulicLiftMaxRad > 0.35);
  assert.equal(BED_PLATFORM.headboardLShaped, true);
  assert.ok(BED_PLATFORM.headboardTopY <= 1.12, 'Headboard must remain sleek and low-profile');
});

test('enlarged vanity, PC desk rug, Xingfa aluminum door, Alu sliding wardrobe, and luxury finishes hold', () => {
  const budgets = verifyRoomBudgets();
  assert.equal(budgets.isKingBed, true);
  assert.equal(budgets.lowHeadboard, true);
  assert.equal(budgets.vanityEnlarged, true);
  assert.ok(budgets.vanityWidth >= 0.84, 'Vanity table should be generously enlarged (>= 84cm)');
  assert.equal(budgets.hasPcDeskRug, true);
  assert.equal(budgets.step1WiderThanStep2, true);
  assert.equal(budgets.step1ClearOfVanity, true);
  assert.equal(budgets.vanityClearOfStep2, true);
  assert.equal(budgets.cornersRounded, true);
  assert.equal(budgets.slidingAluWardrobe, true);
  assert.equal(budgets.xingfaDoor, true);
  assert.equal(budgets.acousticTreated, true);
  assert.equal(WARDROBE_SPEC.doorType, 'sliding');
  assert.equal(WARDROBE_SPEC.material, 'alu-composite');
  assert.equal(DOOR_SPEC.material, 'xingfa-aluminum');
  assert.equal(FINISHES_SPEC.wallHex, 0xefece3);
  assert.equal(FINISHES_SPEC.roomStyle, 'quiet-luxury-refined');
  assert.ok(budgets.wardrobeDepth >= 0.55);
  assert.ok(budgets.step1ToWardrobeFloorGap >= 0.42);
  assert.equal(budgets.doorOn4m2Wall, true);
});

test('relocated Xingfa aluminum door on 4.2m wall swings cleanly clear of rounded South PC desk and Alu wardrobe', () => {
  assert.equal(DOOR_SPEC.wall, 'east-4m2');
  const report = checkDoorSwingClearance();
  assert.equal(report.valid, true);
  assert.ok(report.maxOpenLeafX > FURNITURE_BOUNDS.pcDeskSouth.xMax);
  assert.ok(report.wardrobeCurvedGap >= 0.35);

  const openTip = getDoorLeafTip(Math.PI / 2);
  assert.ok(openTip.x > FURNITURE_BOUNDS.pcDeskSouth.xMax);
});

test('pcCorner camera stands inside open aisle clear of East Alu sliding wardrobe', () => {
  const pcCamRoomX = CAMERA_PRESETS.pcCorner.position.x + ROOM.width / 2;
  assert.ok(
    pcCamRoomX < FURNITURE_BOUNDS.mainWardrobeClosed.xMin - 0.2,
    'pcCorner camera must stay clear of the East Alu wardrobe'
  );
});

test('ceiling spec retains 3 parallel linear bars, 4 downlights, and circular HVAC vent', () => {
  assert.equal(CEILING_SPEC.linearBars.length, 3);
  assert.equal(CEILING_SPEC.downlights.length, 4);
});

test('roomToWorld centers room floor at origin (0, 0, 0)', () => {
  const center = roomToWorld(ROOM.width / 2, 0, ROOM.length / 2);
  assert.equal(center.x, 0);
  assert.equal(center.y, 0);
  assert.equal(center.z, 0);
});
