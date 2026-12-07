import { cleanDigits, formatCNPJ, isValidCNPJ } from "@/lib/cnpj";

/**
 * Formats a raw string progressively into CPF (000.000.000-00) or CNPJ (00.000.000/0000-00).
 */
export function formatCpfCnpj(raw: string): string {
  const digits = cleanDigits(raw).slice(0, 14);
  if (digits.length <= 11) {
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    if (digits.length <= 9) {
      return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    }
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
  }
  return formatCNPJ(digits);
}

/**
 * Validates a Brazilian CPF using official Modulo 11 check digits.
 */
export function isValidCPF(cpf: string): boolean {
  const d = cleanDigits(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;

  let sum1 = 0;
  for (let i = 0; i < 9; i++) {
    sum1 += parseInt(d[i], 10) * (10 - i);
  }
  const rem1 = (sum1 * 10) % 11;
  const check1 = rem1 === 10 ? 0 : rem1;
  if (check1 !== parseInt(d[9], 10)) return false;

  let sum2 = 0;
  for (let i = 0; i < 10; i++) {
    sum2 += parseInt(d[i], 10) * (11 - i);
  }
  const rem2 = (sum2 * 10) % 11;
  const check2 = rem2 === 10 ? 0 : rem2;
  return check2 === parseInt(d[10], 10);
}

/**
 * Checks whether a string is a valid Brazilian CPF (11 digits) or CNPJ (14 digits).
 */
export function isValidCpfOrCnpj(value: string): boolean {
  const d = cleanDigits(value);
  if (d.length === 11) return isValidCPF(d);
  if (d.length === 14) return isValidCNPJ(d);
  return false;
}

export type CpfCnpjFeedback = {
  status: "empty" | "incomplete" | "valid" | "invalid";
  docType: "cpf" | "cnpj" | null;
  message: string;
};

/**
 * Returns instant validation state and PT-BR guidance for CPF or CNPJ entry.
 */
export function getTaxIdFeedback(value: string): CpfCnpjFeedback {
  const d = cleanDigits(value);
  if (d.length === 0) {
    return { status: "empty", docType: null, message: "" };
  }
  if (d.length < 11) {
    return {
      status: "incomplete",
      docType: "cpf",
      message: `CPF: ${d.length}/11 dígitos`,
    };
  }
  if (d.length === 11) {
    const ok = isValidCPF(d);
    return {
      status: ok ? "valid" : "invalid",
      docType: "cpf",
      message: ok ? "CPF válido" : "CPF inválido — verifique os dígitos",
    };
  }
  if (d.length < 14) {
    return {
      status: "incomplete",
      docType: "cnpj",
      message: `CNPJ: ${d.length}/14 dígitos`,
    };
  }
  const ok = isValidCNPJ(d);
  return {
    status: ok ? "valid" : "invalid",
    docType: "cnpj",
    message: ok ? "CNPJ válido" : "CNPJ inválido — verifique os dígitos",
  };
}
