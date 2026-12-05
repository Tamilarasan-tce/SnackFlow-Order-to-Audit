import { jsPDF } from 'jspdf';
import { Customer, Invoice, WorkspaceConfig } from '../types/erp';
import { roundMoney } from './math';

function formatPdfCurrency(amount: number): string {
  const val = roundMoney(amount);
  return `Rs. ${val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function downloadInvoicePdf(
  invoice: Invoice,
  workspace: WorkspaceConfig | null,
  customer?: Customer
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  let y = 48;

  const companyName = workspace?.companyName || 'Kaveri Traditional Snacks Pvt Ltd';
  const companyState = workspace?.companyState || 'Tamil Nadu';
  const companyGstin = workspace?.companyGstin || '33AAACK9845M1Z8';
  const companyAddress =
    workspace?.companyAddress || 'Plot 14, SIDCO Industrial Estate, Madurai, Tamil Nadu 625008';

  // Header Accent Bar
  doc.setFillColor(29, 78, 216); // #1D4ED8
  doc.rect(margin, y, pageWidth - margin * 2, 4, 'F');
  y += 22;

  // Company Info (Left) & TAX INVOICE Title (Right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(companyName, margin, y);

  doc.setFontSize(15);
  doc.setTextColor(29, 78, 216);
  doc.text('TAX INVOICE', pageWidth - margin, y, { align: 'right' });

  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(companyAddress, margin, y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Invoice No: ${invoice.invoiceNo}`, pageWidth - margin, y, { align: 'right' });

  y += 13;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`GSTIN: ${companyGstin}  |  State: ${companyState}`, margin, y);
  doc.text(`Invoice Date: ${invoice.invoiceDate}`, pageWidth - margin, y, { align: 'right' });

  y += 13;
  doc.text(`Order Ref: ${invoice.orderNo}`, pageWidth - margin, y, { align: 'right' });

  y += 18;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;

  // Bill To Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 74, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('BILL TO', margin + 12, y + 16);
  doc.text('PLACE OF SUPPLY', pageWidth - margin - 140, y + 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.customerName, margin + 12, y + 32);

  const supplyType =
    companyState.toLowerCase() === invoice.customerState.toLowerCase()
      ? `${invoice.customerState} (Intra-State)`
      : `${invoice.customerState} (Inter-State)`;
  doc.setFontSize(10);
  doc.text(supplyType, pageWidth - margin - 140, y + 32);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Customer GSTIN: ${invoice.customerGstin}`, margin + 12, y + 48);
  if (customer?.address) {
    doc.text(customer.address.slice(0, 70), margin + 12, y + 61);
  }
  doc.text(
    `Payment Status: ${invoice.paymentStatus.toUpperCase()}`,
    pageWidth - margin - 140,
    y + 48
  );

  y += 96;

  // Table Header
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, pageWidth - margin * 2, 26, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  doc.line(margin, y + 26, pageWidth - margin, y + 26);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text('#', margin + 10, y + 17);
  doc.text('Description of Goods', margin + 32, y + 17);
  doc.text('HSN', margin + 215, y + 17);
  doc.text('Qty (Pkts)', margin + 275, y + 17, { align: 'right' });
  doc.text('Rate', margin + 355, y + 17, { align: 'right' });
  doc.text('GST %', margin + 410, y + 17, { align: 'right' });
  doc.text('Taxable Value', pageWidth - margin - 10, y + 17, { align: 'right' });

  y += 26;

  // Table Row
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('1', margin + 10, y + 20);
  doc.setFont('helvetica', 'bold');
  doc.text(invoice.productName, margin + 32, y + 20);
  doc.setFont('helvetica', 'normal');
  doc.text('21069099', margin + 215, y + 20);
  doc.text(String(invoice.quantity), margin + 275, y + 20, { align: 'right' });
  doc.text(formatPdfCurrency(invoice.unitPrice), margin + 355, y + 20, { align: 'right' });
  doc.text(`${invoice.gstRate}%`, margin + 410, y + 20, { align: 'right' });
  doc.text(formatPdfCurrency(invoice.subtotal), pageWidth - margin - 10, y + 20, {
    align: 'right',
  });

  y += 32;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 22;

  // Totals Summary (Right Aligned)
  const labelX = pageWidth - margin - 210;
  const valX = pageWidth - margin - 10;

  const drawSummaryRow = (label: string, val: string, bold = false, highlight = false) => {
    if (highlight) {
      doc.setFillColor(239, 246, 255);
      doc.rect(labelX - 10, y - 13, 220, 22, 'F');
    }
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 10 : 9.5);
    doc.setTextColor(bold ? 15 : 71, bold ? 23 : 85, bold ? 42 : 105);
    doc.text(label, labelX, y);
    doc.setTextColor(15, 23, 42);
    doc.text(val, valX, y, { align: 'right' });
    y += 20;
  };

  drawSummaryRow('Taxable Subtotal', formatPdfCurrency(invoice.subtotal));
  if (invoice.igst > 0) {
    drawSummaryRow(`IGST (${invoice.gstRate}%)`, formatPdfCurrency(invoice.igst));
  } else {
    drawSummaryRow(`CGST (${invoice.gstRate / 2}%)`, formatPdfCurrency(invoice.cgst));
    drawSummaryRow(`SGST (${invoice.gstRate / 2}%)`, formatPdfCurrency(invoice.sgst));
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(labelX - 10, y - 8, pageWidth - margin, y - 8);
  y += 4;

  drawSummaryRow('Total Invoice Amount', formatPdfCurrency(invoice.totalAmount), true, true);
  drawSummaryRow('Amount Paid', formatPdfCurrency(invoice.paidAmount));
  drawSummaryRow('Outstanding Balance', formatPdfCurrency(invoice.outstandingAmount), true);

  // Footer Signature
  y += 50;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Declaration: Goods once sold will not be taken back. Subject to Madurai jurisdiction.', margin, y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`For ${companyName}`, pageWidth - margin, y, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Authorized Signatory', pageWidth - margin, y + 28, { align: 'right' });

  doc.save(`${invoice.invoiceNo}.pdf`);
}
