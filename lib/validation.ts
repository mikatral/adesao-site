export function onlyDigits(value: string): string {
  return (value || '').replace(/\D/g, '');
}

function calcVerificationDigit(numbers: number[], weights: number[]): number {
  const sum = numbers.reduce((acc, num, index) => acc + num * weights[index], 0);
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

export function isValidCPF(cpf: string): boolean {
  const digits = onlyDigits(cpf);
  if (digits.length !== 11 || /^(\d)\1+$/.test(digits)) return false;

  const nums = digits.split('').map(Number);
  const dv1 = calcVerificationDigit(nums.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const dv2 = calcVerificationDigit(nums.slice(0, 9).concat(dv1), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);

  return nums[9] === dv1 && nums[10] === dv2;
}

export function isValidCNPJ(cnpj: string): boolean {
  const digits = onlyDigits(cnpj);
  if (digits.length !== 14 || /^(\d)\1+$/.test(digits)) return false;

  const nums = digits.split('').map(Number);
  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const dv1 = calcVerificationDigit(nums.slice(0, 12), weights1);
  const dv2 = calcVerificationDigit(nums.slice(0, 12).concat(dv1), weights2);

  return nums[12] === dv1 && nums[13] === dv2;
}

export function isValidPhoneBR(phone: string): boolean {
  const digits = onlyDigits(phone);
  return digits.length === 10 || digits.length === 11;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function formatCPF(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);
  const p1 = digits.slice(0, 3);
  const p2 = digits.slice(3, 6);
  const p3 = digits.slice(6, 9);
  const p4 = digits.slice(9, 11);

  let output = p1;
  if (p2) output += `${output ? '.' : ''}${p2}`;
  if (p3) output += `.${p3}`;
  if (p4) output += `-${p4}`;

  return output;
}

export function maskDateBR(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  const p1 = digits.slice(0, 2);
  const p2 = digits.slice(2, 4);
  const p3 = digits.slice(4, 8);

  let output = p1;
  if (p2) output += `/${p2}`;
  if (p3) output += `/${p3}`;

  return output;
}

export function isValidDateBR(value: string): boolean {
  const match = (value || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return false;

  const [, dd, mm, yyyy] = match;
  const date = new Date(Number(yyyy), Number(mm) - 1, Number(dd));

  return (
    date.getFullYear() === Number(yyyy) &&
    date.getMonth() === Number(mm) - 1 &&
    date.getDate() === Number(dd)
  );
}

function excelSerialToBRDate(serial: number): string {
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  const date = new Date(ms);
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();

  return `${dd}/${mm}/${yyyy}`;
}

export function normalizeDateAny(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'number' && Number.isFinite(value)) return excelSerialToBRDate(value);

  const text = String(value).trim();
  const patterns = [
    /^(\d{2})[\/-](\d{2})[\/-](\d{4})$/,
    /^(\d{4})[\/-](\d{2})[\/-](\d{2})$/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;

    if (pattern === patterns[0]) {
      const [, dd, mm, yyyy] = match;
      return `${dd}/${mm}/${yyyy}`;
    }

    const [, yyyy, mm, dd] = match;
    return `${dd}/${mm}/${yyyy}`;
  }

  return text;
}

export function normalizePersonName(value: string): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeComparableKey(value: string): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}
