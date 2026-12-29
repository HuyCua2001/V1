import { useMemo, useState } from 'react';
import {
  Eye,
  Maximize2,
  Minimize2,
  RotateCcw,
  Shuffle,
  X,
} from 'lucide-react';
import {
  ACCENT_SWATCHES,
  ARMOR_FINISHES,
  ENGINE_MODULES,
  HULL_MODULES,
  PLAYER_SHIP_PRESETS,
  TAIL_MODULES,
  TURRET_MODULES,
  WING_MODULES,
  applyPresetToDesign,
  createDefaultDesignForSlot,
  getShipSlotTitle,
  isClassicDesign,
  isGunmetalSpecialDesign,
  randomizePlayerShipDesign,
  type DesignModuleOption,
  type SilhouetteIconKey,
} from '../blackhole/shipDesignCatalog';
import type {
  PlayerShipDesignConfig,
  PlayerShipDesignSlot,
} from '../blackhole/types';
import { PLAYER_EXHAUST_STYLE_OPTIONS } from '../blackhole/playerExhaustSlitVfx';
import {
  DEFAULT_GUNMETAL_LE_CONFIG,
  DEFAULT_LE_ARMOR_ACCENT_HEX,
  DEFAULT_LE_ARMOR_PRIMARY_HEX,
  LE_AGENT_BLACK_SWATCHES,
  LE_AGENT_RED_SWATCHES,
  LE_ARMOR_OPTIONS,
  LE_ENGINE_OPTIONS,
  LE_GLOW_OPTIONS,
  LE_HULL_OPTIONS,
  LE_PLUME_OPTIONS,
  LE_PRESETS,
  LE_TAIL_OPTIONS,
  LE_WING_OPTIONS,
  normalizeGunmetalLEConfig,
  type GunmetalLEConfig,
  type LEOptionMeta,
} from '../spacefighter/fighterGunmetalCatalog';

export interface ShipDesignPanelProps {
  slot: PlayerShipDesignSlot;
  design: PlayerShipDesignConfig;
  onChange: (next: PlayerShipDesignConfig) => void;
  onClose: () => void;
  tone?: 'amber' | 'cyan';
  isCockpitView?: boolean;
  onSwitchExterior?: () => void;
  className?: string;
}

type DesignTab = 'presets' | 'modular' | 'fx';

function ShipSilhouetteIcon({
  kind,
  accentHex,
  active,
}: {
  kind: SilhouetteIconKey;
  accentHex: string;
  active: boolean;
}) {
  const hullFill = active ? '#e2e8f0' : '#94a3b8';
  const armorFill = active ? '#475569' : '#334155';

  return (
    <svg
      viewBox="0 0 64 40"
      className="h-6.5 w-full"
      aria-hidden="true"
    >
      {kind === 'classic' && (
        <g>
          <polygon points="56,20 38,14 14,15 10,20 14,25 38,26" fill={hullFill} />
          <polygon points="30,15 16,5 12,15" fill={armorFill} />
          <polygon points="30,25 16,35 12,25" fill={armorFill} />
          <rect x="24" y="18.5" width="14" height="3" fill={accentHex} />
        </g>
      )}
      {kind === 'spear' && (
        <g>
          <polygon points="60,20 40,16 12,17 8,20 12,23 40,24" fill={hullFill} />
          <polygon points="28,16.5 14,7 10,17" fill={armorFill} />
          <polygon points="28,23.5 14,33 10,23" fill={armorFill} />
          <rect x="20" y="19" width="24" height="2" fill={accentHex} />
        </g>
      )}
      {kind === 'wedge' && (
        <g>
          <polygon points="58,20 14,7 10,14 14,20 10,26 14,33" fill={hullFill} />
          <polygon points="44,20 18,12 18,28" fill={armorFill} />
          <line x1="20" y1="20" x2="48" y2="20" stroke={accentHex} strokeWidth="2.2" />
        </g>
      )}
      {kind === 'catamaran' && (
        <g>
          <polygon points="56,11 14,9 10,13 14,16 50,15" fill={hullFill} />
          <polygon points="56,29 14,31 10,27 14,24 50,25" fill={hullFill} />
          <rect x="20" y="14" width="16" height="12" fill={armorFill} />
          <rect x="24" y="18" width="10" height="4" fill={accentHex} />
        </g>
      )}
      {kind === 'modular' && (
        <g>
          <rect x="12" y="16" width="42" height="8" fill={armorFill} />
          <rect x="38" y="11" width="10" height="18" fill={hullFill} />
          <rect x="22" y="9" width="12" height="22" fill={hullFill} />
          <rect x="10" y="12" width="8" height="16" fill={hullFill} />
          <rect x="18" y="19" width="28" height="2" fill={accentHex} />
        </g>
      )}
      {kind === 'stealth' && (
        <g>
          <polygon points="58,20 40,13 24,5 12,12 19,20 12,28 24,35 40,27" fill={hullFill} />
          <polygon points="46,20 26,14 22,20 26,26" fill={armorFill} />
          <polyline points="24,14 38,20 24,26" fill="none" stroke={accentHex} strokeWidth="1.8" />
        </g>
      )}
      {kind === 'crescent' && (
        <g>
          <path
            d="M48,7 C24,6 10,12 10,20 C10,28 24,34 48,33 C33,29 25,25 25,20 C25,15 33,11 48,7 Z"
            fill={hullFill}
          />
          <polygon points="36,20 14,15 14,25" fill={armorFill} />
          <circle cx="24" cy="20" r="2.8" fill={accentHex} />
        </g>
      )}
      {kind === 'x_wing' && (
        <g>
          <polygon points="58,20 38,16 12,17 10,20 12,23 38,24" fill={hullFill} />
          <polygon points="30,17 16,5 11,8 22,17" fill={armorFill} />
          <polygon points="30,23 16,35 11,32 22,23" fill={armorFill} />
          <line x1="16" y1="6" x2="26" y2="6" stroke={accentHex} strokeWidth="1.8" />
          <line x1="16" y1="34" x2="26" y2="34" stroke={accentHex} strokeWidth="1.8" />
        </g>
      )}
      {kind === 'v_wing' && (
        <g>
          <polygon points="54,20 14,16 10,20 14,24" fill={hullFill} />
          <polygon points="22,17 44,5 48,9 30,18" fill={armorFill} />
          <polygon points="22,23 44,35 48,31 30,22" fill={armorFill} />
          <rect x="26" y="19" width="16" height="2" fill={accentHex} />
        </g>
      )}
      {kind === 'asymmetric' && (
        <g>
          <polygon points="56,16 14,13 10,17 14,21 50,19" fill={hullFill} />
          <rect x="24" y="20" width="10" height="8" fill={armorFill} />
          <polygon points="52,29 18,26 16,32 48,33" fill={hullFill} />
          <rect x="28" y="28.5" width="18" height="2" fill={accentHex} />
        </g>
      )}
      {kind === 'monolith' && (
        <g>
          <polygon points="56,14 56,26 48,30 12,30 10,25 10,15 12,10 48,10" fill={hullFill} />
          <rect x="16" y="14" width="32" height="12" fill={armorFill} />
          <rect x="20" y="12.5" width="24" height="1.8" fill={accentHex} />
          <rect x="20" y="25.7" width="24" height="1.8" fill={accentHex} />
        </g>
      )}
      {kind === 'orbital' && (
        <g>
          <ellipse cx="32" cy="20" rx="18" ry="12" fill="none" stroke={hullFill} strokeWidth="3.5" />
          <polygon points="52,20 34,15 12,17 10,20 12,23 34,25" fill={armorFill} />
          <circle cx="32" cy="20" r="3.4" fill={accentHex} />
        </g>
      )}
    </svg>
  );
}

function ModuleOptionGrid<T extends string>({
  title,
  options,
  value,
  isClassic,
  accentBtnClass,
  roundedClass,
  onSelect,
}: {
  title: string;
  options: ReadonlyArray<DesignModuleOption<T>>;
  value: T;
  isClassic: boolean;
  accentBtnClass: string;
  roundedClass: string;
  onSelect: (id: T) => void;
}) {
  return (
    <div className="space-y-0.5">
      <div className="text-[9.5px] font-medium uppercase tracking-wider text-stone-400">
        {title}
      </div>
      <div className="grid grid-cols-3 gap-1">
        {options.map((opt) => {
          const selected = !isClassic && value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              title={opt.label}
              onClick={() => onSelect(opt.id)}
              className={`h-5.5 border px-1.5 text-center text-[9.5px] font-medium truncate transition-colors ${roundedClass} ${
                selected
                  ? accentBtnClass
                  : 'border-white/10 bg-white/4 text-stone-300 hover:border-white/25 hover:bg-white/10 hover:text-white'
              }`}
            >
              {opt.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ShipDesignPanel({
  slot,
  design,
  onChange,
  onClose,
  tone = 'amber',
  isCockpitView = false,
  onSwitchExterior,
  className = '',
}: ShipDesignPanelProps) {
  const [tab, setTab] = useState<DesignTab>('presets');
  const presets = PLAYER_SHIP_PRESETS[slot];
  const classic = isClassicDesign(design);

  const activePresetLabel = useMemo(() => {
    if (classic) return 'Nguyên bản';
    if (design.presetId === 'custom') return 'Tùy chỉnh';
    return presets.find((p) => p.id === design.presetId)?.label ?? 'Tùy chỉnh';
  }, [classic, design.presetId, presets]);

  const isCyan = tone === 'cyan';
  const roundedClass = isCyan ? 'rounded-none' : 'rounded';
  const shellClass = isCyan
    ? 'border-cyan-400/35 bg-[#050b16]/94 text-slate-100 rounded-none'
    : 'border-white/15 bg-stone-950/94 text-stone-100 rounded-lg';
  const accentBtnClass = isCyan
    ? 'border-cyan-300/80 bg-cyan-500/22 text-cyan-100'
    : 'border-amber-400/80 bg-amber-500/22 text-amber-100';
  const primaryBtnClass = isCyan
    ? 'border-cyan-400 bg-cyan-400 text-slate-950 hover:bg-cyan-300'
    : 'border-amber-400 bg-amber-400 text-stone-950 hover:bg-amber-300';
  const tabActiveClass = isCyan
    ? 'border-cyan-400/80 bg-cyan-500/18 text-cyan-200'
    : 'border-amber-400/80 bg-amber-500/18 text-amber-200';
  const exclusiveTextClass = isCyan ? 'text-cyan-300' : 'text-amber-300';

  const defaultDesign = createDefaultDesignForSlot(slot);
  const isPureDefault =
    classic &&
    design.accentHex.toLowerCase() === defaultDesign.accentHex.toLowerCase() &&
    Math.abs((design.accentBrightness ?? 1.25) - 1.25) < 0.01 &&
    (design.exhaustStyle ?? 'classic') === 'classic' &&
    Math.abs((design.exhaustBrightness ?? 1.0) - 1.0) < 0.01;

  const isLE = isGunmetalSpecialDesign(design);
  const leConfig = useMemo(
    () =>
      normalizeGunmetalLEConfig(
        design.gunmetalLEConfig,
        design.gunmetalSkinId === 'photo_extracted' ? 'photo_extracted' : 'legendary',
      ),
    [design.gunmetalLEConfig, design.gunmetalSkinId],
  );

  const patchLE = (patch: Partial<GunmetalLEConfig>) => {
    const nextLE = normalizeGunmetalLEConfig({ ...leConfig, ...patch }, leConfig.armorId);
    onChange({
      ...design,
      gunmetalSkinId: nextLE.armorId === 'photo_extracted' ? 'photo_extracted' : 'legendary',
      gunmetalLEConfig: nextLE,
    });
  };

  const randomizeLE = () => {
    const pick = <T,>(arr: ReadonlyArray<T>): T => arr[Math.floor(Math.random() * arr.length)];
    patchLE({
      hullId: pick(LE_HULL_OPTIONS).id,
      wingId: pick(LE_WING_OPTIONS).id,
      tailId: pick(LE_TAIL_OPTIONS).id,
      engineId: pick(LE_ENGINE_OPTIONS).id,
      armorId: pick(LE_ARMOR_OPTIONS).id,
      glowId: pick(LE_GLOW_OPTIONS).id,
      plumeStyle: pick(LE_PLUME_OPTIONS).id,
      lightBrightness: 0.9 + Math.round(Math.random() * 6) * 0.1,
      exhaustBrightness: 0.85 + Math.round(Math.random() * 7) * 0.1,
    });
  };

  const isLEDefault =
    leConfig.hullId === DEFAULT_GUNMETAL_LE_CONFIG.hullId &&
    leConfig.wingId === DEFAULT_GUNMETAL_LE_CONFIG.wingId &&
    leConfig.tailId === DEFAULT_GUNMETAL_LE_CONFIG.tailId &&
    leConfig.engineId === DEFAULT_GUNMETAL_LE_CONFIG.engineId &&
    leConfig.armorId === DEFAULT_GUNMETAL_LE_CONFIG.armorId &&
    leConfig.armorPrimaryHex.toLowerCase() ===
      DEFAULT_GUNMETAL_LE_CONFIG.armorPrimaryHex.toLowerCase() &&
    leConfig.armorAccentHex.toLowerCase() ===
      DEFAULT_GUNMETAL_LE_CONFIG.armorAccentHex.toLowerCase() &&
    leConfig.glowId === DEFAULT_GUNMETAL_LE_CONFIG.glowId &&
    leConfig.plumeStyle === DEFAULT_GUNMETAL_LE_CONFIG.plumeStyle &&
    Math.abs(leConfig.lightBrightness - DEFAULT_GUNMETAL_LE_CONFIG.lightBrightness) < 0.01 &&
    Math.abs(leConfig.exhaustBrightness - DEFAULT_GUNMETAL_LE_CONFIG.exhaustBrightness) < 0.01 &&
    leConfig.surfaceDetailEnabled === DEFAULT_GUNMETAL_LE_CONFIG.surfaceDetailEnabled;

  const patchDesign = (patch: Partial<PlayerShipDesignConfig>) => {
    onChange({
      ...design,
      presetId: 'custom',
      ...patch,
    });
  };

  const renderLEOptionGroup = <T extends string>(
    title: string,
    options: ReadonlyArray<LEOptionMeta<T>>,
    value: T,
    onSelect: (id: T) => void,
  ) => (
    <div className="space-y-0.5">
      <div className="text-[9.5px] font-medium uppercase tracking-wider text-orange-300/80">
        {title}
      </div>
      <div className="grid grid-cols-2 gap-1">
        {options.map((opt) => {
          const selected = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              title={opt.desc}
              onClick={() => onSelect(opt.id)}
              className={`flex h-6 items-center gap-1 border px-1.5 text-left text-[9.5px] font-medium transition-colors ${roundedClass} ${
                selected
                  ? 'border-orange-400/90 bg-orange-500/24 text-orange-100'
                  : 'border-white/10 bg-white/4 text-stone-300 hover:border-white/25 hover:bg-white/10 hover:text-white'
              }`}
            >
              {opt.swatch && (
                <span className="flex h-3 w-3 shrink-0 overflow-hidden border border-white/25">
                  <span
                    className="h-full w-1/2"
                    style={{
                      backgroundColor:
                        opt.id === 'crimson_carbon' ? leConfig.armorPrimaryHex : opt.swatch,
                    }}
                  />
                  <span
                    className="h-full w-1/2"
                    style={{
                      backgroundColor:
                        opt.id === 'crimson_carbon'
                          ? leConfig.armorAccentHex
                          : (opt.swatch2 ?? opt.swatch),
                    }}
                  />
                </span>
              )}
              <span className="truncate">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderAgentArmorColorPickers = () => {
    if (leConfig.armorId !== 'crimson_carbon') return null;
    const renderColorRow = (
      label: string,
      hex: string,
      fallback: string,
      swatches: ReadonlyArray<{ hex: string; label: string }>,
      onPick: (nextHex: string) => void,
      ariaLabel: string,
    ) => (
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[9px]">
          <span className="font-medium uppercase tracking-wider text-stone-300">{label}</span>
          <label className="inline-flex cursor-pointer items-center gap-1 font-mono text-[9px] text-stone-300 hover:text-white">
            <span
              className="h-3 w-3 border border-white/40"
              style={{ backgroundColor: hex }}
            />
            <span>{hex.toUpperCase()}</span>
            <input
              type="color"
              value={/^#[0-9a-f]{6}$/i.test(hex) ? hex : fallback}
              aria-label={ariaLabel}
              onChange={(e) => onPick(e.target.value)}
              className="sr-only"
            />
          </label>
        </div>
        <div className="grid grid-cols-6 gap-1">
          {swatches.map((sw) => {
            const active = hex.toLowerCase() === sw.hex.toLowerCase();
            return (
              <button
                key={sw.hex}
                type="button"
                title={sw.label}
                aria-label={sw.label}
                onClick={() => onPick(sw.hex)}
                className={`h-4.5 w-full border transition-transform ${roundedClass} ${
                  active
                    ? 'scale-105 border-white ring-1 ring-white/80'
                    : 'border-white/20 hover:scale-105'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            );
          })}
        </div>
      </div>
    );

    return (
      <div className="space-y-2 border border-rose-500/25 bg-black/30 p-2">
        <div className="text-[9px] font-semibold uppercase tracking-wider text-rose-200/90">
          Bảng màu Đen Đỏ Đặc Vụ
        </div>
        {renderColorRow(
          'Màu đen (giáp chính)',
          leConfig.armorPrimaryHex,
          DEFAULT_LE_ARMOR_PRIMARY_HEX,
          LE_AGENT_BLACK_SWATCHES,
          (armorPrimaryHex) => patchLE({ armorPrimaryHex }),
          'Chọn màu đen giáp chính Đen Đỏ Đặc Vụ',
        )}
        {renderColorRow(
          'Màu đỏ (viền & điểm nhấn)',
          leConfig.armorAccentHex,
          DEFAULT_LE_ARMOR_ACCENT_HEX,
          LE_AGENT_RED_SWATCHES,
          (armorAccentHex) => patchLE({ armorAccentHex }),
          'Chọn màu đỏ viền giáp Đen Đỏ Đặc Vụ',
        )}
      </div>
    );
  };

  const renderSurfaceToggle = () => (
    <div className="flex items-center justify-between gap-2 border border-white/10 bg-white/4 px-2 py-1.5">
      <div className="min-w-0">
        <div className="text-[9.5px] font-medium uppercase tracking-wider text-orange-300/85">
          Tính năng bề mặt
        </div>
        <div className="truncate text-[8.5px] text-stone-400">
          {leConfig.surfaceDetailEnabled ? 'Hiển thị vân giáp & độ nhám' : 'Bề mặt trơn nhám tối giản'}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={leConfig.surfaceDetailEnabled}
        aria-label="Bật tắt tính năng bề mặt Chiến cơ LE"
        onClick={() => patchLE({ surfaceDetailEnabled: !leConfig.surfaceDetailEnabled })}
        className={`h-5.5 shrink-0 border px-2 text-[9.5px] font-semibold transition-colors whitespace-nowrap ${roundedClass} ${
          leConfig.surfaceDetailEnabled
            ? 'border-orange-400/90 bg-orange-500/24 text-orange-100'
            : 'border-white/18 bg-white/6 text-stone-300 hover:bg-white/14 hover:text-white'
        }`}
      >
        {leConfig.surfaceDetailEnabled ? 'Bật' : 'Tắt'}
      </button>
    </div>
  );

  const renderLETopIcon = (wingId: GunmetalLEConfig['wingId'], glowHex: string, active: boolean) => {
    const body = active ? '#e2e8f0' : '#94a3b8';
    const sub = active ? '#64748b' : '#475569';
    return (
      <svg viewBox="0 0 64 42" className="h-7 w-full" aria-hidden="true">
        {wingId === 'swept_le' && (
          <g>
            <polygon points="32,4 37,16 48,30 37,33 32,37 27,33 16,30 27,16" fill={body} />
            <polygon points="27,20 8,32 14,34 29,28" fill={sub} />
            <polygon points="37,20 56,32 50,34 35,28" fill={sub} />
          </g>
        )}
        {wingId === 'gull_crank' && (
          <g>
            <polygon points="32,4 36,16 43,27 36,33 32,37 28,33 21,27 28,16" fill={body} />
            <polygon points="26,20 17,24 7,33 15,34 26,29" fill={sub} />
            <polygon points="38,20 47,24 57,33 49,34 38,29" fill={sub} />
          </g>
        )}
        {wingId === 'forward_canard' && (
          <g>
            <polygon points="32,4 36,16 42,32 32,37 22,32 28,16" fill={body} />
            <polygon points="26,15 16,13 24,18" fill={sub} />
            <polygon points="38,15 48,13 40,18" fill={sub} />
            <polygon points="25,24 9,14 14,22 25,30" fill={sub} />
            <polygon points="39,24 55,14 50,22 39,30" fill={sub} />
          </g>
        )}
        {wingId === 'split_delta' && (
          <g>
            <polygon points="32,4 40,20 54,32 37,33 32,37 27,33 10,32 24,20" fill={body} />
            <polygon points="27,22 14,31 27,31" fill={sub} />
            <polygon points="37,22 50,31 37,31" fill={sub} />
          </g>
        )}
        <circle cx="28" cy="35" r="2.2" fill={glowHex} />
        <circle cx="36" cy="35" r="2.2" fill={glowHex} />
      </svg>
    );
  };

  if (isLE) {
    const activeGlowMeta =
      LE_GLOW_OPTIONS.find((g) => g.id === leConfig.glowId) ?? LE_GLOW_OPTIONS[0];
    const activeArmorMeta =
      LE_ARMOR_OPTIONS.find((a) => a.id === leConfig.armorId) ?? LE_ARMOR_OPTIONS[0];
    const activePresetLE = LE_PRESETS.find(
      (p) =>
        p.config.hullId === leConfig.hullId &&
        p.config.wingId === leConfig.wingId &&
        p.config.tailId === leConfig.tailId &&
        p.config.engineId === leConfig.engineId &&
        p.config.armorId === leConfig.armorId &&
        p.config.glowId === leConfig.glowId,
    );

    return (
      <section
        aria-label="Ngoại hình đặc biệt Chiến cơ LE"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        className={`pointer-events-auto flex w-[294px] max-w-[calc(100vw-20px)] flex-col border shadow-2xl backdrop-blur-md select-none ${shellClass} ${className}`}
      >
        <div className="flex items-center justify-between gap-1.5 border-b border-orange-500/25 bg-orange-500/8 px-2.5 py-1.5">
          <div className="min-w-0 flex items-baseline gap-1.5">
            <h2
              className="truncate text-[11.5px] font-semibold tracking-wide text-orange-100"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Chiến cơ LE
            </h2>
            <span className="truncate text-[9.5px] text-orange-300/80">
              · {activePresetLE ? activePresetLE.label : 'Tùy chỉnh riêng'}
            </span>
          </div>
          <button
            type="button"
            aria-label="Đóng bảng ngoại hình"
            onClick={onClose}
            className={`flex h-5.5 w-5.5 items-center justify-center border border-white/12 bg-white/5 text-stone-300 transition-colors hover:bg-white/14 hover:text-white ${roundedClass}`}
          >
            <X className="h-3 w-3" />
          </button>
        </div>

        {isCockpitView && onSwitchExterior && (
          <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/4 px-2.5 py-1">
            <span className="text-[9.5px] text-stone-300">Góc nhìn buồng lái</span>
            <button
              type="button"
              onClick={onSwitchExterior}
              className={`inline-flex h-5 items-center gap-1 border border-orange-400/70 bg-orange-500/20 px-1.5 text-[9.5px] font-medium text-orange-100 transition-colors ${roundedClass}`}
            >
              <Eye className="h-2.5 w-2.5" />
              <span>Ra ngoài</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-1 border-b border-white/10 p-1">
          {(
            [
              { id: 'presets', label: `Bộ đặc biệt (${LE_PRESETS.length})` },
              { id: 'modular', label: 'Cấu trúc' },
              { id: 'fx', label: 'Đèn & Lửa' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-5.5 border text-[9.5px] font-medium transition-colors whitespace-nowrap ${roundedClass} ${
                tab === t.id
                  ? 'border-orange-400/80 bg-orange-500/20 text-orange-100'
                  : 'border-white/10 bg-white/4 text-stone-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {tab === 'presets' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                {LE_PRESETS.map((preset) => {
                  const selected = activePresetLE?.id === preset.id;
                  const gSwatch =
                    LE_GLOW_OPTIONS.find((g) => g.id === preset.config.glowId)?.swatch ?? '#ff521a';
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => patchLE(preset.config)}
                      className={`flex flex-col gap-1 border px-1.5 py-1.5 text-left transition-colors ${roundedClass} ${
                        selected
                          ? 'border-orange-400/90 bg-orange-500/22 text-orange-50'
                          : 'border-white/10 bg-white/3 hover:border-white/25 hover:bg-white/8'
                      }`}
                    >
                      {renderLETopIcon(preset.config.wingId, gSwatch, selected)}
                      <div className="min-w-0">
                        <div className="truncate text-[10px] font-semibold leading-tight text-white">
                          {preset.label}
                        </div>
                        <div className="line-clamp-2 text-[8.5px] leading-tight text-stone-400">
                          {preset.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="border border-white/10 bg-white/3 px-2 py-1.5 text-[9px] text-stone-300 leading-snug">
                Đang dùng: <span className="font-semibold text-white">{activeArmorMeta.label}</span>
                {' · '}
                <span className="font-semibold" style={{ color: activeGlowMeta.swatch2 }}>
                  {activeGlowMeta.label}
                </span>
              </div>
              {renderSurfaceToggle()}
              {renderAgentArmorColorPickers()}
            </div>
          )}

          {tab === 'modular' && (
            <div className="space-y-2">
              {renderLEOptionGroup('Thân tàu', LE_HULL_OPTIONS, leConfig.hullId, (hullId) =>
                patchLE({ hullId }),
              )}
              {renderLEOptionGroup('Cấu trúc cánh', LE_WING_OPTIONS, leConfig.wingId, (wingId) =>
                patchLE({ wingId }),
              )}
              {renderLEOptionGroup(
                'Đuôi & ổn định',
                LE_TAIL_OPTIONS,
                leConfig.tailId,
                (tailId) => patchLE({ tailId }),
              )}
              {renderLEOptionGroup('Động cơ', LE_ENGINE_OPTIONS, leConfig.engineId, (engineId) =>
                patchLE({ engineId }),
              )}
              {renderLEOptionGroup('Lớp giáp', LE_ARMOR_OPTIONS, leConfig.armorId, (armorId) =>
                patchLE({ armorId }),
              )}
              {renderSurfaceToggle()}
              {renderAgentArmorColorPickers()}
            </div>
          )}

          {tab === 'fx' && (
            <div className="space-y-2.5">
              {renderLEOptionGroup('Màu đèn & lõi lửa', LE_GLOW_OPTIONS, leConfig.glowId, (glowId) =>
                patchLE({ glowId }),
              )}

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[9.5px]">
                  <span className="font-medium uppercase tracking-wider text-orange-300/80">
                    Độ sáng đèn thân
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-orange-300">
                    {Math.round(leConfig.lightBrightness * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.05}
                  value={leConfig.lightBrightness}
                  aria-label="Độ sáng đèn Chiến cơ LE"
                  onChange={(e) => patchLE({ lightBrightness: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded bg-white/15 accent-orange-400"
                />
              </div>

              <div className="border-t border-white/10 pt-2 space-y-1.5">
                <div className="text-[9.5px] font-medium uppercase tracking-wider text-orange-300/80">
                  Kiểu luồng lửa phản lực
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {LE_PLUME_OPTIONS.map((opt) => {
                    const active = leConfig.plumeStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.desc}
                        onClick={() => patchLE({ plumeStyle: opt.id })}
                        className={`h-6 border px-1 text-[9px] font-medium transition-colors truncate ${roundedClass} ${
                          active
                            ? 'border-orange-400/90 bg-orange-500/24 text-orange-100'
                            : 'border-white/10 bg-white/4 text-stone-300 hover:border-white/25 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1 pt-0.5">
                  <div className="flex items-center justify-between text-[9.5px]">
                    <span className="font-medium uppercase tracking-wider text-orange-300/80">
                      Độ sáng đuôi cháy
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-orange-300">
                      {Math.round(leConfig.exhaustBrightness * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={2.0}
                    step={0.05}
                    value={leConfig.exhaustBrightness}
                    aria-label="Độ sáng đuôi cháy Chiến cơ LE"
                    onChange={(e) => patchLE({ exhaustBrightness: Number(e.target.value) })}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded bg-white/15 accent-orange-400"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-1 border-t border-white/10 px-2 py-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={randomizeLE}
              className={`inline-flex h-5.5 items-center gap-1 border border-white/12 bg-white/5 px-1.5 text-[9.5px] font-medium text-stone-200 transition-colors hover:bg-white/12 hover:text-white ${roundedClass}`}
            >
              <Shuffle className="h-2.5 w-2.5" />
              <span>Ngẫu nhiên LE</span>
            </button>
            <button
              type="button"
              disabled={isLEDefault}
              onClick={() => patchLE(DEFAULT_GUNMETAL_LE_CONFIG)}
              className={`inline-flex h-5.5 items-center gap-1 border border-white/12 bg-white/5 px-1.5 text-[9.5px] font-medium text-stone-300 transition-colors hover:bg-white/12 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 ${roundedClass}`}
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>Mặc định LE</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`inline-flex h-5.5 items-center border border-orange-400 bg-orange-400 px-2.5 text-[10px] font-semibold text-stone-950 transition-colors hover:bg-orange-300 ${roundedClass}`}
          >
            Xong
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={`Tùy chỉnh ngoại hình ${getShipSlotTitle(slot)}`}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      className={`pointer-events-auto flex w-[284px] max-w-[calc(100vw-20px)] flex-col border shadow-2xl backdrop-blur-md select-none ${shellClass} ${className}`}
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-1.5 border-b border-white/10 px-2.5 py-1.5">
        <div className="min-w-0 flex items-baseline gap-1.5">
          <h2
            className="truncate text-[11.5px] font-semibold tracking-wide text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {getShipSlotTitle(slot)}
          </h2>
          <span className="truncate text-[9.5px] text-stone-400">
            · {activePresetLabel}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={classic}
            title={
              classic
                ? 'Chọn mẫu mới để thu gọn/mở rộng cánh'
                : design.deployed
                  ? 'Thu gọn cánh'
                  : 'Mở rộng cánh'
            }
            onClick={() => onChange({ ...design, deployed: !design.deployed })}
            className={`inline-flex h-5.5 items-center gap-1 border px-1.5 text-[9.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${roundedClass} ${
              !classic && design.deployed
                ? accentBtnClass
                : 'border-white/12 bg-white/5 text-stone-300 hover:bg-white/12 hover:text-white'
            }`}
          >
            {design.deployed ? (
              <Maximize2 className="h-2.5 w-2.5" />
            ) : (
              <Minimize2 className="h-2.5 w-2.5" />
            )}
            <span>{design.deployed ? 'Mở' : 'Gọn'}</span>
          </button>

          <button
            type="button"
            aria-label="Đóng bảng ngoại hình"
            onClick={onClose}
            className={`flex h-5.5 w-5.5 items-center justify-center border border-white/12 bg-white/5 text-stone-300 transition-colors hover:bg-white/14 hover:text-white ${roundedClass}`}
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Optional cockpit helper strip */}
      {isCockpitView && onSwitchExterior && (
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/4 px-2.5 py-1">
          <span className="text-[9.5px] text-stone-300">
            Góc nhìn buồng lái
          </span>
          <button
            type="button"
            onClick={onSwitchExterior}
            className={`inline-flex h-5 items-center gap-1 border px-1.5 text-[9.5px] font-medium transition-colors ${roundedClass} ${accentBtnClass}`}
          >
            <Eye className="h-2.5 w-2.5" />
            <span>Ra ngoài</span>
          </button>
        </div>
      )}

      {/* Sleek 3-Tab Switcher (keeps panel compact & panoramic!) */}
      <div className="grid grid-cols-3 gap-1 border-b border-white/10 p-1">
        {(
          [
            { id: 'presets', label: `Bộ mẫu (${presets.length})` },
            { id: 'modular', label: 'Lắp ráp' },
            { id: 'fx', label: 'Đèn & Lửa' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`h-5.5 border text-[10px] font-medium transition-colors whitespace-nowrap ${roundedClass} ${
              tab === t.id
                ? tabActiveClass
                : 'border-white/10 bg-white/4 text-stone-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Spacious Scrollable Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {tab === 'presets' && (
          <div className="grid grid-cols-2 gap-1">
            {presets.map((preset) => {
              const selected =
                (preset.id === 'classic' && classic) ||
                design.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChange(applyPresetToDesign(slot, preset.id))}
                  className={`flex flex-col gap-0.5 border px-1.5 py-1 text-left transition-colors ${roundedClass} ${
                    selected
                      ? accentBtnClass
                      : 'border-white/10 bg-white/3 hover:border-white/25 hover:bg-white/8'
                  }`}
                >
                  <ShipSilhouetteIcon
                    kind={preset.silhouette}
                    accentHex={preset.config.accentHex}
                    active={selected}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[10px] font-medium leading-tight text-white">
                      {preset.label}
                    </div>
                    <div className="truncate text-[8.5px] leading-tight text-stone-400">
                      {preset.roleTag}
                      {preset.exclusive && (
                        <span className={`font-medium ${exclusiveTextClass}`}>
                          {' '}· Độc quyền
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'modular' && (
          <div className="space-y-2">
            <ModuleOptionGrid
              title="Thân tàu"
              options={HULL_MODULES}
              value={design.hullId}
              isClassic={classic}
              accentBtnClass={accentBtnClass}
              roundedClass={roundedClass}
              onSelect={(hullId) => patchDesign({ hullId })}
            />
            <ModuleOptionGrid
              title="Cấu trúc cánh"
              options={WING_MODULES}
              value={design.wingId}
              isClassic={classic}
              accentBtnClass={accentBtnClass}
              roundedClass={roundedClass}
              onSelect={(wingId) => patchDesign({ wingId })}
            />
            <ModuleOptionGrid
              title="Đuôi & ổn định"
              options={TAIL_MODULES}
              value={design.tailId}
              isClassic={classic}
              accentBtnClass={accentBtnClass}
              roundedClass={roundedClass}
              onSelect={(tailId) => patchDesign({ tailId })}
            />
            <ModuleOptionGrid
              title="Động cơ"
              options={ENGINE_MODULES}
              value={design.engineId}
              isClassic={classic}
              accentBtnClass={accentBtnClass}
              roundedClass={roundedClass}
              onSelect={(engineId) => patchDesign({ engineId })}
            />
            <ModuleOptionGrid
              title="Tháp pháo"
              options={TURRET_MODULES}
              value={design.turretId}
              isClassic={classic}
              accentBtnClass={accentBtnClass}
              roundedClass={roundedClass}
              onSelect={(turretId) => patchDesign({ turretId })}
            />

            <div className="space-y-0.5">
              <div className="text-[9.5px] font-medium uppercase tracking-wider text-stone-400">
                Lớp giáp
              </div>
              <div className="grid grid-cols-2 gap-1">
                {ARMOR_FINISHES.map((finish) => {
                  const selected = !classic && design.armorFinishId === finish.id;
                  return (
                    <button
                      key={finish.id}
                      type="button"
                      onClick={() => patchDesign({ armorFinishId: finish.id })}
                      className={`flex h-6 items-center gap-1 border px-1.5 text-left text-[9.5px] font-medium transition-colors ${roundedClass} ${
                        selected
                          ? accentBtnClass
                          : 'border-white/10 bg-white/4 text-stone-300 hover:border-white/25 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex h-3 w-3 shrink-0 overflow-hidden border border-white/25">
                        <span
                          className="h-full w-1/2"
                          style={{ backgroundColor: finish.swatchHex }}
                        />
                        <span
                          className="h-full w-1/2"
                          style={{ backgroundColor: finish.secondarySwatchHex }}
                        />
                      </span>
                      <span className="truncate">{finish.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'fx' && (
          <div className="space-y-2.5">
            {/* LED light bar color & brightness */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[9.5px]">
                <span className="font-medium uppercase tracking-wider text-stone-400">
                  Màu thanh sáng LED
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1 font-mono text-[9.5px] text-stone-300 hover:text-white">
                  <span
                    className="h-3 w-3 border border-white/40"
                    style={{
                      backgroundColor: design.accentHex,
                      boxShadow: `0 0 6px ${design.accentHex}`,
                    }}
                  />
                  <span>{design.accentHex.toUpperCase()}</span>
                  <input
                    type="color"
                    value={
                      /^#[0-9a-f]{6}$/i.test(design.accentHex)
                        ? design.accentHex
                        : '#38bdf8'
                    }
                    aria-label="Chọn màu thanh sáng LED tùy ý"
                    onChange={(e) => onChange({ ...design, accentHex: e.target.value })}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="grid grid-cols-8 gap-1">
                {ACCENT_SWATCHES.map((sw) => {
                  const selected =
                    design.accentHex.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      title={sw.label}
                      aria-label={sw.label}
                      onClick={() => onChange({ ...design, accentHex: sw.hex })}
                      className={`h-5 w-full border transition-transform ${roundedClass} ${
                        selected
                          ? 'scale-105 border-white ring-1 ring-white/80'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{
                        backgroundColor: sw.hex,
                        boxShadow: selected ? `0 0 8px ${sw.hex}` : undefined,
                      }}
                    />
                  );
                })}
              </div>

              <div className="space-y-1 pt-0.5">
                <div className="flex items-center justify-between text-[9.5px]">
                  <span className="font-medium uppercase tracking-wider text-stone-400">
                    Độ sáng thanh đèn
                  </span>
                  <span className={`font-mono tabular-nums font-semibold ${exclusiveTextClass}`}>
                    {Math.round((design.accentBrightness ?? 1.25) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.05}
                  value={design.accentBrightness ?? 1.25}
                  aria-label="Độ sáng thanh đèn"
                  onChange={(e) =>
                    onChange({
                      ...design,
                      accentBrightness: Number(e.target.value),
                    })
                  }
                  className={`h-1.5 w-full cursor-pointer appearance-none rounded bg-white/15 ${
                    isCyan ? 'accent-cyan-400' : 'accent-amber-400'
                  }`}
                />
                <div className="grid grid-cols-4 gap-1">
                  {[
                    { label: 'Dịu', value: 0.75 },
                    { label: 'Chuẩn', value: 1.0 },
                    { label: 'Sáng', value: 1.25 },
                    { label: 'Rực', value: 1.75 },
                  ].map((opt) => {
                    const active = Math.abs((design.accentBrightness ?? 1.25) - opt.value) < 0.04;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => onChange({ ...design, accentBrightness: opt.value })}
                        className={`h-5 border text-[9.5px] font-medium transition-colors ${roundedClass} ${
                          active
                            ? accentBtnClass
                            : 'border-white/10 bg-white/4 text-stone-300 hover:border-white/25 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 pt-2 space-y-1.5">
              <div className="text-[9.5px] font-medium uppercase tracking-wider text-stone-400">
                Kiểu đuôi cháy (6 kiểu)
              </div>
              <div className="grid grid-cols-3 gap-1">
                {PLAYER_EXHAUST_STYLE_OPTIONS.map((opt) => {
                  const active = (design.exhaustStyle ?? 'classic') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.label}
                      onClick={() => onChange({ ...design, exhaustStyle: opt.id })}
                      className={`flex h-5.5 items-center gap-1 border px-1 text-[9px] font-medium transition-colors truncate ${roundedClass} ${
                        active
                          ? accentBtnClass
                          : 'border-white/10 bg-white/4 text-stone-300 hover:border-white/25 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor: opt.swatchHex,
                          boxShadow: `0 0 6px ${opt.swatchHex}`,
                        }}
                      />
                      <span className="truncate">{opt.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1 pt-0.5">
                <div className="flex items-center justify-between text-[9.5px]">
                  <span className="font-medium uppercase tracking-wider text-stone-400">
                    Độ sáng đuôi cháy
                  </span>
                  <span className={`font-mono tabular-nums font-semibold ${exclusiveTextClass}`}>
                    {Math.round((design.exhaustBrightness ?? 1.0) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={2.0}
                  step={0.05}
                  value={design.exhaustBrightness ?? 1.0}
                  aria-label="Độ sáng đuôi cháy"
                  onChange={(e) =>
                    onChange({
                      ...design,
                      exhaustBrightness: Number(e.target.value),
                    })
                  }
                  className={`h-1.5 w-full cursor-pointer appearance-none rounded bg-white/15 ${
                    isCyan ? 'accent-cyan-400' : 'accent-amber-400'
                  }`}
                />
                <div className="grid grid-cols-4 gap-1">
                  {[
                    { label: 'Dịu', value: 0.6 },
                    { label: 'Chuẩn', value: 1.0 },
                    { label: 'Rõ', value: 1.35 },
                    { label: 'Rực', value: 1.75 },
                  ].map((opt) => {
                    const active = Math.abs((design.exhaustBrightness ?? 1.0) - opt.value) < 0.04;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => onChange({ ...design, exhaustBrightness: opt.value })}
                        className={`h-5 border text-[9.5px] font-medium transition-colors ${roundedClass} ${
                          active
                            ? accentBtnClass
                            : 'border-white/10 bg-white/4 text-stone-300 hover:border-white/25 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Compact Footer */}
      <div className="flex items-center justify-between gap-1 border-t border-white/10 px-2 py-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChange(randomizePlayerShipDesign())}
            className={`inline-flex h-5.5 items-center gap-1 border border-white/12 bg-white/5 px-1.5 text-[9.5px] font-medium text-stone-200 transition-colors hover:bg-white/12 hover:text-white ${roundedClass}`}
          >
            <Shuffle className="h-2.5 w-2.5" />
            <span>Ngẫu nhiên</span>
          </button>
          <button
            type="button"
            disabled={isPureDefault}
            onClick={() => onChange(defaultDesign)}
            className={`inline-flex h-5.5 items-center gap-1 border border-white/12 bg-white/5 px-1.5 text-[9.5px] font-medium text-stone-300 transition-colors hover:bg-white/12 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 ${roundedClass}`}
          >
            <RotateCcw className="h-2.5 w-2.5" />
            <span>Bản gốc</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className={`inline-flex h-5.5 items-center border px-2.5 text-[10px] font-semibold transition-colors ${roundedClass} ${primaryBtnClass}`}
        >
          Xong
        </button>
      </div>
    </section>
  );
}
