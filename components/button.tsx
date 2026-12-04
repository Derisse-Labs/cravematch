import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "plain";
};

const VARIANTS = {
  primary: "h-[52px] w-full bg-accent text-on-accent",
  secondary: "h-[52px] w-full bg-fill text-label",
  plain: "h-11 w-full text-label",
};

export function Button({ variant = "primary", className = "", type = "button", ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-[14px] px-5 text-[17px] font-semibold transition-opacity duration-150 active:opacity-60 active:duration-0 disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
      type={type}
      {...props}
    />
  );
}
