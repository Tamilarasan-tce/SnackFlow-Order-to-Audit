import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  Eye,
  IndianRupee,
  X,
  XCircle,
} from 'lucide-react';
import { ErpDataset } from '../hooks/useErpData';
import { Invoice, SalesOrder } from '../types/erp';
import {
  approveAndDispatchOrder,
  createSalesOrder,
  recordInvoicePayment,
  rejectSalesOrder,
} from '../services/erpService';
import {
  calculateGst,
  formatINR,
  formatNumber,
  todayISO,
} from '../utils/math';
import { downloadInvoicePdf } from '../utils/pdfInvoice';

interface SalesBillingViewProps {
  uid: string;
  data: ErpDataset;
  onNotify: (type: 'ok' | 'err', title: string, detail?: string) => void;
  onGoToProduction: () => void;
}

type SalesTab = 'orders' | 'invoices' | 'payments';

export function SalesBillingView({
  uid,
  data,
  onNotify,
  onGoToProduction,
}: SalesBillingViewProps) {
  const [activeTab, setActiveTab] = useState<SalesTab>('orders');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);

  // Order creation state
  const companyState = data.workspace?.companyState || 'Tamil Nadu';
  const [customerId, setCustomerId] = useState('');
  const [productId, setProductId] = useState('');
  const [orderNo, setOrderNo] = useState(
    `SO-${new Date().getFullYear()}-${String(data.salesOrders.length + 1).padStart(3, '0')}`
  );
  const [quantity, setQuantity] = useState('100');
  const [unitPrice, setUnitPrice] = useState('50');
  const [orderDate, setOrderDate] = useState(todayISO());
  const [orderNotes, setOrderNotes] = useState('');
  const [creatingOrder, setCreatingOrder] = useState(false);

  // Payment panel state
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'NEFT' | 'UPI' | 'Cash' | 'Cheque'>('NEFT');
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payNotes, setPayNotes] = useState('');
  const [recordingPay, setRecordingPay] = useState(false);

  useEffect(() => {
    if (!customerId && data.customers.length > 0) {
      setCustomerId(data.customers[0].id);
    }
  }, [data.customers, customerId]);

  useEffect(() => {
    if (!productId && data.products.length > 0) {
      setProductId(data.products[0].id);
      setUnitPrice(String(data.products[0].sellingPrice));
    }
  }, [data.products, productId]);

  useEffect(() => {
    setOrderNo(
      `SO-${new Date().getFullYear()}-${String(data.salesOrders.length + 1).padStart(3, '0')}`
    );
  }, [data.salesOrders.length]);

  const selectedCustomer = data.customers.find((c) => c.id === customerId);
  const selectedProduct = data.products.find((p) => p.id === productId);

  const orderPreview = useMemo(() => {
    if (!selectedCustomer || !selectedProduct) return null;
    const qty = Number(quantity) || 0;
    const price = Number(unitPrice) || 0;
    const gst = calculateGst(
      qty,
      price,
      selectedProduct.gstRate,
      companyState,
      selectedCustomer.state
    );
    const shortage = Math.max(0, qty - selectedProduct.currentStock);
    return { gst, shortage, available: selectedProduct.currentStock };
  }, [selectedCustomer, selectedProduct, quantity, unitPrice, companyState]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || !selectedProduct) {
      onNotify('err', 'Selection Required', 'Select both a customer and a product.');
      return;
    }
    const qty = Number(quantity);
    const price = Number(unitPrice);
    if (!orderNo.trim() || qty <= 0 || price < 0) {
      onNotify('err', 'Invalid Order', 'Enter valid order number, quantity, and unit price.');
      return;
    }

    setCreatingOrder(true);
    try {
      const res = await createSalesOrder(
        uid,
        selectedCustomer,
        selectedProduct,
        companyState,
        {
          orderNo,
          quantity: qty,
          unitPrice: price,
          orderDate,
          notes: orderNotes,
        }
      );
      if (res.shortageQty > 0) {
        onNotify(
          'err',
          `Insufficient Stock (${orderNo})`,
          `Shortage of ${res.shortageQty} ${selectedProduct.unit} (${selectedProduct.currentStock} available vs ${qty} requested).`
        );
      } else {
        onNotify(
          'ok',
          `Order ${orderNo} Created`,
          `Ready for Admin Approval & Dispatch.`
        );
      }
      setOrderNotes('');
    } catch (err) {
      onNotify(
        'err',
        'Order Creation Failed',
        err instanceof Error ? err.message : 'Failed to create order.'
      );
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleApproveOrder = async (order: SalesOrder) => {
    const cust = data.customers.find((c) => c.id === order.customerId);
    const prod = data.products.find((p) => p.id === order.productId);
    if (!cust || !prod) {
      onNotify('err', 'Missing Data', 'Linked customer or product not found.');
      return;
    }
    setBusyId(order.id);
    try {
      const res = await approveAndDispatchOrder(uid, order, cust, prod);
      if (!res.ok) {
        onNotify(
          'err',
          `Cannot Dispatch ${order.orderNo}`,
          `Insufficient stock of ${res.shortageQty} ${prod.unit} (${prod.currentStock} available vs ${order.quantity} ordered).`
        );
      } else {
        onNotify(
          'ok',
          `Order ${order.orderNo} Dispatched`,
          `Generated GST Invoice ${res.invoiceNo} and deducted finished stock.`
        );
      }
    } catch (err) {
      onNotify(
        'err',
        'Dispatch Failed',
        err instanceof Error ? err.message : 'Failed to approve order.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectOrder = async (order: SalesOrder) => {
    setBusyId(order.id);
    try {
      await rejectSalesOrder(order.id, 'Rejected by admin review');
      onNotify('ok', `Order ${order.orderNo} Rejected`, 'Status updated to rejected.');
    } catch (err) {
      onNotify(
        'err',
        'Rejection Failed',
        err instanceof Error ? err.message : 'Failed to reject order.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const openPaymentPanel = (inv: Invoice) => {
    setPayingInvoice(inv);
    setPayAmount(String(inv.outstandingAmount));
    setPayRef(`UTR${Date.now().toString().slice(-8)}`);
    setPayNotes('');
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice) return;
    setRecordingPay(true);
    try {
      const receiptNo = `RCPT-${new Date().getFullYear()}-${String(
        data.payments.length + 1
      ).padStart(3, '0')}`;
      await recordInvoicePayment(uid, payingInvoice, {
        receiptNo,
        amount: Number(payAmount),
        paymentMode: payMode,
        referenceNo: payRef || receiptNo,
        paymentDate: payDate,
        notes: payNotes,
      });
      onNotify(
        'ok',
        'Payment Recorded',
        `${formatINR(Number(payAmount))} applied to ${payingInvoice.invoiceNo}.`
      );
      setPayingInvoice(null);
    } catch (err) {
      onNotify(
        'err',
        'Payment Failed',
        err instanceof Error ? err.message : 'Failed to record payment.'
      );
    } finally {
      setRecordingPay(false);
    }
  };

  const previewCustomer = previewInvoice
    ? data.customers.find((c) => c.id === previewInvoice.customerId)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="erp-segmented">
        {(
          [
            ['orders', `Sales Orders (${data.salesOrders.length})`],
            ['invoices', `GST Invoices (${data.invoices.length})`],
            ['payments', `Payment Receipts (${data.payments.length})`],
          ] as [SalesTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`erp-segmented-btn ${
              activeTab === id ? 'erp-segmented-btn-active' : ''
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* SALES ORDERS TAB */}
      {activeTab === 'orders' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <form onSubmit={handleCreateOrder} className="erp-card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Create Sales Order
            </h2>

            <div className="space-y-3">
              <div>
                <label className="erp-label">Customer</label>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="erp-input bg-white"
                >
                  {data.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.state})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="erp-label">Product</label>
                <select
                  value={productId}
                  onChange={(e) => {
                    setProductId(e.target.value);
                    const p = data.products.find((pr) => pr.id === e.target.value);
                    if (p) setUnitPrice(String(p.sellingPrice));
                  }}
                  className="erp-input bg-white"
                >
                  {data.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — Avail: {formatNumber(p.currentStock)} {p.unit}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">Order No</label>
                  <input
                    type="text"
                    value={orderNo}
                    onChange={(e) => setOrderNo(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
                <div>
                  <label className="erp-label">Order Date</label>
                  <input
                    type="date"
                    value={orderDate}
                    onChange={(e) => setOrderDate(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">
                    Quantity ({selectedProduct?.unit || 'packets'})
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
                <div>
                  <label className="erp-label">Rate / Unit (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
              </div>
            </div>

            {orderPreview && (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Available Finished Stock</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {formatNumber(orderPreview.available)} {selectedProduct?.unit}
                  </span>
                </div>
                {orderPreview.shortage > 0 && (
                  <div className="flex items-center justify-between gap-2 text-rose-600 font-medium pt-1">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Short by {formatNumber(orderPreview.shortage)}{' '}
                        {selectedProduct?.unit}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={onGoToProduction}
                      className="text-blue-600 hover:underline whitespace-nowrap"
                    >
                      Produce →
                    </button>
                  </div>
                )}
                <div className="border-t border-slate-200 pt-2 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Subtotal</span>
                    <span className="font-mono-num text-slate-900">
                      {formatINR(orderPreview.gst.subtotal)}
                    </span>
                  </div>
                  {orderPreview.gst.isInterstate ? (
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        IGST ({orderPreview.gst.gstRate}% · Interstate)
                      </span>
                      <span className="font-mono-num text-slate-900">
                        {formatINR(orderPreview.gst.igst)}
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-600">
                          CGST ({orderPreview.gst.gstRate / 2}%)
                        </span>
                        <span className="font-mono-num text-slate-900">
                          {formatINR(orderPreview.gst.cgst)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">
                          SGST ({orderPreview.gst.gstRate / 2}%)
                        </span>
                        <span className="font-mono-num text-slate-900">
                          {formatINR(orderPreview.gst.sgst)}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between font-semibold text-slate-900 pt-1">
                    <span>Total Order Value</span>
                    <span className="font-mono-num">
                      {formatINR(orderPreview.gst.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={creatingOrder || !selectedCustomer || !selectedProduct}
              className="erp-btn-primary w-full py-2.5"
            >
              {creatingOrder ? 'Creating Order...' : 'Create Sales Order'}
            </button>
          </form>

          <div className="xl:col-span-2 erp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Sales Order Queue &amp; Admin Approval
              </h3>
            </div>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th className="pl-5">Order No</th>
                    <th>Customer &amp; State</th>
                    <th>Product</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Total (incl. GST)</th>
                    <th>Status</th>
                    <th className="text-right pr-5">Admin Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.salesOrders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="pl-5 font-mono-num text-xs font-medium text-slate-900">
                        {ord.orderNo}
                      </td>
                      <td>
                        <div className="font-medium text-slate-900">{ord.customerName}</div>
                        <div className="text-xs text-slate-500">
                          {ord.customerState} · {ord.igst > 0 ? 'IGST' : 'CGST+SGST'}
                        </div>
                      </td>
                      <td className="text-slate-700">{ord.productName}</td>
                      <td className="text-right font-mono-num text-slate-900">
                        {formatNumber(ord.quantity)}
                      </td>
                      <td className="text-right font-mono-num font-semibold text-slate-900">
                        {formatINR(ord.totalAmount)}
                      </td>
                      <td className="text-xs">
                        {ord.status === 'dispatched' && (
                          <span className="font-semibold text-emerald-600">Dispatched</span>
                        )}
                        {ord.status === 'pending' && (
                          <span className="font-semibold text-blue-600">Pending Approval</span>
                        )}
                        {ord.status === 'rejected' && (
                          <span className="font-medium text-slate-500">Rejected</span>
                        )}
                        {ord.status === 'insufficient_stock' && (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-rose-600">
                              Short by {ord.shortageQty} pkts
                            </div>
                            <button
                              type="button"
                              onClick={onGoToProduction}
                              className="text-[11px] font-semibold text-blue-600 hover:underline"
                            >
                              Produce stock →
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="text-right pr-5">
                        {(ord.status === 'pending' ||
                          ord.status === 'insufficient_stock') && (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyId === ord.id}
                              onClick={() => handleApproveOrder(ord)}
                              className="erp-btn-primary text-xs py-1.5 px-2.5"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>
                                {ord.status === 'insufficient_stock'
                                  ? 'Re-check & Dispatch'
                                  : 'Approve & Dispatch'}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === ord.id}
                              onClick={() => handleRejectOrder(ord)}
                              className="erp-btn-secondary text-xs py-1.5 px-2.5"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </div>
                        )}
                        {ord.status === 'dispatched' && (
                          <span className="text-xs text-slate-400">Invoiced</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {data.salesOrders.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-sm text-slate-400">
                        No sales orders created yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* GST INVOICES TAB */}
      {activeTab === 'invoices' && (
        <div className="space-y-6">
          {payingInvoice && (
            <form
              onSubmit={handleRecordPayment}
              className="erp-card border-blue-200 bg-blue-50/25 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Record Payment for {payingInvoice.invoiceNo} ({payingInvoice.customerName})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Total: {formatINR(payingInvoice.totalAmount)} · Outstanding:{' '}
                    <span className="font-mono-num font-semibold text-slate-900">
                      {formatINR(payingInvoice.outstandingAmount)}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayingInvoice(null)}
                  className="text-xs text-slate-500 hover:text-slate-900"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="erp-label">Amount Received (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max={payingInvoice.outstandingAmount}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
                <div>
                  <label className="erp-label">Payment Mode</label>
                  <select
                    value={payMode}
                    onChange={(e) =>
                      setPayMode(e.target.value as 'NEFT' | 'UPI' | 'Cash' | 'Cheque')
                    }
                    className="erp-input bg-white"
                  >
                    <option value="NEFT">NEFT</option>
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="erp-label">Transaction Reference</label>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
                <div>
                  <label className="erp-label">Payment Date</label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={recordingPay}
                  className="erp-btn-primary py-2 px-4"
                >
                  <IndianRupee className="w-4 h-4" />
                  <span>{recordingPay ? 'Saving...' : 'Confirm Payment Receipt'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="erp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                GST Tax Invoices ({data.invoices.length})
              </h2>
            </div>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th className="pl-5">Invoice No</th>
                    <th>Customer</th>
                    <th className="text-right">Subtotal</th>
                    <th className="text-right">CGST</th>
                    <th className="text-right">SGST</th>
                    <th className="text-right">IGST</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Paid</th>
                    <th className="text-right">Outstanding</th>
                    <th className="text-right pr-5">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.invoices.map((inv) => {
                    const cust = data.customers.find((c) => c.id === inv.customerId);
                    return (
                      <tr key={inv.id}>
                        <td className="pl-5">
                          <div className="font-mono-num text-xs font-medium text-slate-900">
                            {inv.invoiceNo}
                          </div>
                          <div className="text-xs text-slate-500">{inv.invoiceDate}</div>
                        </td>
                        <td>
                          <div className="font-medium text-slate-900">{inv.customerName}</div>
                          <div className="text-xs text-slate-500">{inv.customerState}</div>
                        </td>
                        <td className="text-right font-mono-num text-slate-700">
                          {formatINR(inv.subtotal)}
                        </td>
                        <td className="text-right font-mono-num text-slate-600">
                          {formatINR(inv.cgst)}
                        </td>
                        <td className="text-right font-mono-num text-slate-600">
                          {formatINR(inv.sgst)}
                        </td>
                        <td className="text-right font-mono-num text-slate-600">
                          {formatINR(inv.igst)}
                        </td>
                        <td className="text-right font-mono-num font-semibold text-slate-900">
                          {formatINR(inv.totalAmount)}
                        </td>
                        <td className="text-right font-mono-num font-medium text-emerald-600">
                          {formatINR(inv.paidAmount)}
                        </td>
                        <td className="text-right font-mono-num font-semibold text-amber-600">
                          {formatINR(inv.outstandingAmount)}
                        </td>
                        <td className="text-right pr-5">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewInvoice(inv)}
                              className="erp-btn-secondary text-xs py-1.5 px-2.5"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                downloadInvoicePdf(inv, data.workspace, cust)
                              }
                              className="erp-btn-secondary text-xs py-1.5 px-2.5"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </button>
                            {inv.outstandingAmount > 0 && (
                              <button
                                type="button"
                                onClick={() => openPaymentPanel(inv)}
                                className="erp-btn-primary text-xs py-1.5 px-2.5"
                              >
                                <IndianRupee className="w-3.5 h-3.5" />
                                <span>Pay</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {data.invoices.length === 0 && (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-sm text-slate-400">
                        No GST invoices generated yet. Approve and dispatch a sales order to generate an invoice.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PAYMENT RECEIPTS TAB */}
      {activeTab === 'payments' && (
        <div className="erp-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Payment Receipts ({data.payments.length})
            </h2>
          </div>
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th className="pl-5">Receipt No</th>
                  <th>Date</th>
                  <th>Invoice No</th>
                  <th>Customer</th>
                  <th>Mode &amp; Reference</th>
                  <th className="text-right pr-5">Amount Paid</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="pl-5 font-mono-num text-xs font-medium text-slate-900">
                      {pay.receiptNo}
                    </td>
                    <td className="font-mono-num text-xs text-slate-600">
                      {pay.paymentDate}
                    </td>
                    <td className="font-mono-num text-xs text-slate-700">
                      {pay.invoiceNo}
                    </td>
                    <td className="font-medium text-slate-900">{pay.customerName}</td>
                    <td className="text-xs text-slate-600">
                      {pay.paymentMode} · {pay.referenceNo}
                    </td>
                    <td className="text-right pr-5 font-mono-num font-semibold text-emerald-600">
                      {formatINR(pay.amount)}
                    </td>
                  </tr>
                ))}
                {data.payments.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                      No payment receipts recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* GST TAX INVOICE PREVIEW MODAL */}
      {previewInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Tax Invoice Preview · {previewInvoice.invoiceNo}
                </h3>
                <p className="text-xs text-slate-500">
                  Order Ref: {previewInvoice.orderNo} · Date: {previewInvoice.invoiceDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
                aria-label="Close invoice preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-200">
                <div>
                  <div className="text-xs font-medium text-slate-400">SUPPLIER</div>
                  <div className="font-semibold text-slate-900 mt-1">
                    {data.workspace?.companyName || 'Kaveri Traditional Snacks Pvt Ltd'}
                  </div>
                  <div className="text-xs text-slate-600">
                    GSTIN: {data.workspace?.companyGstin || '33AAACK9845M1Z8'} ·{' '}
                    {companyState}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-400">BILL TO</div>
                  <div className="font-semibold text-slate-900 mt-1">
                    {previewInvoice.customerName}
                  </div>
                  <div className="text-xs text-slate-600">
                    GSTIN: {previewInvoice.customerGstin} · {previewInvoice.customerState}
                  </div>
                  {previewCustomer?.address && (
                    <div className="text-xs text-slate-500 mt-0.5">
                      {previewCustomer.address}
                    </div>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-md overflow-hidden">
                <table className="erp-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th className="text-right">Qty</th>
                      <th className="text-right">Rate</th>
                      <th className="text-right">Taxable Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="font-medium text-slate-900">
                        {previewInvoice.productName}
                      </td>
                      <td className="text-right font-mono-num">
                        {formatNumber(previewInvoice.quantity)} pkts
                      </td>
                      <td className="text-right font-mono-num">
                        {formatINR(previewInvoice.unitPrice)}
                      </td>
                      <td className="text-right font-mono-num font-semibold text-slate-900">
                        {formatINR(previewInvoice.subtotal)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col items-end space-y-1.5 text-xs">
                <div className="w-64 flex justify-between text-slate-600">
                  <span>Taxable Subtotal</span>
                  <span className="font-mono-num">
                    {formatINR(previewInvoice.subtotal)}
                  </span>
                </div>
                {previewInvoice.igst > 0 ? (
                  <div className="w-64 flex justify-between text-slate-600">
                    <span>IGST ({previewInvoice.gstRate}%)</span>
                    <span className="font-mono-num">
                      {formatINR(previewInvoice.igst)}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="w-64 flex justify-between text-slate-600">
                      <span>CGST ({previewInvoice.gstRate / 2}%)</span>
                      <span className="font-mono-num">
                        {formatINR(previewInvoice.cgst)}
                      </span>
                    </div>
                    <div className="w-64 flex justify-between text-slate-600">
                      <span>SGST ({previewInvoice.gstRate / 2}%)</span>
                      <span className="font-mono-num">
                        {formatINR(previewInvoice.sgst)}
                      </span>
                    </div>
                  </>
                )}
                <div className="w-64 flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Total Invoice</span>
                  <span className="font-mono-num">
                    {formatINR(previewInvoice.totalAmount)}
                  </span>
                </div>
                <div className="w-64 flex justify-between text-emerald-600 font-medium">
                  <span>Amount Paid</span>
                  <span className="font-mono-num">
                    {formatINR(previewInvoice.paidAmount)}
                  </span>
                </div>
                <div className="w-64 flex justify-between font-semibold text-amber-600">
                  <span>Balance Outstanding</span>
                  <span className="font-mono-num">
                    {formatINR(previewInvoice.outstandingAmount)}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="erp-btn-secondary"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadInvoicePdf(previewInvoice, data.workspace, previewCustomer)
                }
                className="erp-btn-primary"
              >
                <Download className="w-4 h-4" />
                <span>Download Tax Invoice PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
