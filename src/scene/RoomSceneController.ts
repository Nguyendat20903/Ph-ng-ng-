import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BED_PLATFORM,
  CAMERA_PRESETS,
  DOOR_SPEC,
  LIGHTING_PROFILES,
  ROOM,
  roomToWorld,
  type CameraPresetId,
  type CeilingMode,
  type LightingMode,
} from './roomLayout';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import { buildRoomShell, type RoomShellHandles } from './buildRoomShell';
import { buildFurniture, type FurnitureHandles } from './buildFurniture';

export interface SceneOptions {
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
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

export class RoomSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private shell: RoomShellHandles;
  private furniture: FurnitureHandles;

  // Lights
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private ceilingFillLight: THREE.PointLight;
  private coveAccentLight: THREE.PointLight;
  private pcGlowLight: THREE.PointLight;

  // Render scheduling & transitions
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private disposed = false;
  private lastTickTime = performance.now();

  // Interactive animated states
  private cameraTransitionActive = false;
  private desiredFov = CAMERA_PRESETS.overview.fov;
  private doorTargetRad = 0.58; // Slightly ajar on launch so the relocated 4.2m acoustic door reads immediately
  private doorCurrentRad = 0.58;
  private drawersTarget = 0; // 0 = closed, 1 = hydraulic bed lifted + step drawers open
  private drawersCurrent = 0;
  private wardrobeTarget = 0; // 0 = closed, 1 = brushed-Alu sliding door slid open
  private wardrobeCurrent = 0;
  private ceilingMode: CeilingMode = 'full';
  private autoCutaway = true;
  private currentPreset: CameraPresetId = 'overview';

  private resizeObserver: ResizeObserver;
  private handleContextLost: (e: Event) => void;
  private handleContextRestored: () => void;

  constructor(container: HTMLElement, options: SceneOptions = {}) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LIGHTING_PROFILES.day.exposure;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(LIGHTING_PROFILES.day.backgroundHex);
    this.scene.fog = new THREE.FogExp2(LIGHTING_PROFILES.day.backgroundHex, 0.032);

    // Mandatory procedural studio PBR environment map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const initial = CAMERA_PRESETS.overview;
    this.camera = new THREE.PerspectiveCamera(initial.fov, width / height, 0.08, 45);
    this.camera.position.set(initial.position.x, initial.position.y, initial.position.z);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(initial.target.x, initial.target.y, initial.target.z);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 0.8;
    this.controls.maxDistance = 12.5;
    this.controls.maxPolarAngle = Math.PI * 0.88;
    this.controls.update();

    // Stop camera preset transition as soon as the user manually drags/zooms
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });
    this.controls.addEventListener('change', () => {
      this.updateWallCutaway();
      this.requestRender();
    });

    // Build textures, architectural shell, and furniture
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.shell = buildRoomShell(this.textures);
    this.furniture = buildFurniture(this.textures);

    this.scene.add(this.shell.root);
    this.scene.add(this.furniture.root);

    // Set initial slightly-ajar door angle so user immediately notices the relocated door on the 4.2m wall
    this.shell.doorPivot.rotation.y = this.doorCurrentRad;

    // 3-point + interior architectural lighting rig (1 shadow caster, 3 unshadowed point lights)
    this.hemiLight = new THREE.HemisphereLight(
      LIGHTING_PROFILES.day.hemiSkyHex,
      LIGHTING_PROFILES.day.hemiGroundHex,
      LIGHTING_PROFILES.day.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(
      LIGHTING_PROFILES.day.keyColorHex,
      LIGHTING_PROFILES.day.keyIntensity
    );
    this.keyLight.position.set(-2.8, 5.2, -3.6);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 16;
    const d = 4.2;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    const centerTrayWorld = roomToWorld(1.85, 2.35, 2.35);
    this.ceilingFillLight = new THREE.PointLight(
      LIGHTING_PROFILES.day.interiorFillColorHex,
      LIGHTING_PROFILES.day.interiorFillIntensity,
      8.5,
      1.6
    );
    this.ceilingFillLight.position.set(centerTrayWorld.x, centerTrayWorld.y, centerTrayWorld.z);
    this.scene.add(this.ceilingFillLight);

    const entryWorld = roomToWorld(2.35, 2.25, 3.25);
    this.coveAccentLight = new THREE.PointLight(
      LIGHTING_PROFILES.day.coveColorHex,
      1.0,
      6.0,
      1.7
    );
    this.coveAccentLight.position.set(entryWorld.x, entryWorld.y, entryWorld.z);
    this.scene.add(this.coveAccentLight);

    const pcWorld = roomToWorld(0.55, 1.15, 3.35);
    this.pcGlowLight = new THREE.PointLight(
      LIGHTING_PROFILES.day.pcAccentColorHex,
      LIGHTING_PROFILES.day.pcAccentIntensity,
      3.4,
      1.8
    );
    this.pcGlowLight.position.set(pcWorld.x, pcWorld.y, pcWorld.z);
    this.scene.add(this.pcGlowLight);

    this.applyLighting('day');
    this.updateWallCutaway();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // WebGL context loss safety
    this.handleContextLost = (e: Event) => {
      e.preventDefault();
      options.onContextLost?.();
    };
    this.handleContextRestored = () => {
      options.onContextRestored?.();
      this.requestRender();
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.requestRender();
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const size = this.renderer.getSize(new THREE.Vector2());
    if (size.x === width && size.y === height) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.isSoftwareGl) {
      // Cancel any pending software-GL sleep so the resized buffer repaints immediately
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.renderBusy = false;
    }
    this.requestRender();
  }

  /**
   * Automatically hides exterior walls standing directly between the camera and the room interior
   * so the user can orbit freely around the room without walls obstructing the view.
   */
  private updateWallCutaway() {
    const cam = this.camera.position;
    const halfW = ROOM.width / 2;
    const halfL = ROOM.length / 2;

    if (!this.autoCutaway || this.currentPreset === 'ceiling') {
      this.shell.walls.north.visible = true;
      this.shell.walls.south.visible = true;
      this.shell.walls.west.visible = true;
      this.shell.walls.east.visible = true;
    } else if (this.currentPreset === 'topdown') {
      this.shell.walls.north.visible = true;
      this.shell.walls.south.visible = true;
      this.shell.walls.west.visible = true;
      this.shell.walls.east.visible = true;
    } else {
      const margin = 0.08;
      this.shell.walls.north.visible = cam.z > -halfL - margin;
      this.shell.walls.south.visible = cam.z < halfL + margin;
      this.shell.walls.west.visible = cam.x > -halfW - margin;
      this.shell.walls.east.visible = cam.x < halfW + margin;
    }

    // Keep the North wing of the L-shaped headboard synced with the North wall cutaway
    this.furniture.northHeadboardGroup.visible = this.shell.walls.north.visible;

    // Ceiling visibility modes
    if (this.ceilingMode === 'hidden') {
      this.shell.ceilingGroup.visible = false;
    } else if (this.ceilingMode === 'cutaway') {
      this.shell.ceilingGroup.visible = true;
      this.shell.ceilingRoofCap.visible = cam.y < ROOM.height + 0.1;
    } else {
      this.shell.ceilingGroup.visible = true;
      this.shell.ceilingRoofCap.visible = true;
    }
  }

  public setCameraPreset(presetId: CameraPresetId) {
    const preset = CAMERA_PRESETS[presetId];
    this.currentPreset = presetId;
    this.ceilingMode = preset.recommendedCeiling;
    _camTargetPos.set(preset.position.x, preset.position.y, preset.position.z);
    _camTargetLook.set(preset.target.x, preset.target.y, preset.target.z);
    this.desiredFov = preset.fov;

    if (this.isSoftwareGl) {
      // Immediate crisp transition on CPU software WebGL so interactions never lag
      this.camera.position.copy(_camTargetPos);
      this.controls.target.copy(_camTargetLook);
      this.camera.fov = this.desiredFov;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      this.cameraTransitionActive = false;
    } else {
      this.cameraTransitionActive = true;
    }

    this.updateWallCutaway();
    this.requestRender();
  }

  public setLightingMode(mode: LightingMode) {
    this.applyLighting(mode);
    this.requestRender();
  }

  private applyLighting(mode: LightingMode) {
    const p = LIGHTING_PROFILES[mode];
    this.scene.background = new THREE.Color(p.backgroundHex);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(p.backgroundHex);
    }
    this.renderer.toneMappingExposure = p.exposure;

    this.hemiLight.color.setHex(p.hemiSkyHex);
    this.hemiLight.groundColor.setHex(p.hemiGroundHex);
    this.hemiLight.intensity = p.hemiIntensity;

    this.keyLight.color.setHex(p.keyColorHex);
    this.keyLight.intensity = p.keyIntensity;

    this.ceilingFillLight.color.setHex(p.interiorFillColorHex);
    this.ceilingFillLight.intensity = p.interiorFillIntensity;

    this.coveAccentLight.color.setHex(p.coveColorHex);
    this.coveAccentLight.intensity = mode === 'warm' ? 1.55 : mode === 'gaming' ? 1.35 : 0.95;

    this.pcGlowLight.color.setHex(p.pcAccentColorHex);
    this.pcGlowLight.intensity = p.pcAccentIntensity;

    for (const mat of this.shell.linearLedMaterials) {
      mat.emissive.setHex(p.linearLedColorHex);
      mat.emissiveIntensity = p.linearLedEmissiveIntensity;
    }
    this.shell.coveLedMaterial.emissive.setHex(p.coveColorHex);
    this.shell.coveLedMaterial.emissiveIntensity = p.coveEmissiveIntensity;

    for (const mat of this.shell.downlightMaterials) {
      mat.emissive.setHex(p.downlightColorHex);
      mat.emissiveIntensity = p.downlightEmissiveIntensity;
    }

    for (const mat of this.furniture.pcAccentMaterials) {
      mat.color.setHex(p.pcAccentColorHex);
      mat.emissive.setHex(p.pcAccentColorHex);
      mat.emissiveIntensity = mode === 'gaming' ? 2.6 : 1.55;
    }

    for (const mat of this.furniture.pcSecondaryMaterials) {
      mat.color.setHex(p.pcSecondaryColorHex);
      mat.emissive.setHex(p.pcSecondaryColorHex);
      mat.emissiveIntensity = mode === 'gaming' ? 2.5 : 1.45;
    }

    for (const mat of this.furniture.shelfLedMaterials) {
      mat.emissive.setHex(p.coveColorHex);
      mat.emissiveIntensity = mode === 'warm' ? 1.85 : 1.25;
    }
  }

  public setDoorOpen(open: boolean) {
    this.doorTargetRad = open ? DOOR_SPEC.maxSwingRad * 0.94 : 0;
    if (this.isSoftwareGl) {
      this.doorCurrentRad = this.doorTargetRad;
      this.shell.doorPivot.rotation.y = this.doorCurrentRad;
    }
    this.requestRender();
  }

  private applyDrawerAndLiftPositions(progress: number) {
    // 1. Slide out Step 1 under-platform storage drawers
    for (const d of this.furniture.platformDrawers) {
      d.group.position.set(
        d.closedPos.x + d.slideDelta.x * progress,
        d.closedPos.y + d.slideDelta.y * progress,
        d.closedPos.z + d.slideDelta.z * progress
      );
    }
    // 2. Hydraulically tilt up the 1.8m x 2.0m King mattress frame to reveal the under-bed storage vault!
    this.furniture.bedLiftPivot.rotation.z = progress * BED_PLATFORM.hydraulicLiftMaxRad;
    // 3. Synchronize twin hydraulic gas-lift struts inside the vault
    for (const strut of this.furniture.bedLiftStruts) {
      strut.rotation.z = THREE.MathUtils.lerp(Math.PI / 2 - 0.12, 0.42, progress);
      strut.position.y = BED_PLATFORM.step1Height + THREE.MathUtils.lerp(0.12, 0.36, progress);
    }
  }

  public setPlatformDrawersOpen(open: boolean) {
    this.drawersTarget = open ? 1 : 0;
    if (this.isSoftwareGl) {
      this.drawersCurrent = this.drawersTarget;
      this.applyDrawerAndLiftPositions(this.drawersCurrent);
    }
    this.requestRender();
  }

  private applyWardrobePosition(progress: number) {
    for (const door of this.furniture.wardrobeSlidingDoors) {
      door.mesh.position.z = door.closedZ + door.slideDeltaZ * progress;
    }
  }

  public setWardrobeOpen(open: boolean) {
    this.wardrobeTarget = open ? 1 : 0;
    if (this.isSoftwareGl) {
      this.wardrobeCurrent = this.wardrobeTarget;
      this.applyWardrobePosition(this.wardrobeCurrent);
    }
    this.requestRender();
  }

  public setCeilingMode(mode: CeilingMode) {
    this.ceilingMode = mode;
    this.updateWallCutaway();
    this.requestRender();
  }

  public setShowDimensions(visible: boolean) {
    this.furniture.dimensionGroup.visible = visible;
    this.requestRender();
  }

  public setAutoCutaway(enabled: boolean) {
    this.autoCutaway = enabled;
    this.updateWallCutaway();
    this.requestRender();
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  public requestRender() {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;

    this.frameId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTickTime) / 1000));
      this.lastTickTime = now;

      let keepAnimating = false;

      // Smooth damped camera transition
      if (this.cameraTransitionActive) {
        const alpha = 1 - Math.exp(-7.5 * dt);
        this.camera.position.lerp(_camTargetPos, alpha);
        this.controls.target.lerp(_camTargetLook, alpha);
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.desiredFov, alpha);
        this.camera.updateProjectionMatrix();

        const distPos = this.camera.position.distanceTo(_camTargetPos);
        const distLook = this.controls.target.distanceTo(_camTargetLook);
        if (distPos < 0.01 && distLook < 0.01 && Math.abs(this.camera.fov - this.desiredFov) < 0.08) {
          this.camera.position.copy(_camTargetPos);
          this.controls.target.copy(_camTargetLook);
          this.camera.fov = this.desiredFov;
          this.camera.updateProjectionMatrix();
          this.cameraTransitionActive = false;
        } else {
          keepAnimating = true;
        }
      }

      // Smooth damped door swing animation
      if (Math.abs(this.doorCurrentRad - this.doorTargetRad) > 0.002) {
        const doorAlpha = 1 - Math.exp(-8.5 * dt);
        this.doorCurrentRad = THREE.MathUtils.lerp(this.doorCurrentRad, this.doorTargetRad, doorAlpha);
        this.shell.doorPivot.rotation.y = this.doorCurrentRad;
        keepAnimating = true;
      } else if (this.doorCurrentRad !== this.doorTargetRad) {
        this.doorCurrentRad = this.doorTargetRad;
        this.shell.doorPivot.rotation.y = this.doorCurrentRad;
      }

      // Smooth damped hydraulic bed lift + under-step storage drawers animation
      if (Math.abs(this.drawersCurrent - this.drawersTarget) > 0.002) {
        const drawerAlpha = 1 - Math.exp(-6.8 * dt);
        this.drawersCurrent = THREE.MathUtils.lerp(this.drawersCurrent, this.drawersTarget, drawerAlpha);
        this.applyDrawerAndLiftPositions(this.drawersCurrent);
        keepAnimating = true;
      } else if (this.drawersCurrent !== this.drawersTarget) {
        this.drawersCurrent = this.drawersTarget;
        this.applyDrawerAndLiftPositions(this.drawersCurrent);
      }

      // Smooth damped brushed-Alu sliding wardrobe doors animation
      if (Math.abs(this.wardrobeCurrent - this.wardrobeTarget) > 0.002) {
        const wAlpha = 1 - Math.exp(-7.5 * dt);
        this.wardrobeCurrent = THREE.MathUtils.lerp(this.wardrobeCurrent, this.wardrobeTarget, wAlpha);
        this.applyWardrobePosition(this.wardrobeCurrent);
        keepAnimating = true;
      } else if (this.wardrobeCurrent !== this.wardrobeTarget) {
        this.wardrobeCurrent = this.wardrobeTarget;
        this.applyWardrobePosition(this.wardrobeCurrent);
      }

      this.controls.update();
      this.updateWallCutaway();
      this.renderer.render(this.scene, this.camera);

      const finish = () => {
        if (this.disposed) return;
        this.renderBusy = false;
        if (this.renderDirty || keepAnimating) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(finish);
      } else {
        finish();
      }
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Sprite) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if ('map' in m && m.map && m.map instanceof THREE.Texture) {
            // Shared textures disposed below; Sprite label textures disposed safely
            if (obj instanceof THREE.Sprite) m.map.dispose();
          }
          m.dispose();
        }
      }
    });

    this.textures.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
