import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  getUnitStats,
  getUpgradeCost,
  HudSnapshot,
  UNIT_CONFIG,
  UnitId,
  UpgradeType,
} from '../game/config';

interface UnitDockProps {
  hud: HudSnapshot;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectUnit: (unitId: UnitId) => void;
  onUpgradeUnit: (unitId: UnitId, type: UpgradeType) => void;
  onReinforceAll: () => void;
  onToggleAutoMarch: () => void;
}

export const UnitDock: React.FC<UnitDockProps> = ({
  hud,
  collapsed,
  onToggleCollapse,
  onSelectUnit,
  onUpgradeUnit,
  onReinforceAll,
  onToggleAutoMarch,
}) => {
  const unitOrder: UnitId[] = ['shield', 'sword', 'archer'];

  return (
    <div className="fixed bottom-2 left-2.5 right-2.5 z-20 flex flex-col items-center pointer-events-none">
      {/* Collapse/Expand Dock Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1.5 cursor-pointer flex items-center gap-1.5 px-3 py-1 rounded-t-md wood-panel border border-[#a67c52] text-[11px] font-bold text-[#fde047] hover:brightness-115 whitespace-nowrap"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>{collapsed ? '展開三軍點兵台' : '收起底部軍務列'}</span>
      </button>

      {!collapsed && (
        <div className="flex items-end justify-center gap-2.5 flex-wrap md:flex-nowrap">
          {/* 3 Parchment Unit Cards */}
          <div className="flex gap-2.5 pointer-events-auto flex-wrap justify-center">
            {unitOrder.map((unitId) => {
              const cfg = UNIT_CONFIG[unitId];
              const u = hud.units[unitId];
              const stats = getUnitStats(hud, unitId);
              const hpPct = hud.squadHpPct[unitId];
              const lvCost = getUpgradeCost(hud, unitId, 'lv');
              const wCost = getUpgradeCost(hud, unitId, 'wLv');
              const aCost = getUpgradeCost(hud, unitId, 'aLv');
              const selected = hud.selectedUnitId === unitId;

              return (
                <div
                  key={unitId}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectUnit(unitId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectUnit(unitId);
                    }
                  }}
                  className={`w-[218px] lg:w-[244px] parchment-card border-[3px] rounded-lg px-2.5 py-2 cursor-pointer transition-transform duration-150 ${
                    selected
                      ? 'border-[#0284c7] -translate-y-1.5 shadow-[0_0_20px_rgba(56,189,248,0.75)]'
                      : 'border-[#6b4423] hover:-translate-y-1'
                  }`}
                >
                  <div className="flex justify-between items-center border-b-2 border-[#6b4423]/35 pb-1 mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <div className="text-lg w-[26px] h-[26px] flex items-center justify-center bg-[#3b2818] text-[#fde047] rounded border border-[#a67c52]">
                        {cfg.icon}
                      </div>
                      <div>
                        <div className="text-[15px] font-black text-[#2b1d12] leading-tight">
                          {cfg.name}
                        </div>
                        <div className="text-[10px] font-bold text-[#7c2d12] leading-tight">
                          {cfg.role}
                        </div>
                      </div>
                    </div>
                    <div className="text-xs font-black bg-[#6b4423] text-[#fef3c7] px-1.5 py-0.5 rounded tabular-nums">
                      Lv.{u.lv}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] font-bold mb-1.5 tabular-nums">
                    <div className="flex justify-between text-[#432c19]">
                      <span>❤️ 生命</span>
                      <span>{stats.maxHp}</span>
                    </div>
                    <div className="flex justify-between text-[#432c19]">
                      <span>⚔️ 攻擊</span>
                      <span>{stats.atk}</span>
                    </div>
                    <div className="flex justify-between text-[#432c19]">
                      <span>🎯 射程</span>
                      <span>{stats.range} 格</span>
                    </div>
                    <div className="flex justify-between text-[#432c19]">
                      <span>💨 移速</span>
                      <span>{stats.speed}</span>
                    </div>
                  </div>

                  <div
                    className="w-full h-[7px] bg-[#2b1d18]/25 rounded-[3px] overflow-hidden mb-1.5 border border-[#2b1d18]/35"
                    title={`部隊目前兵力：${hpPct}%`}
                  >
                    <div
                      className="h-full transition-[width] duration-200"
                      style={{
                        width: `${hpPct}%`,
                        background: 'linear-gradient(90deg, #0284c7, #38bdf8)',
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      disabled={hud.grain < lvCost.grain || hud.iron < lvCost.iron}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpgradeUnit(unitId, 'lv');
                      }}
                      className="cursor-pointer text-[10px] font-bold py-1 px-0.5 rounded border border-[#6b4423] bg-gradient-to-b from-[#fdf6e3] to-[#dec794] text-[#2b1d12] flex flex-col items-center leading-tight hover:from-[#fef3c7] hover:to-[#f59e0b] disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <span className="whitespace-nowrap">⬆️ 升階</span>
                      <span className="text-[9px] text-[#7c2d12] tabular-nums whitespace-nowrap">
                        🌾{lvCost.grain} ⚒️{lvCost.iron}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={hud.grain < wCost.grain || hud.iron < wCost.iron}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpgradeUnit(unitId, 'wLv');
                      }}
                      className="cursor-pointer text-[10px] font-bold py-1 px-0.5 rounded border border-[#6b4423] bg-gradient-to-b from-[#fdf6e3] to-[#dec794] text-[#2b1d12] flex flex-col items-center leading-tight hover:from-[#fef3c7] hover:to-[#f59e0b] disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <span className="whitespace-nowrap">
                        🗡️ {cfg.weaponName.slice(0, 2)}Lv{u.wLv}
                      </span>
                      <span className="text-[9px] text-[#7c2d12] tabular-nums whitespace-nowrap">
                        🌾{wCost.grain} ⚒️{wCost.iron}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={hud.grain < aCost.grain || hud.iron < aCost.iron}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpgradeUnit(unitId, 'aLv');
                      }}
                      className="cursor-pointer text-[10px] font-bold py-1 px-0.5 rounded border border-[#6b4423] bg-gradient-to-b from-[#fdf6e3] to-[#dec794] text-[#2b1d12] flex flex-col items-center leading-tight hover:from-[#fef3c7] hover:to-[#f59e0b] disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <span className="whitespace-nowrap">🦺 戰甲Lv{u.aLv}</span>
                      <span className="text-[9px] text-[#7c2d12] tabular-nums whitespace-nowrap">
                        🌾{aCost.grain} ⚒️{aCost.iron}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Side Reinforce & Auto-March Actions */}
          <div className="pointer-events-auto flex flex-col gap-1.5 wood-panel border-2 border-[#a67c52] rounded-md p-2 min-w-[156px]">
            <button
              type="button"
              onClick={onReinforceAll}
              className="cursor-pointer text-xs font-black py-2 px-2.5 rounded border-[1.5px] border-[#facc15] bg-gradient-to-b from-[#0369a1] to-[#0c4a6e] text-white drop-shadow hover:brightness-115 whitespace-nowrap"
            >
              🛡️ 一鍵徵兵補滿
            </button>
            <button
              type="button"
              onClick={onToggleAutoMarch}
              className="cursor-pointer text-xs font-black py-2 px-2.5 rounded border-[1.5px] border-[#fca5a5] bg-gradient-to-b from-[#b91c1c] to-[#7f1d1d] text-white drop-shadow hover:brightness-115 whitespace-nowrap"
            >
              {hud.autoMarch ? '⏸️ 停止自動推進' : '⚔️ 全軍自動推進'}
            </button>
            <div className="text-[10px] text-[#cbb793] leading-snug text-center">
              點選卡牌再點沙盤出征
              <br />
              左鍵拖曳旋轉 • 滾輪縮放
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
