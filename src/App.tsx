import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  type CeilingMode,
  type LightingMode,
} from './scene/roomLayout';
import { RoomSceneController } from './scene/RoomSceneController';
import { ControlDock } from './components/ControlDock';
import { BlueprintModal } from './components/BlueprintModal';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<RoomSceneController | null>(null);

  const [activeCamera, setActiveCamera] = useState<CameraPresetId>('overview');
  const [lightingMode, setLightingMode] = useState<LightingMode>('day');
  const [doorOpen, setDoorOpen] = useState<boolean>(true);
  const [drawersOpen, setDrawersOpen] = useState<boolean>(false);
  const [wardrobeOpen, setWardrobeOpen] = useState<boolean>(false);
  const [ceilingMode, setCeilingMode] = useState<CeilingMode>('full');
  const [showDimensions, setShowDimensions] = useState<boolean>(false);
  const [blueprintOpen, setBlueprintOpen] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let ctrl: RoomSceneController | null = null;
    try {
      ctrl = new RoomSceneController(container, {
        onContextLost: () => setWebglError('Kết nối đồ họa WebGL tạm gián đoạn.'),
        onContextRestored: () => setWebglError(null),
      });
      controllerRef.current = ctrl;
    } catch {
      setWebglError('Trình duyệt không hỗ trợ WebGL để hiển thị mô hình 3D.');
    }

    return () => {
      ctrl?.dispose();
      controllerRef.current = null;
    };
  }, []);

  const handleSelectCamera = useCallback((id: CameraPresetId) => {
    setActiveCamera(id);
    const recommended = CAMERA_PRESETS[id].recommendedCeiling;
    setCeilingMode(recommended);
    controllerRef.current?.setCameraPreset(id);
  }, []);

  const handleSelectLighting = useCallback((mode: LightingMode) => {
    setLightingMode(mode);
    controllerRef.current?.setLightingMode(mode);
  }, []);

  const handleToggleDoor = useCallback(() => {
    setDoorOpen((prev) => {
      const next = !prev;
      controllerRef.current?.setDoorOpen(next);
      return next;
    });
  }, []);

  const handleToggleDrawers = useCallback(() => {
    setDrawersOpen((prev) => {
      const next = !prev;
      controllerRef.current?.setPlatformDrawersOpen(next);
      return next;
    });
  }, []);

  const handleToggleWardrobe = useCallback(() => {
    setWardrobeOpen((prev) => {
      const next = !prev;
      controllerRef.current?.setWardrobeOpen(next);
      return next;
    });
  }, []);

  const handleToggleCeiling = useCallback(() => {
    setCeilingMode((prev) => {
      const next: CeilingMode = prev === 'hidden' ? 'full' : 'hidden';
      controllerRef.current?.setCeilingMode(next);
      return next;
    });
  }, []);

  const handleToggleDimensions = useCallback(() => {
    setShowDimensions((prev) => {
      const next = !prev;
      controllerRef.current?.setShowDimensions(next);
      return next;
    });
  }, []);

  // Keyboard shortcuts (1-6 cameras, B lift bed/drawers, T sliding Alu wardrobe, D door, C ceiling, H HUD)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (blueprintOpen) return;

      switch (e.key.toLowerCase()) {
        case '1':
          handleSelectCamera('overview');
          break;
        case '2':
          handleSelectCamera('pcCorner');
          break;
        case '3':
          handleSelectCamera('platform');
          break;
        case '4':
          handleSelectCamera('door');
          break;
        case '5':
          handleSelectCamera('ceiling');
          break;
        case '6':
          handleSelectCamera('topdown');
          break;
        case 'b':
          handleToggleDrawers();
          break;
        case 't':
          handleToggleWardrobe();
          break;
        case 'd':
          handleToggleDoor();
          break;
        case 'c':
          handleToggleCeiling();
          break;
        case 'h':
          setDockCollapsed((prev) => !prev);
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    blueprintOpen,
    handleSelectCamera,
    handleToggleCeiling,
    handleToggleDoor,
    handleToggleDrawers,
    handleToggleWardrobe,
  ]);

  return (
    <main
      className="relative h-screen w-screen overflow-hidden bg-[#181715]"
      data-camera={activeCamera}
      data-lighting={lightingMode}
      data-door={doorOpen ? 'open' : 'closed'}
      data-drawers={drawersOpen ? 'open' : 'closed'}
      data-wardrobe={wardrobeOpen ? 'open' : 'closed'}
      data-ceiling={ceilingMode}
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div
        ref={mountRef}
        data-testid="room-3d-viewport"
        className="h-full w-full"
        aria-label="Không gian 3D phòng ngủ sang trọng cách âm 3,2m nhân 4,2m với góc PC gaming"
      />

      {/* Minimal Top-Left Title & Architectural Spec Badge */}
      <header className="pointer-events-none fixed left-4 top-4 z-10 max-w-xl rounded-xl border border-white/15 bg-[#191816]/90 px-3.5 py-2 shadow-xl">
        <h1 className="text-sm font-semibold tracking-tight text-[#f7f4ee] sm:text-base">
          Phòng ngủ Sang trọng <span className="font-mono-num">3,2 × 4,2m</span>
        </h1>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[#d5cdc1]">
          <span>Giường nâng 1m8×2m</span>
          <span aria-hidden="true">·</span>
          <span>Tủ Alu cửa lùa</span>
          <span aria-hidden="true">·</span>
          <span>Cửa Xingfa</span>
          <span aria-hidden="true">·</span>
          <span>Cách âm</span>
        </p>
      </header>

      {/* Graceful WebGL Fallback */}
      {webglError && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#181715]/95 p-6 text-center">
          <div className="max-w-md rounded-xl border border-white/15 bg-[#22201d] p-6">
            <p className="text-sm font-medium text-white">{webglError}</p>
            <button
              type="button"
              onClick={() => setBlueprintOpen(true)}
              className="mt-4 rounded-lg bg-[#d4a96a] px-4 py-2 text-xs font-semibold text-[#171512] cursor-pointer"
            >
              Xem bản vẽ mặt bằng 2D
            </button>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <ControlDock
        activeCamera={activeCamera}
        onSelectCamera={handleSelectCamera}
        lightingMode={lightingMode}
        onSelectLighting={handleSelectLighting}
        doorOpen={doorOpen}
        onToggleDoor={handleToggleDoor}
        drawersOpen={drawersOpen}
        onToggleDrawers={handleToggleDrawers}
        wardrobeOpen={wardrobeOpen}
        onToggleWardrobe={handleToggleWardrobe}
        ceilingMode={ceilingMode}
        onToggleCeiling={handleToggleCeiling}
        showDimensions={showDimensions}
        onToggleDimensions={handleToggleDimensions}
        onOpenBlueprint={() => setBlueprintOpen(true)}
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((prev) => !prev)}
      />

      {/* 2D Updated Floor Plan & Reference Comparison Modal */}
      <BlueprintModal open={blueprintOpen} onClose={() => setBlueprintOpen(false)} />
    </main>
  );
}
