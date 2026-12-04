import type { ReactNode } from "react";

import { CloseIcon } from "@/components/icons";

type TopBarProps = {
  title?: string;
  subtitle?: string;
  onClose?: () => void;
  trailing?: ReactNode;
};

export function TopBar({ title, subtitle, onClose, trailing }: TopBarProps) {
  return (
    <header className="shrink-0 pt-[env(safe-area-inset-top)]">
      <div className="grid h-[52px] grid-cols-[1fr_auto_1fr] items-center px-2">
        <div className="flex">{onClose ? <CloseButton onClick={onClose} /> : null}</div>
        <div className="min-w-0 text-center">
          {title ? <h1 className="truncate text-[17px] font-semibold leading-tight">{title}</h1> : null}
          {subtitle ? <p className="text-[13px] leading-tight text-label-secondary">{subtitle}</p> : null}
        </div>
        <div className="flex justify-end pr-2">{trailing}</div>
      </div>
    </header>
  );
}

export function CloseButton({ onClick, floating = false }: { onClick: () => void; floating?: boolean }) {
  return (
    <button
      aria-label="Leave room"
      className="group flex h-11 w-11 items-center justify-center"
      onClick={onClick}
      type="button"
    >
      <span
        className={`flex h-[30px] w-[30px] items-center justify-center rounded-full text-label-secondary transition-opacity group-active:opacity-50 ${
          floating ? "bg-surface shadow-[0_1px_4px_rgba(0,0,0,0.18)]" : "bg-fill"
        }`}
      >
        <CloseIcon />
      </span>
    </button>
  );
}

export function CodeChip({ code, floating = false }: { code: string; floating?: boolean }) {
  return (
    <span
      aria-label={`Room ${code}`}
      className={`rounded-[8px] px-2 py-1 text-[13px] font-semibold tabular-nums text-label-secondary ${
        floating ? "bg-surface shadow-[0_1px_4px_rgba(0,0,0,0.18)]" : "bg-fill"
      }`}
    >
      {code}
    </span>
  );
}
