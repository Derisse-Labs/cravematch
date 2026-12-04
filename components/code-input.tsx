import { useEffect, useRef, useState } from "react";

const LENGTH = 4;

type CodeInputProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  invalid?: boolean;
};

/**
 * Four code boxes backed by one real input, so typing, backspace, paste and autofill
 * all behave natively. Raw text goes to onChange, which owns normalization
 * (trim, uppercase, strip a leading "FOOD").
 */
export function CodeInput({ value, onChange, onSubmit, invalid = false }: CodeInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);

  // A paste like "FOOD12345" normalizes to more than four characters: keep the first four.
  useEffect(() => {
    if (value.length > LENGTH) {
      onChange(value.slice(0, LENGTH));
    }
  }, [onChange, value]);

  const activeIndex = Math.min(value.length, LENGTH - 1);

  return (
    <div className="relative" onClick={() => inputRef.current?.focus()}>
      <div aria-hidden="true" className="grid grid-cols-4 gap-2.5">
        {Array.from({ length: LENGTH }, (_, index) => {
          const char = value[index] ?? "";
          const isActive = focused && index === activeIndex;

          return (
            <div
              key={index}
              className={`flex h-16 items-center justify-center rounded-[12px] bg-surface text-[28px] font-semibold tabular-nums transition-shadow ${
                invalid
                  ? "ring-[1.5px] ring-danger"
                  : isActive
                    ? "ring-2 ring-label"
                    : "ring-[0.5px] ring-separator"
              }`}
            >
              {char || (isActive ? <span className="anim-caret h-7 w-[2px] rounded-full bg-label" /> : null)}
            </div>
          );
        })}
      </div>

      <input
        ref={inputRef}
        aria-invalid={invalid || undefined}
        aria-label="Room code"
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        className="absolute inset-0 h-full w-full cursor-pointer bg-transparent text-base text-transparent caret-transparent opacity-0 outline-none"
        enterKeyHint="go"
        inputMode="numeric"
        onBlur={() => setFocused(false)}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setFocused(true)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onSubmit();
          }
        }}
        onSelect={(event) => {
          // Keep the caret at the end so the boxes always fill left to right.
          const input = event.currentTarget;
          const end = input.value.length;
          if (input.selectionStart !== end || input.selectionEnd !== end) {
            input.setSelectionRange(end, end);
          }
        }}
        pattern="[0-9]*"
        spellCheck={false}
        type="text"
        value={value}
      />
    </div>
  );
}
