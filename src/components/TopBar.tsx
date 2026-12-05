import React from 'react';
import {
  Volume2,
  VolumeX,
  FastForward,
  PanelRightClose,
  PanelRightOpen,
  ScrollText,
} from 'lucide-react';
import { HudSnapshot } from '../game/config';

interface TopBarProps {
  hud: HudSnapshot;
  soundEnabled: boolean;
  drawerOpen: boolean;
  onToggleSpeed: () => void;
  onToggleSound: () => void;
  onToggleDrawer: () => void;
  onOpenCampaign: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  hud,
  soundEnabled,
  drawerOpen,
  onToggleSpeed,
  onToggleSound,
  onToggleDrawer,
  onOpenCampaign,
}) => {
  const acresPct = Math.min(100, (hud.acres / 90000) * 100);

  return (
    <header className="fixed top-2 left-2.5 right-2.5 z-20 flex items-center justify-between gap-3 px-3.5 py-2 wood-panel border-2 border-[#a67c52] rounded-md flex-wrap">
      <div className="flex items-center gap-2.5 shrink-0">
        <span className="text-lg font-black tracking-[2px] text-[#fde047] drop-shadow whitespace-nowrap">
          🏯 九萬畝
        </span>
        <span className="hidden sm:inline text-xs text-[#d6c5a3] tracking-wide whitespace-nowrap">
          {hud.mode === 'campaign' ? hud.objectiveTitle : '自由沙盤'}
        </span>
      </div>

      <div className="flex items-center gap-3 md:gap-4 flex-wrap">
        <div className="flex items-center gap-2 px-2.5 py-1 bg-black/45 border border-[#a67c52]/55 rounded text-[13px] font-bold">
          <span className="text-[#cbb793] text-xs whitespace-nowrap">領地版圖</span>
          <span className="text-[#38bdf8] tabular-nums whitespace-nowrap">
            {hud.acres.toLocaleString()} / 90,000 畝
          </span>
          <div className="w-20 h-2 bg-[#1f2937] border border-[#6b7280] rounded overflow-hidden">
            <div
              className="h-full transition-[width] duration-300 ease-out"
              style={{
                width: `${acresPct}%`,
                background: 'linear-gradient(90deg, #0284c7, #38bdf8, #7dd3fc)',
              }}
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-black/45 border border-[#a67c52]/55 rounded text-[13px] font-bold">
          <span className="text-[#cbb793] text-xs whitespace-nowrap">🌾 糧草</span>
          <span className="text-[#fde047] tabular-nums">{hud.grain}</span>
        </div>

        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-black/45 border border-[#a67c52]/55 rounded text-[13px] font-bold">
          <span className="text-[#cbb793] text-xs whitespace-nowrap">⚒️ 鐵礦</span>
          <span className="text-white tabular-nums">{hud.iron}</span>
        </div>

        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-black/45 border border-[#a67c52]/55 rounded text-[13px] font-bold">
          <span className="text-[#cbb793] text-xs whitespace-nowrap">👑 聲望</span>
          <span className="text-[#fde047] tabular-nums">{hud.prestige}</span>
        </div>

        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-black/45 border border-[#a67c52]/55 rounded text-[13px] font-bold">
          <span className="text-[#cbb793] text-xs whitespace-nowrap">🚩 敵方城池</span>
          <span className="text-[#fca5a5] tabular-nums">{hud.enemyCastles}</span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenCampaign}
          className="cursor-pointer flex items-center gap-1.5 font-bold text-xs px-2.5 py-1.5 rounded border-[1.5px] bg-[#0369a1] border-[#7dd3fc] text-white hover:brightness-115 whitespace-nowrap shrink-0"
        >
          <ScrollText className="w-3.5 h-3.5" />
          <span>戰役關卡</span>
        </button>

        <button
          type="button"
          onClick={onToggleSpeed}
          className={`cursor-pointer flex items-center gap-1.5 font-bold text-xs px-2.5 py-1.5 rounded border-[1.5px] transition-transform active:translate-y-[1px] whitespace-nowrap shrink-0 ${
            hud.speedMult === 2
              ? 'bg-[#92400e] border-[#fde047] text-white'
              : 'bg-[#46301d] border-[#c29958] text-[#fef3c7] hover:brightness-110'
          }`}
        >
          <FastForward className="w-3.5 h-3.5" />
          <span className="tabular-nums">速度: {hud.speedMult}x</span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          className={`cursor-pointer flex items-center gap-1.5 font-bold text-xs px-2.5 py-1.5 rounded border-[1.5px] transition-transform active:translate-y-[1px] whitespace-nowrap shrink-0 ${
            soundEnabled
              ? 'bg-[#92400e] border-[#fde047] text-white'
              : 'bg-[#46301d] border-[#c29958] text-[#fef3c7] hover:brightness-110'
          }`}
        >
          {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{soundEnabled ? '音效：開' : '音效：關'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleDrawer}
          title={drawerOpen ? '收起右側軍機處' : '展開右側軍機處'}
          className="cursor-pointer flex items-center gap-1 font-bold text-xs px-2.5 py-1.5 rounded border-[1.5px] bg-[#46301d] border-[#c29958] text-[#fef3c7] hover:brightness-110 whitespace-nowrap shrink-0"
        >
          {drawerOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
          <span className="hidden md:inline">{drawerOpen ? '收起軍機' : '軍機處'}</span>
        </button>
      </div>
    </header>
  );
};
