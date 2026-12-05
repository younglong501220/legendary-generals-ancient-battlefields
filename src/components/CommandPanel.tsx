import React from 'react';
import {
  BUILDING_CONFIG,
  BuildingId,
  GENERAL_CONFIG,
  GeneralId,
  getBuildingUpgradeCost,
  HudSnapshot,
  TargetingMode,
  UNIT_CONFIG,
} from '../game/config';

interface CommandPanelProps {
  hud: HudSnapshot;
  open: boolean;
  onRecruitGeneral: (id: GeneralId) => void;
  onSetTargetingMode: (mode: TargetingMode) => void;
  onUpgradeBuilding: (id: BuildingId) => void;
}

export const CommandPanel: React.FC<CommandPanelProps> = ({
  hud,
  open,
  onRecruitGeneral,
  onSetTargetingMode,
  onUpgradeBuilding,
}) => {
  if (!open) return null;

  const fireCd = Math.ceil(hud.tacticCooldowns.fire);
  const arrCd = Math.ceil(hud.tacticCooldowns.arrows);

  return (
    <aside className="fixed top-[66px] right-2.5 w-[256px] max-h-[calc(100vh-250px)] overflow-y-auto custom-scroll z-20 wood-panel border-2 border-[#a67c52] rounded-md p-2.5 flex flex-col gap-2.5">
      {/* 點將台・名將陣法 */}
      <section>
        <div className="text-[13px] font-black text-[#fde047] border-b border-[#a67c52]/45 pb-1 mb-1.5 flex justify-between items-center tracking-wide">
          <span>🎖️ 點將台・名將陣法</span>
          <span className="text-[10px] font-medium text-[#cbb793]">糧草+聲望招募</span>
        </div>

        <div className="flex flex-col gap-1.5">
          {GENERAL_CONFIG.map((g) => {
            const recruited = hud.generals[g.id];
            const canAfford = hud.grain >= g.grainCost && hud.prestige >= g.prestigeCost;
            return (
              <div
                key={g.id}
                className={`rounded border p-1.5 flex flex-col gap-1 ${
                  recruited
                    ? 'border-[#eab308] bg-[#eab308]/12'
                    : 'border-[#a67c52]/40 bg-[#fff8e1]/5'
                }`}
              >
                <div className="flex justify-between items-center text-xs font-bold">
                  <span>
                    {recruited ? '⭐' : '👤'} {g.name}{' '}
                    <span className="text-[10px] text-[#93c5fd]">
                      ({UNIT_CONFIG[g.unitId].name})
                    </span>
                  </span>
                  {recruited ? (
                    <span className="text-[#fde047] text-[11px]">已上陣</span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onRecruitGeneral(g.id)}
                      className="cursor-pointer px-2 py-0.5 text-[11px] font-bold rounded border border-[#c29958] bg-[#4b331f] text-[#fef3c7] hover:brightness-115 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                    >
                      招募
                    </button>
                  )}
                </div>
                <div className="text-[11px] text-[#d6c5a3] leading-snug">
                  【{g.auraName}】{g.auraDesc}
                </div>
                {!recruited && (
                  <div className="text-[10px] text-[#fbbf24] tabular-nums">
                    消耗：🌾{g.grainCost} · 👑{g.prestigeCost}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 軍師計策大招 */}
      <section>
        <div className="text-[13px] font-black text-[#fde047] border-b border-[#a67c52]/45 pb-1 mb-1.5 flex justify-between items-center tracking-wide">
          <span>📜 軍師計策大招</span>
          <span className="text-[10px] font-medium text-[#fed7aa]">選 3x3 網格</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={fireCd > 0 || hud.prestige < 60}
            onClick={() => onSetTargetingMode('fire')}
            className={`cursor-pointer p-2 rounded border-[1.5px] border-[#d97706] bg-gradient-to-b from-[#7c2d12] to-[#451a03] text-[#fef3c7] text-xs font-black flex flex-col items-center gap-0.5 transition-all hover:brightness-115 disabled:opacity-45 disabled:cursor-not-allowed ${
              hud.targetingMode === 'fire' ? 'ring-2 ring-white shadow-[0_0_16px_#f97316]' : ''
            }`}
          >
            <span className="whitespace-nowrap">🔥 赤壁火攻</span>
            <span className="text-[10px] font-medium text-[#fed7aa] tabular-nums">
              {fireCd > 0 ? `冷卻 ${fireCd}s` : '消耗 60 聲望'}
            </span>
          </button>

          <button
            type="button"
            disabled={arrCd > 0 || hud.prestige < 50}
            onClick={() => onSetTargetingMode('arrows')}
            className={`cursor-pointer p-2 rounded border-[1.5px] border-[#eab308] bg-gradient-to-b from-[#713f12] to-[#422006] text-[#fef3c7] text-xs font-black flex flex-col items-center gap-0.5 transition-all hover:brightness-115 disabled:opacity-45 disabled:cursor-not-allowed ${
              hud.targetingMode === 'arrows' ? 'ring-2 ring-white shadow-[0_0_16px_#facc15]' : ''
            }`}
          >
            <span className="whitespace-nowrap">🏹 萬箭齊發</span>
            <span className="text-[10px] font-medium text-[#fed7aa] tabular-nums">
              {arrCd > 0 ? `冷卻 ${arrCd}s` : '消耗 50 聲望'}
            </span>
          </button>
        </div>
      </section>

      {/* 主城內政建設 */}
      <section>
        <div className="text-[13px] font-black text-[#fde047] border-b border-[#a67c52]/45 pb-1 mb-1.5 flex justify-between items-center tracking-wide">
          <span>🏯 主城內政建設</span>
          <span className="text-[10px] font-medium text-[#93c5fd]">點擊升級</span>
        </div>
        <div className="flex flex-col gap-1">
          {BUILDING_CONFIG.map((b) => {
            const lv = hud.buildings[b.id];
            const cost = getBuildingUpgradeCost(b, lv);
            const canAfford = hud.grain >= cost.grain && hud.iron >= cost.iron;
            return (
              <div
                key={b.id}
                className="flex items-center justify-between text-[11px] px-2 py-1.5 bg-black/35 border border-[#a67c52]/30 rounded"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="font-bold text-[#f3e8d2] tabular-nums">
                    {b.icon} {b.name} Lv.{lv}
                  </span>
                  <span className="text-[10px] text-[#b8a382]">{b.desc}</span>
                  <span className="text-[10px] text-[#fbbf24] tabular-nums">
                    🌾{cost.grain} · ⚒️{cost.iron}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onUpgradeBuilding(b.id)}
                  className="cursor-pointer px-2 py-1 text-xs font-bold rounded border border-[#c29958] bg-[#4b331f] text-[#fef3c7] hover:brightness-115 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  升級
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </aside>
  );
};
