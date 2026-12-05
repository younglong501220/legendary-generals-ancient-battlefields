import React from 'react';
import { CheckCircle2, Compass, ShieldAlert, Swords, X } from 'lucide-react';
import { CAMPAIGN_LEVELS, GameMode } from '../game/config';

interface CampaignModalProps {
  open: boolean;
  currentMode: GameMode;
  currentLevelId: number | null;
  clearedLevels: number[];
  onClose: () => void;
  onSelectSkirmish: () => void;
  onSelectCampaignLevel: (levelId: number) => void;
}

export const CampaignModal: React.FC<CampaignModalProps> = ({
  open,
  currentMode,
  currentLevelId,
  clearedLevels,
  onClose,
  onSelectSkirmish,
  onSelectCampaignLevel,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-[780px] max-w-[96vw] max-h-[88vh] flex flex-col parchment-card border-4 border-[#8c5a2b] rounded-xl overflow-hidden shadow-[0_0_48px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#2a1d13] text-[#f8f0dc] border-b-2 border-[#a67c52]">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-[#fde047]" />
            <div>
              <h2 className="text-lg font-black tracking-wider text-[#fde047] leading-tight">
                戰役模式・五關征討錄
              </h2>
              <p className="text-xs text-[#cbb793]">
                已通關 {clearedLevels.length} / {CAMPAIGN_LEVELS.length} 關 · 可切換戰役關卡或自由沙盤
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="關閉戰役選單"
            className="cursor-pointer p-1.5 rounded border border-[#a67c52]/60 bg-[#3b2818] text-[#fef3c7] hover:brightness-115"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto custom-scroll flex flex-col gap-3">
          {/* Skirmish Mode Banner */}
          <div
            className={`flex items-center justify-between gap-4 p-3 rounded-lg border-2 ${
              currentMode === 'skirmish'
                ? 'border-[#0284c7] bg-[#0284c7]/10'
                : 'border-[#6b4423]/40 bg-[#fff8e1]/60'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-md bg-[#3b2818] text-[#fde047] flex items-center justify-center shrink-0 border border-[#a67c52]">
                <Swords className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-black text-[15px] text-[#2b1d12]">
                    自由沙盤・九萬畝爭霸
                  </span>
                  {currentMode === 'skirmish' && (
                    <span className="text-[11px] font-bold text-[#0369a1]">· 目前進行中</span>
                  )}
                </div>
                <p className="text-xs text-[#432c19] font-medium mt-0.5">
                  無時間限制，於 16×16 沙盤與北幽、南陽兩大勢力自由對弈，攻克全部敵城一統九萬畝。
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onSelectSkirmish();
                onClose();
              }}
              className="cursor-pointer px-4 py-2 text-xs font-black rounded border border-[#6b4423] bg-[#3b2818] text-[#fef3c7] hover:brightness-115 whitespace-nowrap shrink-0"
            >
              進入自由沙盤
            </button>
          </div>

          {/* 5 Campaign Levels */}
          <div className="grid grid-cols-1 gap-2.5">
            {CAMPAIGN_LEVELS.map((lvl) => {
              const isCleared = clearedLevels.includes(lvl.id);
              const isActive = currentMode === 'campaign' && currentLevelId === lvl.id;

              return (
                <div
                  key={lvl.id}
                  className={`p-3.5 rounded-lg border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isActive
                      ? 'border-[#0284c7] bg-[#0284c7]/10'
                      : 'border-[#6b4423]/45 bg-[#fffdf7]/70'
                  }`}
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-black text-[15px] text-[#2b1d12]">{lvl.title}</span>
                      <span className="text-xs font-bold text-[#7c2d12]">· {lvl.subtitle}</span>
                      <span className="text-xs font-bold text-[#92400e]">· {lvl.ruleTag}</span>
                      {isCleared && (
                        <span className="inline-flex items-center gap-1 text-xs font-black text-[#15803d]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          已通關
                        </span>
                      )}
                      {isActive && (
                        <span className="text-xs font-black text-[#0369a1]">· 進行中</span>
                      )}
                    </div>

                    <p className="text-xs text-[#432c19] leading-relaxed">{lvl.briefing}</p>

                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#7c2d12] mt-0.5">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>勝利條件：{lvl.requirementText}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onSelectCampaignLevel(lvl.id);
                      onClose();
                    }}
                    className="cursor-pointer px-4 py-2 text-xs font-black rounded border-[1.5px] border-[#facc15] bg-gradient-to-b from-[#0369a1] to-[#0c4a6e] text-white hover:brightness-115 whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    {isActive ? '重戰本關' : '出征本關'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
