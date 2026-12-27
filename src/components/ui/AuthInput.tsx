import { useId, type ReactNode } from "react";

export function AuthInput({
  autoComplete,
  error,
  icon,
  inputMode,
  label,
  maxLength,
  onChange,
  placeholder,
  trailing,
  type = "text",
  value
}: {
  autoComplete?: string;
  error?: string;
  icon?: ReactNode;
  inputMode?: "decimal" | "email" | "text";
  label: string;
  maxLength?: number;
  onChange: (value: string) => void;
  placeholder: string;
  trailing?: ReactNode;
  type?: string;
  value: string;
}) {
  const errorId = useId();

  return (
    <div>
      <label className="block">
        <span className="mb-1.5 block px-1 text-sm font-medium text-white/85">{label}</span>
        <span className={`glass-field flex h-13 items-center gap-3 rounded-xl pl-4 pr-2 text-white ${error ? "border-red-400/70" : ""}`}>
          {icon && <span className="text-white/55">{icon}</span>}
          <input
            aria-describedby={error ? errorId : undefined}
            aria-invalid={Boolean(error)}
            autoComplete={autoComplete}
            className="min-w-0 flex-1 bg-transparent py-3 text-[15px] outline-none placeholder:text-white/50"
            inputMode={inputMode}
            maxLength={maxLength}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            type={type}
            value={value}
          />
          {trailing}
        </span>
      </label>
      {error && (
        <p className="mt-1.5 px-1 text-xs leading-relaxed text-red-300" id={errorId}>
          {error}
        </p>
      )}
    </div>
  );
}
