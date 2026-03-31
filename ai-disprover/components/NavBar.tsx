/**
 * components/NavBar.tsx
 * Top navigation bar with tabs for Text / Image / Video detection modes.
 */

import React from "react";
import type { ContentType } from "@/utils/api";

interface NavBarProps {
  activeTab: ContentType;
  onTabChange: (tab: ContentType) => void;
}

const TABS: { id: ContentType; label: string; icon: string }[] = [
  { id: "text",  label: "Text",  icon: "T" },
  { id: "textDoc",  label: "TextDoc",  icon: "TDOC" },
  { id: "image", label: "Image", icon: "◻" },
  { id: "video", label: "Video", icon: "▷" },
];

export default function NavBar({ activeTab, onTabChange }: NavBarProps) {
  return (
    <header className="relative z-10 flex flex-col border-b border-white/[0.06]">
      {/* Brand row */}
      <div className="flex items-center justify-between px-5 py-3">
        <div className="flex items-center gap-2.5">
          {/* Logo mark */}
          <div className="relative w-7 h-7 flex items-center justify-center">
            <div className="absolute inset-0 rounded-md bg-acid/10 border border-acid/30" />
            <span className="relative font-mono text-acid font-bold text-xs tracking-widest">AI</span>
          </div>
          <div>
            <h1 className="font-display font-semibold text-sm text-white tracking-tight leading-none">
              AI Disprover
            </h1>
            <p className="font-mono text-[9px] text-ink-400 tracking-widest mt-0.5 uppercase">
              Detection Engine v2.1
            </p>
          </div>
        </div>

        {/* Status pill */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-full border border-white/[0.06] bg-white/[0.03]">
          <span className="w-1.5 h-1.5 rounded-full bg-signal-green animate-pulse" />
          <span className="font-mono text-[9px] text-ink-300 uppercase tracking-widest">Online</span>
        </div>
      </div>

      {/* Tab row */}
      <div className="flex px-4 pb-0 gap-1">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`
                relative flex items-center gap-1.5 px-4 py-2 rounded-t-md
                font-mono text-xs tracking-wider uppercase transition-all duration-200
                ${isActive
                  ? "text-acid bg-acid/[0.07] border border-b-0 border-acid/30"
                  : "text-ink-400 hover:text-ink-200 border border-transparent hover:border-white/[0.06]"
                }
              `}
            >
              <span className={`text-[10px] ${isActive ? "text-acid" : "text-ink-500"}`}>
                {tab.icon}
              </span>
              {tab.label}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-[1px] bg-acid" />
              )}
            </button>
          );
        })}

        {/* Spacer + Admin shortcut */}
        <div className="ml-auto flex items-end pb-1">
          <button
            id="admin-tab-trigger"
            className="font-mono text-[9px] text-ink-500 hover:text-acid uppercase tracking-widest px-2 py-1 transition-colors"
            title="Open Admin Panel"
          >
            ⚙ Admin
          </button>
        </div>
      </div>
    </header>
  );
}
