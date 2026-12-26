import {
  ChevronDown,
  ChevronUp,
  DoorOpen,
  DoorClosed,
  Eye,
  EyeOff,
  Ruler,
  Map,
  Sun,
  Lamp,
  Monitor,
  Archive,
  PanelLeftOpen,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  type CeilingMode,
  type LightingMode,
} from '../scene/roomLayout';

interface ControlDockProps {
  activeCamera: CameraPresetId;
  onSelectCamera: (id: CameraPresetId) => void;
  lightingMode: LightingMode;
  onSelectLighting: (mode: LightingMode) => void;
  doorOpen: boolean;
  onToggleDoor: () => void;
  drawersOpen: boolean;
  onToggleDrawers: () => void;
  wardrobeOpen: boolean;
  onToggleWardrobe: () => void;
  ceilingMode: CeilingMode;
  onToggleCeiling: () => void;
  showDimensions: boolean;
  onToggleDimensions: () => void;
  onOpenBlueprint: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

const CAMERA_ORDER: CameraPresetId[] = [
  'overview',
  'pcCorner',
  'platform',
  'door',
  'ceiling',
  'topdown',
];

const LIGHTING_ITEMS: Array<{ id: LightingMode; label: string; icon: typeof Sun }> = [
  { id: 'day', label: 'Ban ngày', icon: Sun },
  { id: 'warm', label: 'Ấm áp', icon: Lamp },
  { id: 'gaming', label: 'Góc PC', icon: Monitor },
];

export function ControlDock({
  activeCamera,
  onSelectCamera,
  lightingMode,
  onSelectLighting,
  doorOpen,
  onToggleDoor,
  drawersOpen,
  onToggleDrawers,
  wardrobeOpen,
  onToggleWardrobe,
  ceilingMode,
  onToggleCeiling,
  showDimensions,
  onToggleDimensions,
  onOpenBlueprint,
  collapsed,
  onToggleCollapsed,
}: ControlDockProps) {
  const ceilingVisible = ceilingMode !== 'hidden';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex flex-col items-center px-3">
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Mở bảng điều khiển' : 'Ẩn bảng điều khiển'}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg border border-white/15 bg-[#1b1a18]/95 px-3 py-1 text-xs font-medium text-[#d9d3c9] transition-colors hover:bg-[#282623] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        <span>{collapsed ? 'Mở điều khiển' : 'Ẩn điều khiển'}</span>
      </button>

      {!collapsed && (
        <nav
          aria-label="Điều khiển mô hình 3D"
          className="pointer-events-auto flex max-w-[97vw] flex-wrap items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#191816]/95 px-3 py-2 shadow-2xl"
        >
          {/* Camera Presets */}
          <div
            role="group"
            aria-label="Góc máy"
            className="flex flex-wrap items-center justify-center gap-1 rounded-lg bg-white/5 p-1"
          >
            {CAMERA_ORDER.map((id) => {
              const preset = CAMERA_PRESETS[id];
              const active = activeCamera === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectCamera(id)}
                  aria-pressed={active}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#d4a96a] text-[#171512]'
                      : 'text-[#d8d3ca] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="hidden h-6 w-px bg-white/12 xl:block" aria-hidden="true" />

          {/* Lighting Modes */}
          <div
            role="group"
            aria-label="Ánh sáng"
            className="flex items-center gap-1 rounded-lg bg-white/5 p-1"
          >
            {LIGHTING_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = lightingMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectLighting(id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#f3ede2] text-[#171512]'
                      : 'text-[#d8d3ca] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden h-6 w-px bg-white/12 xl:block" aria-hidden="true" />

          {/* Interactive Scene Toggles */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={onToggleDrawers}
              aria-pressed={drawersOpen}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                drawersOpen
                  ? 'border-[#d4a96a]/65 bg-[#d4a96a]/20 text-[#f6deb8]'
                  : 'border-white/12 bg-white/5 text-[#d8d3ca] hover:bg-white/10 hover:text-white'
              }`}
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{drawersOpen ? 'Hạ giường & Hộc' : 'Nâng giường & Hộc'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleWardrobe}
              aria-pressed={wardrobeOpen}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                wardrobeOpen
                  ? 'border-[#d4a96a]/65 bg-[#d4a96a]/20 text-[#f6deb8]'
                  : 'border-white/12 bg-white/5 text-[#d8d3ca] hover:bg-white/10 hover:text-white'
              }`}
            >
              <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{wardrobeOpen ? 'Đóng tủ lùa' : 'Mở tủ lùa'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleDoor}
              aria-pressed={doorOpen}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                doorOpen
                  ? 'border-[#d4a96a]/65 bg-[#d4a96a]/20 text-[#f6deb8]'
                  : 'border-white/12 bg-white/5 text-[#d8d3ca] hover:bg-white/10 hover:text-white'
              }`}
            >
              {doorOpen ? (
                <DoorOpen className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <DoorClosed className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{doorOpen ? 'Đóng cửa' : 'Mở cửa'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleCeiling}
              aria-pressed={ceilingVisible}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                ceilingVisible
                  ? 'border-white/25 bg-white/12 text-white'
                  : 'border-white/12 bg-white/5 text-[#a8a298] hover:bg-white/10 hover:text-white'
              }`}
            >
              {ceilingVisible ? (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{ceilingVisible ? 'Ẩn trần' : 'Hiện trần'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleDimensions}
              aria-pressed={showDimensions}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showDimensions
                  ? 'border-[#d4a96a]/65 bg-[#d4a96a]/20 text-[#f6deb8]'
                  : 'border-white/12 bg-white/5 text-[#d8d3ca] hover:bg-white/10 hover:text-white'
              }`}
            >
              <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kích thước</span>
            </button>

            <button
              type="button"
              onClick={onOpenBlueprint}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1.5 text-xs font-medium text-[#f5f2ec] transition-colors hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Map className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bản vẽ 2D</span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
