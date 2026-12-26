import type {
  GstSupplyType,
  InvoiceLineItem,
  MakingChargeType,
  MaterialType,
} from '../../shared/types.ts';
import { roundMoney, roundWeight } from './accounting.ts';

export interface InvoiceLineInput {
  jewelleryId?: string;
  designId: string;
  name: string;
  hsnCode?: string;
  material: MaterialType;
  purity: string;
  quantity: number;
  grossWeightGrams: number;
  stoneWeightGrams: number;
  ratePerGram: number;
  wastagePercentage: number;
  makingChargeType: MakingChargeType;
  makingChargeInput: number;
  stoneValue: number;
  discountAmount?: number;
  gstRate: number;
  costEstimate?: number;
}

/**
 * Pure GST billing calculator for Indian jewellery invoices.
 * Never hardcodes GST rates or gold rates; splits CGST/SGST for intra-state
 * and IGST for inter-state supplies.
 */
export function calculateInvoiceLine(
  input: InvoiceLineInput,
  supplyType: GstSupplyType
): InvoiceLineItem {
  const qty = Math.max(1, Math.floor(input.quantity));
  const gross = roundWeight(Math.max(0, input.grossWeightGrams));
  const stoneWt = roundWeight(Math.max(0, input.stoneWeightGrams));
  const netMetal = roundWeight(Math.max(0, gross - stoneWt));
  const rate = roundMoney(Math.max(0, input.ratePerGram));

  const metalValue = roundMoney(netMetal * rate * qty);
  const wastagePercentage = Math.max(0, input.wastagePercentage);
  const wastageCharge = roundMoney(metalValue * (wastagePercentage / 100));

  const makingInput = Math.max(0, input.makingChargeInput);
  let makingCharges = 0;
  if (input.makingChargeType === 'per_gram') {
    makingCharges = roundMoney(netMetal * makingInput * qty);
  } else if (input.makingChargeType === 'percentage') {
    makingCharges = roundMoney(metalValue * (makingInput / 100));
  } else {
    makingCharges = roundMoney(makingInput * qty);
  }

  const stoneValue = roundMoney(Math.max(0, input.stoneValue) * qty);
  const lineSubtotal = roundMoney(metalValue + wastageCharge + makingCharges + stoneValue);
  const discountAmount = roundMoney(Math.min(lineSubtotal, Math.max(0, input.discountAmount ?? 0)));
  const taxableAmount = roundMoney(Math.max(0, lineSubtotal - discountAmount));

  const gstRate = Math.max(0, input.gstRate);
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (supplyType === 'intra_state') {
    cgstAmount = roundMoney(taxableAmount * (gstRate / 200));
    sgstAmount = roundMoney(taxableAmount * (gstRate / 200));
  } else {
    igstAmount = roundMoney(taxableAmount * (gstRate / 100));
  }

  const lineTotal = roundMoney(taxableAmount + cgstAmount + sgstAmount + igstAmount);
  // Estimate COGS if not explicitly provided: ~82% of metal+stone cost for gold jewellery valuation
  const costEstimate =
    input.costEstimate !== undefined && input.costEstimate > 0
      ? roundMoney(input.costEstimate * qty)
      : roundMoney((metalValue + stoneValue) * 0.9);

  return {
    jewelleryId: input.jewelleryId,
    designId: input.designId.trim().toUpperCase(),
    name: input.name.trim(),
    hsnCode: input.hsnCode?.trim() || '7113',
    material: input.material,
    purity: input.purity.trim(),
    quantity: qty,
    grossWeightGrams: gross,
    stoneWeightGrams: stoneWt,
    netMetalWeightGrams: netMetal,
    ratePerGram: rate,
    metalValue,
    wastagePercentage,
    wastageCharge,
    makingChargeType: input.makingChargeType,
    makingChargeInput: makingInput,
    makingCharges,
    stoneValue,
    discountAmount,
    taxableAmount,
    gstRate,
    cgstAmount,
    sgstAmount,
    igstAmount,
    lineTotal,
    costEstimate,
  };
}

export function calculateInvoiceTotals(lines: InvoiceLineItem[], extraDiscount = 0) {
  const subtotal = roundMoney(
    lines.reduce((s, l) => s + l.metalValue + l.wastageCharge + l.makingCharges + l.stoneValue, 0)
  );
  const lineDiscountTotal = roundMoney(lines.reduce((s, l) => s + l.discountAmount, 0));
  const safeExtraDiscount = roundMoney(Math.min(Math.max(0, subtotal - lineDiscountTotal), Math.max(0, extraDiscount)));
  const discountTotal = roundMoney(lineDiscountTotal + safeExtraDiscount);
  const taxableTotal = roundMoney(lines.reduce((s, l) => s + l.taxableAmount, 0) - safeExtraDiscount);
  const ratio =
    lines.reduce((s, l) => s + l.taxableAmount, 0) > 0
      ? taxableTotal / lines.reduce((s, l) => s + l.taxableAmount, 0)
      : 1;

  const cgstTotal = roundMoney(lines.reduce((s, l) => s + l.cgstAmount, 0) * ratio);
  const sgstTotal = roundMoney(lines.reduce((s, l) => s + l.sgstAmount, 0) * ratio);
  const igstTotal = roundMoney(lines.reduce((s, l) => s + l.igstAmount, 0) * ratio);
  const gstTotal = roundMoney(cgstTotal + sgstTotal + igstTotal);
  const exactTotal = roundMoney(taxableTotal + gstTotal);
  const grandTotal = Math.round(exactTotal);
  const roundOff = roundMoney(grandTotal - exactTotal);
  const totalCogs = roundMoney(lines.reduce((s, l) => s + l.costEstimate, 0));

  return {
    subtotal,
    discountTotal,
    taxableTotal: roundMoney(taxableTotal),
    cgstTotal,
    sgstTotal,
    igstTotal,
    gstTotal,
    roundOff,
    grandTotal,
    totalCogs,
  };
}
