import { normalizeCref } from "@/lib/professional";

// Faixas aceitas pelos formulários e pela API. Mantêm de fora valores impossíveis (ex.: 800 toneladas).
export const limits = {
  name: { min: 2, max: 80 },
  email: { max: 120 },
  password: { min: 8, max: 72 },
  heightCm: { min: 100, max: 250 },
  weightKg: { min: 25, max: 350 },
  bodyFat: { min: 2, max: 70 },
  loadKg: { min: 0, max: 500 },
  reps: { min: 1, max: 100 },
  sets: { min: 1, max: 10 },
  restSeconds: { min: 0, max: 600 },
  durationMin: { min: 1, max: 600 },
  specialty: { min: 3, max: 80 },
  education: { min: 3, max: 120 },
  workoutTitle: { min: 2, max: 60 }
} as const;

export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const strongPasswordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/;
export const namePattern = /^[\p{L}][\p{L}\s'.-]*$/u;

export const passwordRuleMessage = "A senha precisa ter 8 caracteres, letra maiúscula, letra minúscula, número e símbolo.";

// Mantém só dígitos e um separador decimal enquanto a pessoa digita.
export function decimalInput(value: string, integerDigits = 3, decimals = 2) {
  const cleaned = value.replace(/[^\d.,]/g, "");
  const separator = cleaned.search(/[.,]/);

  if (separator === -1) {
    return cleaned.slice(0, integerDigits);
  }

  const integer = cleaned.slice(0, separator).slice(0, integerDigits);
  const fraction = cleaned.slice(separator + 1).replace(/[.,]/g, "").slice(0, decimals);
  return `${integer}${cleaned[separator]}${fraction}`;
}

export function parseDecimal(value: string) {
  if (!value.trim()) {
    return null;
  }

  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

const formatLimit = (value: number) => String(value).replace(".", ",");

export function rangeMessage(label: string, range: { min: number; max: number }, unit = "") {
  const suffix = unit ? ` ${unit}` : "";
  return `${label} deve ficar entre ${formatLimit(range.min)} e ${formatLimit(range.max)}${suffix}.`;
}

export function checkOptionalRange(value: string, label: string, range: { min: number; max: number }, unit = "") {
  const parsed = parseDecimal(value);

  if (parsed === null) {
    return null;
  }

  return Number.isNaN(parsed) || parsed < range.min || parsed > range.max ? rangeMessage(label, range, unit) : null;
}

export function nameError(value: string, { fullName = false } = {}) {
  const name = value.trim().replace(/\s+/g, " ");

  if (name.length < limits.name.min) {
    return fullName ? "Informe seu nome completo." : "Informe seu nome.";
  }

  if (name.length > limits.name.max) {
    return `O nome pode ter no máximo ${limits.name.max} caracteres.`;
  }

  if (!namePattern.test(name)) {
    return "Use apenas letras no nome.";
  }

  if (fullName && name.split(" ").length < 2) {
    return "Informe seu nome completo.";
  }

  return null;
}

export function emailError(value: string) {
  const email = value.trim();

  if (!email) {
    return "Informe seu e-mail.";
  }

  if (email.length > limits.email.max || !emailPattern.test(email)) {
    return "Informe um e-mail válido.";
  }

  return null;
}

export function newPasswordError(value: string) {
  if (value.length > limits.password.max) {
    return `A senha pode ter no máximo ${limits.password.max} caracteres.`;
  }

  return strongPasswordPattern.test(value) ? null : passwordRuleMessage;
}

export function crefError(value: string) {
  return normalizeCref(value) ? null : "Informe o CREF com número e categoria, por exemplo 012345-G.";
}

export function textLengthError(value: string, label: string, range: { min: number; max: number }) {
  const length = value.trim().length;

  if (length < range.min) {
    return `Informe ${label} (mínimo de ${range.min} caracteres).`;
  }

  return length > range.max ? `${label[0].toUpperCase()}${label.slice(1)} pode ter no máximo ${range.max} caracteres.` : null;
}
