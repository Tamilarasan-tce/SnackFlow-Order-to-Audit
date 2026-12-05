/**
 * Accurate decimal arithmetic helpers using integer paise/thousandths
 * to prevent IEEE-754 floating-point drift in money and inventory math.
 */

export function toPaise(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100);
}

export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export function roundMoney(amount: number): number {
  return fromPaise(toPaise(amount));
}

export function roundQty(qty: number): number {
  return Math.round((qty + Number.EPSILON) * 1000) / 1000;
}

export function multiplyMoney(qty: number, unitPrice: number): number {
  return fromPaise(Math.round(qty * toPaise(unitPrice)));
}

export function addMoney(...values: number[]): number {
  const totalPaise = values.reduce((acc, v) => acc + toPaise(v), 0);
  return fromPaise(totalPaise);
}

export function subtractMoney(a: number, b: number): number {
  return fromPaise(toPaise(a) - toPaise(b));
}

export interface GstBreakdown {
  subtotal: number;
  gstRate: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalGst: number;
  totalAmount: number;
  isInterstate: boolean;
}

export function calculateGst(
  quantity: number,
  unitPrice: number,
  gstRate: number,
  companyState: string,
  customerState: string
): GstBreakdown {
  const subtotalPaise = Math.round(quantity * toPaise(unitPrice));
  const isInterstate =
    companyState.trim().toLowerCase() !== customerState.trim().toLowerCase();

  if (isInterstate) {
    const igstPaise = Math.round((subtotalPaise * gstRate) / 100);
    return {
      subtotal: fromPaise(subtotalPaise),
      gstRate,
      cgst: 0,
      sgst: 0,
      igst: fromPaise(igstPaise),
      totalGst: fromPaise(igstPaise),
      totalAmount: fromPaise(subtotalPaise + igstPaise),
      isInterstate: true,
    };
  }

  const halfRate = gstRate / 2;
  const cgstPaise = Math.round((subtotalPaise * halfRate) / 100);
  const sgstPaise = Math.round((subtotalPaise * halfRate) / 100);
  const totalGstPaise = cgstPaise + sgstPaise;

  return {
    subtotal: fromPaise(subtotalPaise),
    gstRate,
    cgst: fromPaise(cgstPaise),
    sgst: fromPaise(sgstPaise),
    igst: 0,
    totalGst: fromPaise(totalGstPaise),
    totalAmount: fromPaise(subtotalPaise + totalGstPaise),
    isInterstate: false,
  };
}

export function calcVariancePct(actual: number, planned: number): number {
  if (planned === 0) return 0;
  return Math.round(((actual - planned) / planned) * 10000) / 100;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(roundMoney(amount));
}

export function formatNumber(val: number, maxDecimals = 2): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(val);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function generateDocId(prefix: string): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).substring(2, 7);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
