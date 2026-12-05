import React, { useMemo, useState } from 'react';
import { ShoppingBag, ArrowDownUp, Search } from 'lucide-react';
import { ErpDataset } from '../hooks/useErpData';
import { recordPurchase } from '../services/erpService';
import {
  addMoney,
  formatINR,
  formatNumber,
  multiplyMoney,
  todayISO,
} from '../utils/math';

interface InventoryViewProps {
  uid: string;
  data: ErpDataset;
  onNotify: (type: 'ok' | 'err', title: string, detail?: string) => void;
}

type InventoryTab = 'stock' | 'purchase' | 'ledger';

export function InventoryView({ uid, data, onNotify }: InventoryViewProps) {
  const [activeTab, setActiveTab] = useState<InventoryTab>('stock');
  const [ledgerFilter, setLedgerFilter] = useState<string>('all');
  const [ledgerSearch, setLedgerSearch] = useState('');

  // Purchase form state
  const [selectedMatId, setSelectedMatId] = useState(data.materials[0]?.id || '');
  const [refNo, setRefNo] = useState(
    `PUR-${new Date().getFullYear()}-${String(data.purchases.length + 1).padStart(3, '0')}`
  );
  const [supplierName, setSupplierName] = useState('Cauvery Agro Mills');
  const [quantity, setQuantity] = useState('60');
  const [unitPrice, setUnitPrice] = useState('45');
  const [purchaseDate, setPurchaseDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const activeMat =
    data.materials.find((m) => m.id === selectedMatId) || data.materials[0];

  const rawMaterials = data.materials.filter((m) => m.category === 'raw_material');
  const packagingItems = data.materials.filter((m) => m.category === 'packaging');

  const rawValuation = addMoney(
    ...rawMaterials.map((m) => multiplyMoney(m.currentStock, m.unitCost))
  );
  const packagingValuation = addMoney(
    ...packagingItems.map((m) => multiplyMoney(m.currentStock, m.unitCost))
  );
  const finishedValuation = addMoney(
    ...data.products.map((p) => multiplyMoney(p.currentStock, p.sellingPrice))
  );

  const filteredMovements = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    const sorted = [...data.stockMovements].sort((a, b) =>
      a.referenceNo.localeCompare(b.referenceNo)
    );
    return sorted.filter((m) => {
      const matchesType =
        ledgerFilter === 'all' ||
        m.itemCategory === ledgerFilter ||
        m.transactionType === ledgerFilter;
      const matchesSearch =
        !q ||
        m.itemName.toLowerCase().includes(q) ||
        m.referenceNo.toLowerCase().includes(q) ||
        m.remarks.toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [data.stockMovements, ledgerFilter, ledgerSearch]);

  const handlePurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMat) {
      onNotify('err', 'No Material Selected', 'Please add a material in Master Data first.');
      return;
    }
    const qty = Number(quantity);
    const price = Number(unitPrice);
    if (!refNo.trim() || !supplierName.trim() || qty <= 0 || price < 0) {
      onNotify('err', 'Invalid Input', 'Enter valid reference, supplier, quantity, and rate.');
      return;
    }

    setSaving(true);
    try {
      await recordPurchase(uid, activeMat, {
        referenceNo: refNo,
        supplierName,
        quantity: qty,
        unitPrice: price,
        purchaseDate,
        notes,
      });
      onNotify(
        'ok',
        `Purchase ${refNo} Recorded`,
        `+${qty} ${activeMat.unit} of ${activeMat.name} added to stock.`
      );
      setRefNo(
        `PUR-${new Date().getFullYear()}-${String(data.purchases.length + 2).padStart(3, '0')}`
      );
      setNotes('');
    } catch (err) {
      onNotify(
        'err',
        'Purchase Failed',
        err instanceof Error ? err.message : 'Failed to record purchase.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="erp-segmented">
        {(
          [
            ['stock', 'Current Stock Balances'],
            ['purchase', 'Record Material Purchase'],
            ['ledger', `Stock Movement Ledger (${data.stockMovements.length})`],
          ] as [InventoryTab, string][]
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

      {activeTab === 'stock' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-lg border border-sky-200/80 bg-sky-50/50 p-4">
              <div className="text-xs font-medium text-sky-800">Raw Materials Valuation</div>
              <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
                {formatINR(rawValuation)}
              </div>
            </div>
            <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/50 p-4">
              <div className="text-xs font-medium text-indigo-800">Packaging Stock Valuation</div>
              <div className="text-xl font-bold font-mono-num text-slate-900 mt-1">
                {formatINR(packagingValuation)}
              </div>
            </div>
            <div className="rounded-lg border border-blue-200/80 bg-blue-50/60 p-4">
              <div className="text-xs font-medium text-blue-800">Finished Goods Retail Value</div>
              <div className="text-xl font-bold font-mono-num text-blue-700 mt-1">
                {formatINR(finishedValuation)}
              </div>
            </div>
          </div>

          <div className="erp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Raw Material Stock</h2>
            </div>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th className="pl-5">Code</th>
                    <th>Material</th>
                    <th className="text-right">Opening</th>
                    <th className="text-right">Current Balance</th>
                    <th className="text-right">Unit Cost</th>
                    <th className="text-right pr-5">Stock Value</th>
                  </tr>
                </thead>
                <tbody>
                  {rawMaterials.map((m) => (
                    <tr key={m.id}>
                      <td className="pl-5 font-mono-num text-xs text-slate-600">{m.code}</td>
                      <td className="font-medium text-slate-900">{m.name}</td>
                      <td className="text-right font-mono-num text-slate-600">
                        {formatNumber(m.openingStock)} {m.unit}
                      </td>
                      <td className="text-right font-mono-num font-semibold text-slate-900">
                        {formatNumber(m.currentStock)} {m.unit}
                      </td>
                      <td className="text-right font-mono-num text-slate-600">
                        {formatINR(m.unitCost)}/{m.unit}
                      </td>
                      <td className="text-right pr-5 font-mono-num font-medium text-slate-900">
                        {formatINR(multiplyMoney(m.currentStock, m.unitCost))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="erp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Packaging Stock</h2>
            </div>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th className="pl-5">Code</th>
                    <th>Packaging Item</th>
                    <th className="text-right">Opening</th>
                    <th className="text-right">Current Balance</th>
                    <th className="text-right">Unit Cost</th>
                    <th className="text-right pr-5">Stock Value</th>
                  </tr>
                </thead>
                <tbody>
                  {packagingItems.map((m) => (
                    <tr key={m.id}>
                      <td className="pl-5 font-mono-num text-xs text-slate-600">{m.code}</td>
                      <td className="font-medium text-slate-900">{m.name}</td>
                      <td className="text-right font-mono-num text-slate-600">
                        {formatNumber(m.openingStock)} {m.unit}
                      </td>
                      <td className="text-right font-mono-num font-semibold text-slate-900">
                        {formatNumber(m.currentStock)} {m.unit}
                      </td>
                      <td className="text-right font-mono-num text-slate-600">
                        {formatINR(m.unitCost)}/{m.unit}
                      </td>
                      <td className="text-right pr-5 font-mono-num font-medium text-slate-900">
                        {formatINR(multiplyMoney(m.currentStock, m.unitCost))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="erp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Finished Goods Stock</h2>
            </div>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th className="pl-5">SKU</th>
                    <th>Product</th>
                    <th className="text-right">Opening</th>
                    <th className="text-right">Available Stock</th>
                    <th className="text-right">Selling Price</th>
                    <th className="text-right pr-5">Retail Value</th>
                  </tr>
                </thead>
                <tbody>
                  {data.products.map((p) => (
                    <tr key={p.id}>
                      <td className="pl-5 font-mono-num text-xs text-slate-600">{p.sku}</td>
                      <td className="font-medium text-slate-900">{p.name}</td>
                      <td className="text-right font-mono-num text-slate-600">
                        {formatNumber(p.openingStock)} {p.unit}
                      </td>
                      <td className="text-right font-mono-num font-semibold text-slate-900">
                        {formatNumber(p.currentStock)} {p.unit}
                      </td>
                      <td className="text-right font-mono-num text-slate-600">
                        {formatINR(p.sellingPrice)}
                      </td>
                      <td className="text-right pr-5 font-mono-num font-medium text-slate-900">
                        {formatINR(multiplyMoney(p.currentStock, p.sellingPrice))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'purchase' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <form onSubmit={handlePurchaseSubmit} className="erp-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Record Material Purchase
              </h2>
            </div>

            <div className="space-y-3">
              <div>
                <label className="erp-label">Material / Packaging Item</label>
                <select
                  value={activeMat?.id || ''}
                  onChange={(e) => {
                    setSelectedMatId(e.target.value);
                    const found = data.materials.find((m) => m.id === e.target.value);
                    if (found) setUnitPrice(String(found.unitCost));
                  }}
                  className="erp-input bg-white"
                >
                  {data.materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.unit}) — Stock: {formatNumber(m.currentStock)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">Purchase Ref No</label>
                  <input
                    type="text"
                    value={refNo}
                    onChange={(e) => setRefNo(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
                <div>
                  <label className="erp-label">Date</label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="erp-label">Supplier Name</label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  className="erp-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">
                    Quantity ({activeMat?.unit || 'units'})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
                <div>
                  <label className="erp-label">
                    Rate per {activeMat?.unit || 'unit'} (INR)
                  </label>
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
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between text-xs">
                <span className="text-slate-600">Total Purchase Value</span>
                <span className="font-mono-num font-semibold text-slate-900 text-sm">
                  {formatINR(
                    multiplyMoney(Number(quantity) || 0, Number(unitPrice) || 0)
                  )}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || !activeMat}
              className="erp-btn-primary w-full py-2.5"
            >
              {saving ? 'Recording...' : 'Post Purchase & Update Stock'}
            </button>
          </form>

          <div className="xl:col-span-2 erp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Purchase Register ({data.purchases.length})
              </h3>
            </div>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th className="pl-5">Ref No</th>
                    <th>Date</th>
                    <th>Material</th>
                    <th>Supplier</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Rate</th>
                    <th className="text-right pr-5">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.purchases.map((pur) => (
                    <tr key={pur.id}>
                      <td className="pl-5 font-mono-num text-xs font-medium text-slate-900">
                        {pur.referenceNo}
                      </td>
                      <td className="font-mono-num text-xs text-slate-600">
                        {pur.purchaseDate}
                      </td>
                      <td className="font-medium text-slate-900">{pur.materialName}</td>
                      <td className="text-slate-600">{pur.supplierName}</td>
                      <td className="text-right font-mono-num text-slate-900">
                        {formatNumber(pur.quantity)} {pur.unit}
                      </td>
                      <td className="text-right font-mono-num text-slate-600">
                        {formatINR(pur.unitPrice)}
                      </td>
                      <td className="text-right pr-5 font-mono-num font-semibold text-slate-900">
                        {formatINR(pur.totalAmount)}
                      </td>
                    </tr>
                  ))}
                  {data.purchases.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-sm text-slate-400">
                        No purchases recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'ledger' && (
        <div className="erp-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ArrowDownUp className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Stock Movement Audit Ledger ({filteredMovements.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  placeholder="Search reference or item..."
                  className="erp-input pl-8 py-1.5 text-xs w-48"
                />
              </div>

              <select
                value={ledgerFilter}
                onChange={(e) => setLedgerFilter(e.target.value)}
                className="erp-input py-1.5 text-xs bg-white w-auto"
              >
                <option value="all">All Categories &amp; Transactions</option>
                <option value="raw_material">Raw Materials</option>
                <option value="packaging">Packaging</option>
                <option value="finished_good">Finished Goods</option>
                <option value="purchase">Purchases Only</option>
                <option value="production_consume">Production Issued</option>
                <option value="wastage">Wastage</option>
                <option value="production_output">Production Output</option>
                <option value="sales_dispatch">Sales Dispatch</option>
              </select>
            </div>
          </div>
          <div className="erp-table-wrap">
            <table className="erp-table">
              <thead>
                <tr>
                  <th className="pl-5">Reference</th>
                  <th>Type</th>
                  <th>Item</th>
                  <th className="text-right">Qty Change</th>
                  <th className="text-right">Balance After</th>
                  <th className="pr-5">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {filteredMovements.map((mov) => (
                  <tr key={mov.id}>
                    <td className="pl-5 font-mono-num text-xs font-medium text-slate-900">
                      {mov.referenceNo}
                    </td>
                    <td className="text-xs text-slate-600 capitalize">
                      {mov.transactionType.replace('_', ' ')}
                    </td>
                    <td className="font-medium text-slate-900">{mov.itemName}</td>
                    <td
                      className={`text-right font-mono-num font-semibold ${
                        mov.quantityChange >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {mov.quantityChange > 0 ? '+' : ''}
                      {formatNumber(mov.quantityChange)} {mov.unit}
                    </td>
                    <td className="text-right font-mono-num text-slate-900">
                      {formatNumber(mov.balanceAfter)} {mov.unit}
                    </td>
                    <td className="pr-5 text-xs text-slate-600">{mov.remarks}</td>
                  </tr>
                ))}
                {filteredMovements.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                      No stock movements found for this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
