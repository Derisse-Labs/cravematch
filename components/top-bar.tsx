import type { ReactNode } from "react";

import { CloseIcon } from "@/components/icons";

type TopBarProps = {
  title?: ReactNode;
  subtitle?: string;
  onClose?: () => void;
  trailing?: ReactNode;
};

export function TopBar({ title, subtitle, onClose, trailing }: TopBarProps) {
  return (
    <header className="relative shrink-0 pt-[env(safe-area-inset-top)]">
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

type RoomPlateProps = {
  code: string;
  size?: "sm" | "lg";
  /** Prefix "Room" for screen readers when no visible label sits beside the plate. */
  srLabel?: boolean;
  floating?: boolean;
};

/** The room code drawn like a Vietnamese house-number plate: enamel field, inset white rule. */
export function RoomPlate({ code, size = "sm", srLabel = false, floating = false }: RoomPlateProps) {
  return (
    <span
      className={`inline-flex rounded-[6px] bg-accent align-middle text-on-accent ${size === "lg" ? "p-[3px]" : "p-[2px]"} ${
        floating ? "shadow-[0_1px_4px_rgba(0,0,0,0.22)]" : ""
      }`}
    >
      {srLabel ? <span className="sr-only">Room </span> : null}
      <span
        className={`rounded-[4px] border border-on-accent/75 font-bold tabular-nums leading-none ${
          size === "lg" ? "px-2.5 py-1.5 text-[28px]" : "px-1.5 py-[3px] text-[15px]"
        }`}
      >
        {code}
      </span>
    </span>
  );
}
