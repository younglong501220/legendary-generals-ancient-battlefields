import { gamePause } from './pauseControl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BattlefieldEngine } from './game/BattlefieldEngine';
import {
  BuildingId,
  CAMPAIGN_LEVELS,
  GeneralId,
  HudSnapshot,
  TargetingMode,
  UnitId,
  UpgradeType,
} from './game/config';
import { TopBar } from './components/TopBar';
import { CommandPanel } from './components/CommandPanel';
import { UnitDock } from './components/UnitDock';
import { CampaignModal } from './components/CampaignModal';

const STORAGE_CLEARED_KEY = 'jiuwanmu_campaign_cleared_v1';

const INITIAL_HUD: HudSnapshot = {
  mode: 'skirmish',
  campaignLevelId: null,
  timeRemaining: null,
  waveCurrent: 0,
  waveTotal: 0,
  waveCountdown: 0,
  objectiveTitle: '自由沙盤・一統九萬畝',
  objectiveProgressText: '敵城剩餘 4 座',
  objectivePct: 0,
  defeatReason: null,
  grain: 420,
  iron: 260,
  prestige: 140,
  acres: 3800,
  enemyCastles: 4,
  speedMult: 1,
  selectedUnitId: 'shield',
  targetingMode: null,
  autoMarch: false,
  gameOver: false,
  victory: false,
  battlesWon: 0,
  tacticsUsed: 0,
  elapsedSeconds: 0,
  tacticCooldowns: { fire: 0, arrows: 0 },
  buildings: { farm: 1, smith: 1, barracks: 1 },
  units: {
    shield: { lv: 1, wLv: 1, aLv: 1 },
    sword: { lv: 1, wLv: 1, aLv: 1 },
    archer: { lv: 1, wLv: 1, aLv: 1 },
  },
  generals: { iron_wall: false, war_saint: false, wolong: false },
  squadHpPct: { shield: 100, sword: 100, archer: 100 },
};

function formatTimeMMSS(totalSec: number): string {
  const s = Math.max(0, Math.ceil(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BattlefieldEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [clearedLevels, setClearedLevels] = useState<number[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_CLEARED_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
    } catch {
      return [];
    }
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3100);
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    const overlay = overlayRef.current;
    if (!mount || !overlay) return;

    const engine = new BattlefieldEngine(mount, overlay, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onToast: showToast,
      onContextLost: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;

    // 暫停鈕、P／Esc、切換分頁自動暫停（戰役結束時不顯示）
    const unmountPause = gamePause.mount({
      canPause: () => !engine.isFinished(),
    });

    return () => {
      unmountPause();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast]);

  // Record campaign level clear
  useEffect(() => {
    if (hud.gameOver && hud.victory && hud.mode === 'campaign' && hud.campaignLevelId !== null) {
      const lvlId = hud.campaignLevelId;
      setClearedLevels((prev) => {
        if (prev.includes(lvlId)) return prev;
        const next = [...prev, lvlId];
        try {
          window.localStorage.setItem(STORAGE_CLEARED_KEY, JSON.stringify(next));
        } catch {
          // ignore storage write errors
        }
        return next;
      });
    }
  }, [hud.gameOver, hud.victory, hud.mode, hud.campaignLevelId]);

  const handleToggleSpeed = () => engineRef.current?.toggleSpeed();
  const handleToggleSound = () => {
    if (!engineRef.current) return;
    setSoundEnabled(engineRef.current.toggleSound());
  };
  const handleRecruitGeneral = (id: GeneralId) => engineRef.current?.recruitGeneral(id);
  const handleSetTargeting = (mode: TargetingMode) => engineRef.current?.setTargetingMode(mode);
  const handleUpgradeBuilding = (id: BuildingId) => engineRef.current?.upgradeBuilding(id);
  const handleSelectUnit = (id: UnitId) => engineRef.current?.selectUnit(id);
  const handleUpgradeUnit = (id: UnitId, type: UpgradeType) =>
    engineRef.current?.upgradeUnit(id, type);
  const handleReinforceAll = () => engineRef.current?.reinforceAll();
  const handleToggleAutoMarch = () => engineRef.current?.toggleAutoMarch();
  const handleReplay = () => engineRef.current?.resetGame();
  const handleStartSkirmish = () => engineRef.current?.startSkirmish();
  const handleStartCampaignLevel = (levelId: number) =>
    engineRef.current?.startCampaignLevel(levelId);

  const activeCampaignCfg =
    hud.mode === 'campaign' && hud.campaignLevelId !== null
      ? CAMPAIGN_LEVELS.find((l) => l.id === hud.campaignLevelId) ?? null
      : null;
  const hasNextLevel =
    hud.mode === 'campaign' && hud.campaignLevelId !== null && hud.campaignLevelId < 5;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#10151c]">
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" />

      {/* Projected 3D unit/castle HUD bars & floating combat numbers */}
      <div ref={overlayRef} className="fixed inset-0 z-10 pointer-events-none overflow-hidden" />

      {/* Top Resource & Control Bar */}
      <TopBar
        hud={hud}
        soundEnabled={soundEnabled}
        drawerOpen={drawerOpen}
        onToggleSpeed={handleToggleSpeed}
        onToggleSound={handleToggleSound}
        onToggleDrawer={() => setDrawerOpen((v) => !v)}
        onOpenCampaign={() => setCampaignModalOpen(true)}
      />

      {/* Campaign Objective & Timer Tracker (Top-Left, compact, non-obstructive) */}
      {hud.mode === 'campaign' && activeCampaignCfg && (
        <div className="fixed top-[66px] left-2.5 z-20 w-[290px] max-w-[calc(100vw-280px)] wood-panel border-2 border-[#a67c52] rounded-md px-3 py-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-[#fde047] truncate">
              {activeCampaignCfg.title}
            </span>
            {hud.timeRemaining !== null ? (
              <span
                className={`text-xs font-black tabular-nums whitespace-nowrap ${
                  hud.timeRemaining <= 25 ? 'text-[#f87171]' : 'text-[#7dd3fc]'
                }`}
              >
                ⏱️ {formatTimeMMSS(hud.timeRemaining)}
              </span>
            ) : hud.waveTotal > 0 && hud.waveCurrent < hud.waveTotal ? (
              <span className="text-xs font-bold text-[#fbbf24] tabular-nums whitespace-nowrap">
                下波 {Math.ceil(hud.waveCountdown)}s
              </span>
            ) : null}
          </div>

          <div className="text-[11px] font-bold text-[#f3e8d2] tabular-nums">
            {hud.objectiveProgressText}
          </div>

          <div className="w-full h-1.5 bg-black/50 rounded overflow-hidden border border-[#a67c52]/45">
            <div
              className="h-full transition-[width] duration-300"
              style={{
                width: `${hud.objectivePct}%`,
                background: 'linear-gradient(90deg, #d97706, #fde047)',
              }}
            />
          </div>

          <div className="text-[10px] text-[#cbb793] leading-snug">
            目標：{activeCampaignCfg.requirementText}
          </div>
        </div>
      )}

      {/* Right Collapsible Command Panel */}
      <CommandPanel
        hud={hud}
        open={drawerOpen}
        onRecruitGeneral={handleRecruitGeneral}
        onSetTargetingMode={handleSetTargeting}
        onUpgradeBuilding={handleUpgradeBuilding}
      />

      {/* Stratagem 3x3 Aiming Banner */}
      {hud.targetingMode && (
        <div className="fixed top-[66px] left-1/2 -translate-x-1/2 z-30 bg-[#7f1d1d]/95 border-2 border-[#fbbf24] text-[#fef3c7] px-4 py-1.5 rounded-full text-[13px] font-black shadow-xl flex items-center gap-3">
          <span className="whitespace-nowrap">
            {hud.targetingMode === 'fire'
              ? '🔥 【赤壁火攻】請點擊 3x3 目標中心釋放火海（右鍵取消）'
              : '🏹 【萬箭齊發】請點擊 3x3 目標中心傾瀉箭雨（右鍵取消）'}
          </span>
          <button
            type="button"
            onClick={() => engineRef.current?.cancelTargeting()}
            className="cursor-pointer px-2.5 py-0.5 text-xs font-bold rounded border border-[#c29958] bg-[#46301d] text-[#fef3c7] hover:brightness-115 whitespace-nowrap"
          >
            取消
          </button>
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-[112px] left-1/2 -translate-x-1/2 z-35 bg-[#140f0b]/94 border-[1.5px] border-[#eab308] text-[#fef3c7] px-4 py-1.5 rounded-md text-[13px] font-bold shadow-lg pointer-events-none max-w-[90vw] text-center">
          {toastMsg}
        </div>
      )}

      {/* Bottom Parchment Unit Cards & Actions */}
      <UnitDock
        hud={hud}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((v) => !v)}
        onSelectUnit={handleSelectUnit}
        onUpgradeUnit={handleUpgradeUnit}
        onReinforceAll={handleReinforceAll}
        onToggleAutoMarch={handleToggleAutoMarch}
      />

      {/* Campaign / Mode Selector Modal */}
      <CampaignModal
        open={campaignModalOpen}
        currentMode={hud.mode}
        currentLevelId={hud.campaignLevelId}
        clearedLevels={clearedLevels}
        onClose={() => setCampaignModalOpen(false)}
        onSelectSkirmish={handleStartSkirmish}
        onSelectCampaignLevel={handleStartCampaignLevel}
      />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80">
          <div className="wood-panel border-2 border-[#a67c52] rounded-lg px-6 py-4 text-center">
            <div className="text-lg font-black text-[#fde047] mb-1">3D 沙盤畫面暫時中斷</div>
            <div className="text-sm text-[#d6c5a3]">正在等待 WebGL 圖形資源恢復...</div>
          </div>
        </div>
      )}

      {/* Victory / Defeat Modal */}
      {hud.gameOver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
          <div className="w-[460px] max-w-[92vw] parchment-card border-4 border-[#8c5a2b] rounded-xl p-6 text-center shadow-[0_0_45px_rgba(234,179,8,0.55)]">
            <h2 className="text-[26px] font-black text-[#7c2d12] mb-2 tracking-[2px]">
              {hud.victory
                ? activeCampaignCfg
                  ? `${activeCampaignCfg.title}・凱旋大捷`
                  : '一統九萬畝・千秋霸業'
                : activeCampaignCfg
                  ? `${activeCampaignCfg.title}・戰役失利`
                  : '主城淪陷・捲土重來'}
            </h2>
            <p className="text-sm leading-relaxed mb-4 font-bold text-[#2b1d12]">
              {hud.victory
                ? activeCampaignCfg
                  ? `將軍指揮若定，圓滿達成「${activeCampaignCfg.requirementText}」！`
                  : '將軍運籌帷幄，紫黃敵軍盡數平定，全圖九萬畝江山已歸天藍旗幟之下！'
                : hud.defeatReason || '天藍主城不幸失守，勝敗乃兵家常事，整頓兵馬再戰沙盤！'}
            </p>
            <div className="bg-[#2b1d18]/10 border border-[#6b4423]/35 rounded-md p-3 mb-5 text-[13px] font-bold grid grid-cols-2 gap-1.5 tabular-nums text-[#2b1d12]">
              <div>🏁 版圖：{hud.acres.toLocaleString()} 畝</div>
              <div>⚔️ 勝戰場次：{hud.battlesWon}</div>
              <div>🔥 軍師計策：{hud.tacticsUsed} 次</div>
              <div>⏱️ 耗時：{hud.elapsedSeconds} 秒</div>
            </div>
            <div className="flex items-center justify-center gap-2.5 flex-wrap">
              {hud.victory && hasNextLevel && hud.campaignLevelId !== null && (
                <button
                  type="button"
                  onClick={() => handleStartCampaignLevel(hud.campaignLevelId! + 1)}
                  className="cursor-pointer px-5 py-2.5 text-sm font-black rounded-md border-[1.5px] border-[#fde047] bg-gradient-to-b from-[#b45309] to-[#78350f] text-white hover:brightness-115 whitespace-nowrap"
                >
                  ➡️ 挑戰下一關
                </button>
              )}
              <button
                type="button"
                onClick={handleReplay}
                className="cursor-pointer px-5 py-2.5 text-sm font-black rounded-md border-[1.5px] border-[#facc15] bg-gradient-to-b from-[#0369a1] to-[#0c4a6e] text-white hover:brightness-115 whitespace-nowrap"
              >
                🔄 再戰本局
              </button>
              <button
                type="button"
                onClick={() => setCampaignModalOpen(true)}
                className="cursor-pointer px-4 py-2.5 text-sm font-black rounded-md border border-[#6b4423] bg-[#3b2818] text-[#fef3c7] hover:brightness-115 whitespace-nowrap"
              >
                📜 戰役選單
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
