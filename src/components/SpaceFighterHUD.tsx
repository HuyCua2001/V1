import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Eye,
  Flame,
  Gamepad2,
  LogOut,
  RotateCcw,
  Shield,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import type { MobileFighterInput } from '../spacefighter/fighterController';
import type { FighterTelemetry, GraphicsQualityTier } from '../blackhole/types';

export type FighterActionType =
  | 'lock'
  | 'missile'
  | 'burst'
  | 'shield'
  | 'camera'
  | 'level'
  | 'respawn';

interface SpaceFighterHUDProps {
  telemetry: FighterTelemetry;
  graphicsQuality: GraphicsQualityTier;
  onChangeQuality: (tier: GraphicsQualityTier) => void;
  onAction: (action: FighterActionType) => void;
  onMobileInput: (patch: Partial<MobileFighterInput>) => void;
  onExitFighter: () => void;
}

const AI_STATE_LABEL: Record<string, string> = {
  patrol: 'Tuần tra',
  intercept: 'Đánh chặn',
  engage: 'Giao chiến',
  evade: 'Né tránh',
  retreat: 'Đang rút lui',
  fleet: 'Hạm đội',
};

const QUALITY_OPTIONS: Array<{ id: GraphicsQualityTier; label: string }> = [
  { id: 'low', label: 'Hiệu năng' },
  { id: 'medium_high', label: 'Trung bình cao' },
  { id: 'ultra', label: 'Siêu thực' },
];

export function SpaceFighterHUD({
  telemetry,
  graphicsQuality,
  onChangeQuality,
  onAction,
  onMobileInput,
  onExitFighter,
}: SpaceFighterHUDProps) {
  const radarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showTouchControls, setShowTouchControls] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0
    );
  });

  // Render live 3D Isometric Tactical Radar on canvas
  useEffect(() => {
    const canvas = radarCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 156;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const cx = size * 0.5;
    const cy = size * 0.54;
    const rad = size * 0.41;
    const tiltY = 0.44; // Isometric vertical compression for equator ellipse

    // Background disc
    const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad + 8);
    bgGrad.addColorStop(0, 'rgba(8, 32, 54, 0.72)');
    bgGrad.addColorStop(0.75, 'rgba(4, 14, 28, 0.86)');
    bgGrad.addColorStop(1, 'rgba(2, 8, 16, 0.94)');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad + 6, 0, Math.PI * 2);
    ctx.fill();

    // Outer 3D wireframe ring + inner range rings
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.24)';
    ctx.lineWidth = 1;
    for (const rScale of [1.0, 0.66, 0.33]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rad * rScale, rad * rScale * tiltY, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Forward FOV cone lines on radar equator
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - rad * 0.42, cy - rad * tiltY * 0.9);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + rad * 0.42, cy - rad * tiltY * 0.9);
    ctx.stroke();

    // Cross axes
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.beginPath();
    ctx.moveTo(cx - rad, cy);
    ctx.lineTo(cx + rad, cy);
    ctx.moveTo(cx, cy - rad * tiltY);
    ctx.lineTo(cx, cy + rad * tiltY);
    ctx.stroke();

    // Draw radar blips (ship local: +Z forward, -X screen right, +Y up)
    for (let i = 0; i < telemetry.radarBlips.length; i++) {
      const b = telemetry.radarBlips[i];
      const screenRight = -b.relX;
      const forward = b.relZ;
      const up = b.relY;

      const bx = cx + screenRight * rad;
      const baseBy = cy - forward * rad * tiltY;
      const by = baseBy - up * rad * 0.46;

      // Vertical stem to equatorial plane
      ctx.strokeStyle =
        b.kind === 'enemy_fighter'
          ? 'rgba(248, 113, 113, 0.45)'
          : b.kind === 'fleet'
            ? 'rgba(251, 146, 60, 0.4)'
            : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, baseBy);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // Base plane footprint tick
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(bx - 1, baseBy - 0.5, 2, 1);

      // Blip glyph
      if (b.kind === 'blackhole') {
        ctx.fillStyle = '#020617';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, by, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (b.kind === 'star') {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'planet') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'fleet') {
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(bx - 2.5, by - 2.5, 5, 5);
      } else {
        // Enemy Fighter triangle
        ctx.fillStyle = b.locked ? '#fde047' : '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(bx, by - 3.5);
        ctx.lineTo(bx + 3.2, by + 2.8);
        ctx.lineTo(bx - 3.2, by + 2.8);
        ctx.closePath();
        ctx.fill();
      }

      if (b.locked) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx - 5.5, by - 5.5, 11, 11);
      }
    }

    // Center player fighter chevron
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4.5);
    ctx.lineTo(cx + 3.6, cy + 3.2);
    ctx.lineTo(cx, cy + 1.4);
    ctx.lineTo(cx - 3.6, cy + 3.2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }, [telemetry.radarBlips]);

  // Virtual Analog Joystick Handlers
  const updateJoystickFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = joyRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxR = rect.width * 0.42;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const nx = dist > 0.001 ? (dx / dist) * (clamped / maxR) : 0;
      const ny = dist > 0.001 ? (dy / dist) * (clamped / maxR) : 0;
      setJoyKnob({ x: nx * maxR, y: ny * maxR });
      onMobileInput({ joyX: nx, joyY: ny });
    },
    [onMobileInput],
  );

  const releaseJoystick = useCallback(() => {
    joyPointerIdRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onMobileInput({ joyX: 0, joyY: 0 });
  }, [onMobileInput]);

  const hpPct = Math.max(0, Math.min(100, (telemetry.hp / Math.max(1, telemetry.maxHp)) * 100));
  const shieldPct = Math.max(0, Math.min(100, (telemetry.shield / Math.max(1, telemetry.maxShield)) * 100));
  const energyPct = Math.max(0, Math.min(100, (telemetry.energy / Math.max(1, telemetry.maxEnergy)) * 100));
  const xpPct = Math.max(0, Math.min(100, (telemetry.xp / Math.max(1, telemetry.nextLevelXp)) * 100));

  const aimX = 50 + telemetry.aimOffsetX * 38;
  const aimY = 50 + telemetry.aimOffsetY * 38;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none overflow-hidden text-slate-100">
      {/* First-Person Cockpit Glass Horizon Lines */}
      {telemetry.cameraView === 'cockpit' && !telemetry.destroyed && (
        <div className="pointer-events-none fixed inset-0">
          <div
            className="fixed left-1/2 top-1/2 h-48 w-72 -translate-x-1/2 -translate-y-1/2 border-x border-cyan-400/20"
            style={{
              transform: `translate(-50%, -50%) rotate(${(-telemetry.rollDeg * 0.7).toFixed(1)}deg)`,
            }}
          >
            <div className="absolute left-0 top-1/2 h-px w-6 bg-cyan-400/45" />
            <div className="absolute right-0 top-1/2 h-px w-6 bg-cyan-400/45" />
            <div className="absolute left-1/2 top-2 -translate-x-1/2 font-mono text-[10px] tabular-nums text-cyan-300/70">
              CHÚI {telemetry.pitchDeg > 0 ? `+${telemetry.pitchDeg}` : telemetry.pitchDeg}°
            </div>
          </div>
        </div>
      )}

      {/* Center Dynamic Reticle & Aim Vector */}
      {!telemetry.destroyed && (
        <>
          <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className="relative flex h-12 w-12 items-center justify-center">
              <div className="h-7 w-7 border border-cyan-400/45" />
              <div className="absolute h-1.5 w-1.5 bg-cyan-300 shadow-[0_0_8px_#22d3ee]" />
              <div className="absolute -left-2 top-1/2 h-px w-2.5 bg-cyan-400/70" />
              <div className="absolute -right-2 top-1/2 h-px w-2.5 bg-cyan-400/70" />
              <div className="absolute -top-2 left-1/2 h-2.5 w-px bg-cyan-400/70" />
              <div className="absolute -bottom-2 left-1/2 h-2.5 w-px bg-cyan-400/70" />
            </div>
          </div>

          {/* Cursor / Virtual Stick Steering Ring */}
          {(Math.abs(telemetry.aimOffsetX) > 0.03 || Math.abs(telemetry.aimOffsetY) > 0.03) && (
            <div
              className="pointer-events-none fixed -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${aimX}%`, top: `${aimY}%` }}
            >
              <div className="h-4 w-4 border border-sky-300/75" />
            </div>
          )}
        </>
      )}

      {/* Nearby Enemy Micro Markers */}
      {!telemetry.destroyed &&
        telemetry.nearbyEnemies.map((en) => (
          <div
            key={en.id}
            className="pointer-events-none fixed -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${en.screenX}%`, top: `${en.screenY}%` }}
          >
            <div className="flex flex-col items-center">
              <div className="h-3.5 w-3.5 border border-rose-400/80" />
              <div className="mt-0.5 h-1 w-8 bg-slate-950/85">
                <div
                  className={`h-full ${en.retreating ? 'bg-amber-400' : 'bg-rose-500'}`}
                  style={{ width: `${Math.round(en.hpRatio * 100)}%` }}
                />
              </div>
              <span className="font-mono text-[9px] tabular-nums text-rose-200/90">
                {Math.round(en.distance)}m
              </span>
            </div>
          </div>
        ))}

      {/* Locked Target Frame & Lead Prediction Pip */}
      {!telemetry.destroyed && telemetry.lockedTarget && telemetry.lockedTarget.inFront && (
        <>
          <div
            className="pointer-events-none fixed -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${telemetry.lockedTarget.screenX}%`,
              top: `${telemetry.lockedTarget.screenY}%`,
            }}
          >
            <div className="flex flex-col items-center">
              <div className="relative h-12 w-12 border-2 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.35)]">
                <span className="absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#040914]/85 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                  {telemetry.lockedTarget.name}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-16 border border-amber-400/50 bg-slate-950/90">
                <div
                  className={`h-full ${
                    telemetry.lockedTarget.retreating ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{
                    width: `${Math.max(
                      4,
                      Math.round(
                        (telemetry.lockedTarget.hp / Math.max(1, telemetry.lockedTarget.maxHp)) * 100,
                      ),
                    )}%`,
                  }}
                />
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 bg-[#040914]/85 px-1.5 py-0.5 font-mono text-[9px] tabular-nums text-amber-200">
                <span>{Math.round(telemetry.lockedTarget.distance)}m</span>
                <span>·</span>
                <span>{AI_STATE_LABEL[telemetry.lockedTarget.aiState] ?? 'Mục tiêu'}</span>
              </div>
            </div>
          </div>

          {/* Lead-Aim Prediction Pip */}
          <div
            className="pointer-events-none fixed -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${telemetry.lockedTarget.leadScreenX}%`,
              top: `${telemetry.lockedTarget.leadScreenY}%`,
            }}
          >
            <div className="flex h-4 w-4 items-center justify-center border border-amber-300/90">
              <div className="h-1 w-1 bg-amber-300" />
            </div>
          </div>
        </>
      )}

      {/* Ship Visual Tier Evolution Banner */}
      {!telemetry.destroyed && telemetry.upgradeNotice && (
        <div className="pointer-events-none fixed left-1/2 top-4 -translate-x-1/2 border border-cyan-400/70 bg-[#040914]/92 px-3.5 py-1.5 text-center shadow-2xl">
          <div className="flex items-center justify-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-cyan-300">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
            <span>
              Nâng Cấp Ngoại Hình · Cấp {telemetry.upgradeNotice.level}
            </span>
          </div>
          <p className="mt-0.5 font-mono text-xs font-bold tracking-wide text-slate-100">
            {telemetry.upgradeNotice.shipLabel} — Thế hệ {telemetry.upgradeNotice.roman}:{' '}
            <span className="text-amber-300">{telemetry.upgradeNotice.tierName}</span>
          </p>
        </div>
      )}

      {/* Incoming Enemy Lock-On Warning Banner */}
      {!telemetry.destroyed && telemetry.incomingLockWarning && (
        <div className="pointer-events-none fixed left-1/2 top-16 -translate-x-1/2 border border-rose-500/80 bg-rose-950/85 px-3 py-1.5 text-rose-100 shadow-lg">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide">
            <AlertTriangle className="h-4 w-4 text-rose-400" />
            <span>CẢNH BÁO: ĐỊCH ĐANG KHÓA MỤC TIÊU</span>
          </div>
        </div>
      )}

      {/* Top-Left Status, Pilot Rank, Camera & Graphics Selector */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="pointer-events-auto fixed left-2.5 top-2.5 flex flex-col gap-1.5 border border-cyan-400/30 bg-[#040914]/84 p-2.5 shadow-2xl sm:left-3.5 sm:top-3.5"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              Chiến Đấu Cơ Không Gian
            </p>
            <div className="mt-0.5 flex items-center gap-2 font-mono text-xs tabular-nums text-slate-200">
              <span className="font-semibold text-amber-300">Cấp {telemetry.level}</span>
              {telemetry.visualTierRoman && (
                <span
                  title={telemetry.visualTierName ?? `Thế hệ ${telemetry.visualTierRoman}`}
                  className="border border-cyan-400/35 bg-cyan-500/15 px-1 text-[10px] font-semibold text-cyan-200"
                >
                  {telemetry.visualTierRoman}
                </span>
              )}
              <span className="text-slate-500">|</span>
              <span>Tiêu diệt: {telemetry.kills}</span>
              <span className="text-slate-500">|</span>
              <span className="text-rose-300">Địch: {telemetry.enemyCount}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onExitFighter}
            title="Thoát chế độ Chiến đấu cơ (Phím K)"
            className="inline-flex h-7 items-center gap-1 border border-rose-400/45 bg-rose-500/15 px-2 text-[11px] font-medium text-rose-200 transition-colors hover:bg-rose-500/30"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Thoát</span>
          </button>
        </div>

        {/* XP Progress */}
        <div className="h-1 w-full bg-slate-800">
          <div
            className="h-full bg-cyan-400 transition-all duration-150"
            style={{ width: `${xpPct}%` }}
          />
        </div>

        {/* View & Graphics Controls */}
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          <button
            type="button"
            onClick={() => onAction('camera')}
            title="Chuyển góc nhìn Góc nhìn 3 / Buồng lái (Phím V)"
            className="inline-flex h-6.5 items-center gap-1 border border-cyan-400/35 bg-cyan-500/12 px-2 text-[11px] font-medium text-cyan-200 transition-colors hover:bg-cyan-500/25"
          >
            <Eye className="h-3 w-3" />
            <span>
              {telemetry.cameraView === 'cockpit' ? 'Buồng lái (V)' : 'Góc nhìn 3 (V)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowTouchControls((prev) => !prev)}
            title="Bật/tắt bảng điều khiển cảm ứng"
            className={`inline-flex h-6.5 items-center gap-1 border px-2 text-[11px] font-medium transition-colors ${
              showTouchControls
                ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                : 'border-white/15 bg-white/5 text-slate-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="h-3 w-3" />
            <span>Cảm ứng</span>
          </button>
        </div>

        <div className="flex items-center gap-1 pt-0.5">
          <span className="mr-1 text-[10px] text-slate-400">Đồ họa:</span>
          {QUALITY_OPTIONS.map((q) => {
            const active = graphicsQuality === q.id;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => onChangeQuality(q.id)}
                className={`h-6 border px-1.5 text-[10px] font-medium transition-colors ${
                  active
                    ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                    : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {q.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top-Right 3D Isometric Tactical Radar */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="pointer-events-auto fixed right-2.5 top-2.5 flex flex-col items-center border border-cyan-400/30 bg-[#040914]/84 p-2 shadow-2xl sm:right-3.5 sm:top-3.5"
      >
        <div className="mb-1 flex w-full items-center justify-between text-[10px]">
          <span className="font-semibold uppercase tracking-wider text-cyan-300">Radar 3D</span>
          <span className="font-mono tabular-nums text-slate-400">180u</span>
        </div>
        <canvas ref={radarCanvasRef} className="h-[156px] w-[156px]" />
        <div className="mt-1 flex w-full items-center justify-between text-[9px] text-slate-400">
          <span className="text-rose-300">▲ Tiêm kích</span>
          <span className="text-amber-300">■ Hạm đội</span>
          <span className="text-sky-300">● Thiên thể</span>
        </div>
      </div>

      {/* Bottom-Left Flight Kinematics & Keymap */}
      {!showTouchControls && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed bottom-3 left-3 border border-cyan-400/25 bg-[#040914]/82 px-3 py-2 shadow-xl"
        >
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-xs tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Tốc độ</span>
              <span className="font-semibold text-cyan-300">
                {Math.round(telemetry.speed * 10)} m/s
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Độ cao</span>
              <span className="font-semibold text-slate-200">
                {telemetry.altitude.toFixed(1)} u
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Hướng</span>
              <span className="text-slate-200">
                {String(telemetry.headingDeg).padStart(3, '0')}°
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Chúi/Nghiêng</span>
              <span className="text-slate-200">
                {telemetry.pitchDeg}° / {Math.round(telemetry.rollDeg)}°
              </span>
            </div>
          </div>

          <div className="mt-1.5 flex items-center gap-2 border-t border-white/10 pt-1 text-[10px]">
            {telemetry.boosting && (
              <span className="flex items-center gap-1 border border-cyan-400/50 bg-cyan-500/20 px-1.5 py-0.5 font-semibold text-cyan-200">
                <Flame className="h-3 w-3" /> TĂNG TỐC
              </span>
            )}
            {telemetry.braking && (
              <span className="border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 font-semibold text-amber-200">
                PHANH ĐỘNG CƠ
              </span>
            )}
            <span className="hidden text-slate-400 sm:inline">
              W/S Tiến lùi · A/D Ngang · Q/E Lên xuống · Chuột Lái · Space Boost · Shift Phanh · R Cân bằng
            </span>
          </div>
        </div>
      )}

      {/* Bottom-Right Ship Integrity, Energy, Ammo & Tactical Weapons */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className={`pointer-events-auto fixed right-2.5 flex w-64 flex-col gap-1.5 border border-cyan-400/30 bg-[#040914]/84 p-2.5 shadow-2xl sm:right-3.5 ${
          showTouchControls ? 'bottom-44 sm:bottom-3.5' : 'bottom-3'
        }`}
      >
        {/* HP */}
        <div>
          <div className="mb-0.5 flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-300">Giáp Thân (HP)</span>
            <span className="font-mono tabular-nums text-emerald-300">
              {telemetry.hp}/{telemetry.maxHp}
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-800">
            <div
              className={`h-full transition-all duration-100 ${
                hpPct < 30 ? 'bg-rose-500' : 'bg-emerald-400'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>
        </div>

        {/* Shield */}
        <div>
          <div className="mb-0.5 flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1 font-medium text-slate-300">
              <Shield className="h-3 w-3 text-sky-400" />
              <span>Khiên {telemetry.shieldActive ? '(BẬT)' : '(TẮT)'}</span>
            </span>
            <span className="font-mono tabular-nums text-sky-300">
              {telemetry.shield}/{telemetry.maxShield}
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-800">
            <div
              className="h-full bg-sky-400 transition-all duration-100"
              style={{ width: `${shieldPct}%` }}
            />
          </div>
        </div>

        {/* Energy */}
        <div>
          <div className="mb-0.5 flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1 font-medium text-slate-300">
              <Zap className="h-3 w-3 text-amber-300" />
              <span>Năng lượng</span>
            </span>
            <span className="font-mono tabular-nums text-amber-300">
              {telemetry.energy}/{telemetry.maxEnergy}
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-800">
            <div
              className="h-full bg-amber-400 transition-all duration-100"
              style={{ width: `${energyPct}%` }}
            />
          </div>
        </div>

        {/* Ammo Counters */}
        <div className="flex items-center justify-between border-t border-white/10 pt-1 font-mono text-[11px] tabular-nums">
          <span className="text-cyan-200">
            Laser: {telemetry.laserAmmo}/{telemetry.maxLaserAmmo}
          </span>
          <span className="text-amber-200">
            Tên lửa: {telemetry.missileAmmo}/{telemetry.maxMissileAmmo}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-3 gap-1 pt-0.5">
          <button
            type="button"
            onClick={() => onAction('lock')}
            title="Khóa mục tiêu phía trước (Chuột phải)"
            className="inline-flex h-7 items-center justify-center gap-1 border border-amber-400/45 bg-amber-500/15 px-1 text-[10px] font-medium text-amber-200 hover:bg-amber-500/28"
          >
            <Target className="h-3 w-3" />
            <span>Khóa</span>
          </button>

          <button
            type="button"
            onClick={() => onAction('missile')}
            disabled={telemetry.missileCooldown > 0 || telemetry.missileAmmo <= 0}
            title="Phóng tên lửa tự dẫn Plasma (Phím F)"
            className="inline-flex h-7 items-center justify-center gap-1 border border-orange-400/45 bg-orange-500/15 px-1 font-mono text-[10px] font-medium tabular-nums text-orange-200 hover:bg-orange-500/28 disabled:opacity-45"
          >
            <Crosshair className="h-3 w-3" />
            <span>
              {telemetry.missileCooldown > 0
                ? `${telemetry.missileCooldown.toFixed(1)}s`
                : 'Tên lửa [F]'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onAction('burst')}
            disabled={telemetry.burstCooldown > 0 || telemetry.energy < 28}
            title="Phóng xung năng lượng diện rộng (Phím B)"
            className="inline-flex h-7 items-center justify-center gap-1 border border-cyan-400/45 bg-cyan-500/15 px-1 font-mono text-[10px] font-medium tabular-nums text-cyan-200 hover:bg-cyan-500/28 disabled:opacity-45"
          >
            <Sparkles className="h-3 w-3" />
            <span>
              {telemetry.burstCooldown > 0
                ? `${telemetry.burstCooldown.toFixed(1)}s`
                : 'Xung [B]'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onAction('shield')}
            title="Bật/tắt khiên năng lượng (Phím G)"
            className={`inline-flex h-7 items-center justify-center gap-1 border px-1 text-[10px] font-medium ${
              telemetry.shieldActive
                ? 'border-sky-300 bg-sky-400 text-slate-950'
                : 'border-sky-400/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/28'
            }`}
          >
            <Shield className="h-3 w-3" />
            <span>Khiên [G]</span>
          </button>

          <button
            type="button"
            onClick={() => onAction('level')}
            title="Cân bằng đường chân trời tàu (Phím R)"
            className="col-span-2 inline-flex h-7 items-center justify-center gap-1 border border-white/20 bg-white/8 px-1 text-[10px] font-medium text-slate-200 hover:bg-white/15"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Cân bằng tàu [R]</span>
          </button>
        </div>
      </div>

      {/* Mobile / Touch Virtual Joystick & Flight Pad */}
      {showTouchControls && !telemetry.destroyed && (
        <>
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto fixed bottom-3 left-3 flex items-end gap-2.5"
          >
            {/* Virtual Steering Stick */}
            <div
              ref={joyRef}
              onPointerDown={(e) => {
                e.stopPropagation();
                joyPointerIdRef.current = e.pointerId;
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                updateJoystickFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (joyPointerIdRef.current !== e.pointerId) return;
                updateJoystickFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (joyPointerIdRef.current === e.pointerId) releaseJoystick();
              }}
              onPointerCancel={releaseJoystick}
              className="relative flex h-28 w-28 touch-none items-center justify-center rounded-full border border-cyan-400/45 bg-[#040914]/80"
            >
              <div className="pointer-events-none h-12 w-12 rounded-full border border-cyan-400/20" />
              <div
                className="pointer-events-none absolute h-9 w-9 rounded-full border border-cyan-300 bg-cyan-400/35"
                style={{
                  transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
                }}
              />
            </div>

            {/* Throttle & Elevation Rocker */}
            <div className="grid grid-cols-2 gap-1 border border-cyan-400/30 bg-[#040914]/84 p-1.5">
              <button
                type="button"
                onPointerDown={() => onMobileInput({ throttle: 1 })}
                onPointerUp={() => onMobileInput({ throttle: 0 })}
                onPointerLeave={() => onMobileInput({ throttle: 0 })}
                onPointerCancel={() => onMobileInput({ throttle: 0 })}
                className="h-9 w-12 touch-none border border-cyan-400/40 bg-cyan-500/20 text-[11px] font-semibold text-cyan-200 active:bg-cyan-400 active:text-slate-950"
              >
                Tiến
              </button>
              <button
                type="button"
                onPointerDown={() => onMobileInput({ vertical: 1 })}
                onPointerUp={() => onMobileInput({ vertical: 0 })}
                onPointerLeave={() => onMobileInput({ vertical: 0 })}
                onPointerCancel={() => onMobileInput({ vertical: 0 })}
                className="h-9 w-12 touch-none border border-white/20 bg-white/10 text-[11px] font-medium text-slate-200 active:bg-white/30"
              >
                Lên
              </button>
              <button
                type="button"
                onPointerDown={() => onMobileInput({ throttle: -1 })}
                onPointerUp={() => onMobileInput({ throttle: 0 })}
                onPointerLeave={() => onMobileInput({ throttle: 0 })}
                onPointerCancel={() => onMobileInput({ throttle: 0 })}
                className="h-9 w-12 touch-none border border-white/20 bg-white/10 text-[11px] font-medium text-slate-200 active:bg-white/30"
              >
                Lùi
              </button>
              <button
                type="button"
                onPointerDown={() => onMobileInput({ vertical: -1 })}
                onPointerUp={() => onMobileInput({ vertical: 0 })}
                onPointerLeave={() => onMobileInput({ vertical: 0 })}
                onPointerCancel={() => onMobileInput({ vertical: 0 })}
                className="h-9 w-12 touch-none border border-white/20 bg-white/10 text-[11px] font-medium text-slate-200 active:bg-white/30"
              >
                Xuống
              </button>
            </div>
          </div>

          {/* Right-Side Primary Touch Fire / Boost / Brake Pad */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto fixed bottom-3 right-2.5 flex items-center gap-1.5 sm:hidden"
          >
            <button
              type="button"
              onPointerDown={() => onMobileInput({ brake: true })}
              onPointerUp={() => onMobileInput({ brake: false })}
              onPointerLeave={() => onMobileInput({ brake: false })}
              onPointerCancel={() => onMobileInput({ brake: false })}
              className="h-12 w-14 touch-none border border-amber-400/50 bg-amber-500/20 text-xs font-semibold text-amber-200 active:bg-amber-400 active:text-slate-950"
            >
              Phanh
            </button>
            <button
              type="button"
              onPointerDown={() => onMobileInput({ boost: true })}
              onPointerUp={() => onMobileInput({ boost: false })}
              onPointerLeave={() => onMobileInput({ boost: false })}
              onPointerCancel={() => onMobileInput({ boost: false })}
              className="h-12 w-14 touch-none border border-cyan-400/55 bg-cyan-500/25 text-xs font-semibold text-cyan-100 active:bg-cyan-400 active:text-slate-950"
            >
              Boost
            </button>
            <button
              type="button"
              onPointerDown={() => onMobileInput({ firing: true })}
              onPointerUp={() => onMobileInput({ firing: false })}
              onPointerLeave={() => onMobileInput({ firing: false })}
              onPointerCancel={() => onMobileInput({ firing: false })}
              className="h-14 w-16 touch-none border border-rose-400/75 bg-rose-500/35 text-xs font-bold text-rose-100 active:bg-rose-400 active:text-slate-950"
            >
              BẮN
            </button>
          </div>
        </>
      )}

      {/* Destroyed / Respawn Overlay */}
      {telemetry.destroyed && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-black/65"
        >
          <div className="border border-rose-500/50 bg-[#050a16]/95 p-6 text-center shadow-2xl">
            <p className="text-base font-bold uppercase tracking-wider text-rose-300">
              Chiến Đấu Cơ Đã Bị Phá Hủy
            </p>
            <p className="mt-1.5 font-mono text-xs tabular-nums text-slate-300">
              Cấp độ: {telemetry.level} · Mục tiêu tiêu diệt: {telemetry.kills}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onAction('respawn')}
                className="inline-flex h-9 items-center gap-1.5 border border-cyan-400 bg-cyan-400 px-4 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Tái triển khai ngay</span>
              </button>
              <button
                type="button"
                onClick={onExitFighter}
                className="inline-flex h-9 items-center gap-1.5 border border-white/25 bg-white/10 px-4 text-xs font-medium text-slate-200 hover:bg-white/20"
              >
                <span>Thoát chế độ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
