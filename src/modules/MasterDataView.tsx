import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2, Edit2, Search } from 'lucide-react';
import { ErpDataset } from '../hooks/useErpData';
import { BomItem, Material, Product } from '../types/erp';
import {
  createCustomer,
  createMaterial,
  createProduct,
  saveBom,
  updateMaterial,
  updateProduct,
} from '../services/erpService';
import { formatINR, formatNumber } from '../utils/math';

interface MasterDataViewProps {
  uid: string;
  data: ErpDataset;
  onNotify: (type: 'ok' | 'err', title: string, detail?: string) => void;
}

type MasterTab = 'products' | 'materials' | 'customers' | 'bom';

const INDIAN_STATES = [
  'Tamil Nadu',
  'Karnataka',
  'Kerala',
  'Andhra Pradesh',
  'Telangana',
  'Maharashtra',
  'Delhi',
  'Gujarat',
];

export function MasterDataView({ uid, data, onNotify }: MasterDataViewProps) {
  const [activeTab, setActiveTab] = useState<MasterTab>('products');
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Product form state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [pSku, setPSku] = useState('');
  const [pName, setPName] = useState('');
  const [pUnit, setPUnit] = useState<'packets' | 'boxes' | 'kg'>('packets');
  const [pWeight, setPWeight] = useState('200');
  const [pPrice, setPPrice] = useState('50');
  const [pGst, setPGst] = useState('5');
  const [pOpening, setPOpening] = useState('0');

  // Material form state
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null);
  const [mCode, setMCode] = useState('');
  const [mName, setMName] = useState('');
  const [mCategory, setMCategory] = useState<'raw_material' | 'packaging'>('raw_material');
  const [mUnit, setMUnit] = useState<'kg' | 'litres' | 'pcs'>('kg');
  const [mCost, setMCost] = useState('45');
  const [mOpening, setMOpening] = useState('0');
  const [mReorder, setMReorder] = useState('20');

  // Customer form state
  const [cCode, setCCode] = useState('');
  const [cName, setCName] = useState('');
  const [cType, setCType] = useState<'Retailer' | 'Distributor'>('Retailer');
  const [cState, setCState] = useState('Tamil Nadu');
  const [cGstin, setCGstin] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cAddress, setCAddress] = useState('');

  // BOM editor state
  const [bomProductId, setBomProductId] = useState('');
  const [bomExpectedOutput, setBomExpectedOutput] = useState('200');
  const [bomItems, setBomItems] = useState<BomItem[]>([]);

  useEffect(() => {
    if (!bomProductId && data.products.length > 0) {
      setBomProductId(data.products[0].id);
    }
  }, [data.products, bomProductId]);

  useEffect(() => {
    if (!bomProductId) return;
    const existing = data.boms.find((b) => b.productId === bomProductId);
    if (existing) {
      setBomExpectedOutput(String(existing.expectedOutput));
      setBomItems(existing.items);
    } else {
      setBomExpectedOutput('200');
      setBomItems([]);
    }
  }, [bomProductId, data.boms]);

  const resetProductForm = () => {
    setEditingProductId(null);
    setPSku('');
    setPName('');
    setPUnit('packets');
    setPWeight('200');
    setPPrice('50');
    setPGst('5');
    setPOpening('0');
  };

  const startEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setPSku(p.sku);
    setPName(p.name);
    setPUnit(p.unit);
    setPWeight(String(p.weightGrams));
    setPPrice(String(p.sellingPrice));
    setPGst(String(p.gstRate));
    setPOpening(String(p.openingStock));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || (!editingProductId && !pSku.trim())) {
      onNotify('err', 'Validation Error', 'SKU and Product Name are required.');
      return;
    }
    setSaving(true);
    try {
      if (editingProductId) {
        await updateProduct(editingProductId, {
          name: pName,
          unit: pUnit,
          weightGrams: Number(pWeight),
          sellingPrice: Number(pPrice),
          gstRate: Number(pGst),
        });
        onNotify('ok', 'Product Updated', `Saved changes to "${pName}".`);
      } else {
        await createProduct(uid, {
          sku: pSku,
          name: pName,
          unit: pUnit,
          weightGrams: Number(pWeight),
          sellingPrice: Number(pPrice),
          gstRate: Number(pGst),
          openingStock: Number(pOpening),
        });
        onNotify('ok', 'Product Added', `"${pName}" added to finished goods catalog.`);
      }
      resetProductForm();
    } catch (err) {
      onNotify('err', 'Save Failed', err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const resetMaterialForm = () => {
    setEditingMaterialId(null);
    setMCode('');
    setMName('');
    setMCategory('raw_material');
    setMUnit('kg');
    setMCost('45');
    setMOpening('0');
    setMReorder('20');
  };

  const startEditMaterial = (m: Material) => {
    setEditingMaterialId(m.id);
    setMCode(m.code);
    setMName(m.name);
    setMCategory(m.category);
    setMUnit(m.unit);
    setMCost(String(m.unitCost));
    setMOpening(String(m.openingStock));
    setMReorder(String(m.reorderLevel));
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mName.trim() || (!editingMaterialId && !mCode.trim())) {
      onNotify('err', 'Validation Error', 'Material Code and Name are required.');
      return;
    }
    setSaving(true);
    try {
      if (editingMaterialId) {
        await updateMaterial(editingMaterialId, {
          name: mName,
          category: mCategory,
          unit: mUnit,
          unitCost: Number(mCost),
          reorderLevel: Number(mReorder),
        });
        onNotify('ok', 'Material Updated', `Saved changes to "${mName}".`);
      } else {
        await createMaterial(uid, {
          code: mCode,
          name: mName,
          category: mCategory,
          unit: mUnit,
          unitCost: Number(mCost),
          openingStock: Number(mOpening),
          reorderLevel: Number(mReorder),
        });
        onNotify('ok', 'Material Added', `"${mName}" added to inventory master.`);
      }
      resetMaterialForm();
    } catch (err) {
      onNotify('err', 'Save Failed', err instanceof Error ? err.message : 'Failed to save material.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cCode.trim() || !cName.trim() || !cGstin.trim() || !cPhone.trim() || !cAddress.trim()) {
      onNotify('err', 'Validation Error', 'All customer fields including GSTIN and State are required.');
      return;
    }
    setSaving(true);
    try {
      await createCustomer(uid, {
        code: cCode,
        name: cName,
        customerType: cType,
        state: cState,
        gstin: cGstin,
        phone: cPhone,
        address: cAddress,
      });
      onNotify('ok', 'Customer Added', `"${cName}" (${cState}) added to customer directory.`);
      setCCode('');
      setCName('');
      setCGstin('');
      setCPhone('');
      setCAddress('');
    } catch (err) {
      onNotify('err', 'Save Failed', err instanceof Error ? err.message : 'Failed to add customer.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddBomRow = () => {
    if (data.materials.length === 0) return;
    const unused =
      data.materials.find((m) => !bomItems.some((bi) => bi.materialId === m.id)) ||
      data.materials[0];
    setBomItems((prev) => [
      ...prev,
      {
        materialId: unused.id,
        materialName: unused.name,
        category: unused.category,
        unit: unused.unit,
        standardQty: 1,
      },
    ]);
  };

  const handleSaveBom = async (e: React.FormEvent) => {
    e.preventDefault();
    const prod = data.products.find((p) => p.id === bomProductId);
    if (!prod) {
      onNotify('err', 'Select Product', 'Select a product before saving its BOM.');
      return;
    }
    if (bomItems.length === 0) {
      onNotify('err', 'Empty BOM', 'Add at least one material line to the Bill of Materials.');
      return;
    }
    if (Number(bomExpectedOutput) <= 0) {
      onNotify('err', 'Invalid Output', 'Expected output must be greater than zero.');
      return;
    }
    setSaving(true);
    try {
      const existingBom = data.boms.find((b) => b.productId === prod.id);
      await saveBom(uid, existingBom ? existingBom.id : null, {
        productId: prod.id,
        productName: prod.name,
        expectedOutput: Number(bomExpectedOutput),
        items: bomItems,
      });
      onNotify('ok', 'BOM Saved', `Bill of Materials updated for ${prod.name}.`);
    } catch (err) {
      onNotify('err', 'BOM Save Failed', err instanceof Error ? err.message : 'Failed to save BOM.');
    } finally {
      setSaving(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredProducts = data.products.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
  );
  const filteredMaterials = data.materials.filter(
    (m) => !q || m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q)
  );
  const filteredCustomers = data.customers.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.state.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="erp-segmented">
          {(
            [
              ['products', `Products (${data.products.length})`],
              ['materials', `Raw Materials (${data.materials.length})`],
              ['customers', `Customers (${data.customers.length})`],
              ['bom', 'BOM Configuration'],
            ] as [MasterTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveTab(id);
                setSearchQuery('');
              }}
              className={`erp-segmented-btn ${
                activeTab === id ? 'erp-segmented-btn-active' : ''
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab !== 'bom' && (
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              className="erp-input pl-8 py-1.5 text-xs w-56"
            />
          </div>
        )}
      </div>

      {/* PRODUCTS TAB */}
      {activeTab === 'products' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <div className="xl:col-span-2 erp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-blue-50/35">
              <h2 className="text-sm font-semibold text-slate-900">
                Finished Goods Catalog ({filteredProducts.length})
              </h2>
            </div>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th className="pl-5">SKU</th>
                    <th>Product Name</th>
                    <th className="text-right">Weight</th>
                    <th className="text-right">Selling Price</th>
                    <th className="text-right">GST</th>
                    <th className="text-right">Stock</th>
                    <th className="text-right pr-5">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => (
                    <tr key={p.id}>
                      <td className="pl-5 font-mono-num text-xs text-slate-600">{p.sku}</td>
                      <td className="font-medium text-slate-900">{p.name}</td>
                      <td className="text-right font-mono-num text-slate-600">
                        {p.weightGrams} g
                      </td>
                      <td className="text-right font-mono-num text-slate-900">
                        {formatINR(p.sellingPrice)}
                      </td>
                      <td className="text-right font-mono-num text-slate-600">{p.gstRate}%</td>
                      <td className="text-right font-mono-num font-semibold text-slate-900">
                        {formatNumber(p.currentStock)} {p.unit}
                      </td>
                      <td className="text-right pr-5">
                        <button
                          type="button"
                          onClick={() => startEditProduct(p)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredProducts.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-sm text-slate-400">
                        No products match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <form onSubmit={handleSaveProduct} className="erp-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingProductId ? 'Edit Product' : 'Add Product'}
              </h3>
              {editingProductId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-xs text-slate-500 hover:text-slate-900"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="erp-label">SKU Code</label>
                <input
                  type="text"
                  value={pSku}
                  disabled={Boolean(editingProductId)}
                  onChange={(e) => setPSku(e.target.value)}
                  placeholder="e.g. MRK-200G"
                  className="erp-input font-mono-num"
                />
              </div>
              <div>
                <label className="erp-label">Product Name</label>
                <input
                  type="text"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="e.g. Murukku 200g"
                  className="erp-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">Unit</label>
                  <select
                    value={pUnit}
                    onChange={(e) => setPUnit(e.target.value as 'packets' | 'boxes' | 'kg')}
                    className="erp-input bg-white"
                  >
                    <option value="packets">packets</option>
                    <option value="boxes">boxes</option>
                    <option value="kg">kg</option>
                  </select>
                </div>
                <div>
                  <label className="erp-label">Pack Weight (g)</label>
                  <input
                    type="number"
                    min="1"
                    value={pWeight}
                    onChange={(e) => setPWeight(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">Selling Price (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
                <div>
                  <label className="erp-label">GST Rate (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="28"
                    value={pGst}
                    onChange={(e) => setPGst(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
              </div>
              {!editingProductId && (
                <div>
                  <label className="erp-label">Opening Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={pOpening}
                    onChange={(e) => setPOpening(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
              )}
            </div>

            <button type="submit" disabled={saving} className="erp-btn-primary w-full py-2.5">
              {saving ? 'Saving...' : editingProductId ? 'Update Product' : 'Add Product'}
            </button>
          </form>
        </div>
      )}

      {/* MATERIALS TAB */}
      {activeTab === 'materials' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <div className="xl:col-span-2 erp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-teal-50/35">
              <h2 className="text-sm font-semibold text-slate-900">
                Raw Materials &amp; Packaging Items ({filteredMaterials.length})
              </h2>
            </div>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th className="pl-5">Code</th>
                    <th>Material Name</th>
                    <th>Category</th>
                    <th className="text-right">Unit Cost</th>
                    <th className="text-right">Current Stock</th>
                    <th className="text-right pr-5">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMaterials.map((m) => (
                    <tr key={m.id}>
                      <td className="pl-5 font-mono-num text-xs text-slate-600">{m.code}</td>
                      <td className="font-medium text-slate-900">{m.name}</td>
                      <td className="text-slate-600">
                        {m.category === 'raw_material' ? 'Raw Material' : 'Packaging'}
                      </td>
                      <td className="text-right font-mono-num text-slate-900">
                        {formatINR(m.unitCost)}/{m.unit}
                      </td>
                      <td className="text-right font-mono-num font-semibold text-slate-900">
                        {formatNumber(m.currentStock)} {m.unit}
                      </td>
                      <td className="text-right pr-5">
                        <button
                          type="button"
                          onClick={() => startEditMaterial(m)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredMaterials.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                        No materials match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <form onSubmit={handleSaveMaterial} className="erp-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                {editingMaterialId ? 'Edit Material' : 'Add Material'}
              </h3>
              {editingMaterialId && (
                <button
                  type="button"
                  onClick={resetMaterialForm}
                  className="text-xs text-slate-500 hover:text-slate-900"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="erp-label">Material Code</label>
                <input
                  type="text"
                  value={mCode}
                  disabled={Boolean(editingMaterialId)}
                  onChange={(e) => setMCode(e.target.value)}
                  placeholder="e.g. RM-FLOUR"
                  className="erp-input font-mono-num"
                />
              </div>
              <div>
                <label className="erp-label">Material Name</label>
                <input
                  type="text"
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  placeholder="e.g. Flour"
                  className="erp-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">Category</label>
                  <select
                    value={mCategory}
                    onChange={(e) =>
                      setMCategory(e.target.value as 'raw_material' | 'packaging')
                    }
                    className="erp-input bg-white"
                  >
                    <option value="raw_material">Raw Material</option>
                    <option value="packaging">Packaging</option>
                  </select>
                </div>
                <div>
                  <label className="erp-label">Unit</label>
                  <select
                    value={mUnit}
                    onChange={(e) => setMUnit(e.target.value as 'kg' | 'litres' | 'pcs')}
                    className="erp-input bg-white"
                  >
                    <option value="kg">kg</option>
                    <option value="litres">litres</option>
                    <option value="pcs">pcs</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">Unit Cost (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={mCost}
                    onChange={(e) => setMCost(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
                <div>
                  <label className="erp-label">Reorder Level</label>
                  <input
                    type="number"
                    min="0"
                    value={mReorder}
                    onChange={(e) => setMReorder(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
              </div>
              {!editingMaterialId && (
                <div>
                  <label className="erp-label">Opening Stock</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={mOpening}
                    onChange={(e) => setMOpening(e.target.value)}
                    className="erp-input font-mono-num"
                  />
                </div>
              )}
            </div>

            <button type="submit" disabled={saving} className="erp-btn-primary w-full py-2.5">
              {saving ? 'Saving...' : editingMaterialId ? 'Update Material' : 'Add Material'}
            </button>
          </form>
        </div>
      )}

      {/* CUSTOMERS TAB */}
      {activeTab === 'customers' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <div className="xl:col-span-2 erp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-indigo-50/35">
              <h2 className="text-sm font-semibold text-slate-900">
                Customer Directory ({filteredCustomers.length})
              </h2>
              <p className="text-xs text-slate-500">
                State determines Intra-State (CGST + SGST) vs Inter-State (IGST) billing
              </p>
            </div>
            <div className="erp-table-wrap">
              <table className="erp-table">
                <thead>
                  <tr>
                    <th className="pl-5">Code</th>
                    <th>Customer Name</th>
                    <th>Type</th>
                    <th>State</th>
                    <th>GSTIN</th>
                    <th className="pr-5">Tax Rule</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.map((c) => {
                    const isIntra =
                      (data.workspace?.companyState || 'Tamil Nadu').toLowerCase() ===
                      c.state.toLowerCase();
                    return (
                      <tr key={c.id}>
                        <td className="pl-5 font-mono-num text-xs text-slate-600">{c.code}</td>
                        <td className="font-medium text-slate-900">{c.name}</td>
                        <td className="text-slate-600">{c.customerType}</td>
                        <td className="text-slate-900">{c.state}</td>
                        <td className="font-mono-num text-xs text-slate-600">{c.gstin}</td>
                        <td
                          className={`pr-5 text-xs font-semibold ${
                            isIntra ? 'text-emerald-600' : 'text-indigo-600'
                          }`}
                        >
                          {isIntra ? 'CGST + SGST' : 'IGST (Interstate)'}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredCustomers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                        No customers match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <form onSubmit={handleCreateCustomer} className="erp-card p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Add Customer</h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">Customer Code</label>
                  <input
                    type="text"
                    value={cCode}
                    onChange={(e) => setCCode(e.target.value)}
                    placeholder="CUST-003"
                    className="erp-input font-mono-num"
                  />
                </div>
                <div>
                  <label className="erp-label">Type</label>
                  <select
                    value={cType}
                    onChange={(e) => setCType(e.target.value as 'Retailer' | 'Distributor')}
                    className="erp-input bg-white"
                  >
                    <option value="Retailer">Retailer</option>
                    <option value="Distributor">Distributor</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="erp-label">Business Name</label>
                <input
                  type="text"
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="e.g. Retailer C"
                  className="erp-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="erp-label">State</label>
                  <select
                    value={cState}
                    onChange={(e) => setCState(e.target.value)}
                    className="erp-input bg-white"
                  >
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="erp-label">GSTIN</label>
                  <input
                    type="text"
                    value={cGstin}
                    onChange={(e) => setCGstin(e.target.value)}
                    placeholder="33AAACC1234D1Z1"
                    className="erp-input font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="erp-label">Phone</label>
                <input
                  type="text"
                  value={cPhone}
                  onChange={(e) => setCPhone(e.target.value)}
                  placeholder="+91 98400 00000"
                  className="erp-input"
                />
              </div>
              <div>
                <label className="erp-label">Billing Address</label>
                <input
                  type="text"
                  value={cAddress}
                  onChange={(e) => setCAddress(e.target.value)}
                  placeholder="Street, City, State, PIN"
                  className="erp-input"
                />
              </div>
            </div>
            <button type="submit" disabled={saving} className="erp-btn-primary w-full py-2.5">
              {saving ? 'Saving...' : 'Add Customer'}
            </button>
          </form>
        </div>
      )}

      {/* BOM CONFIGURATION TAB */}
      {activeTab === 'bom' && (
        <form onSubmit={handleSaveBom} className="erp-card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 max-w-xl">
              <div>
                <label className="erp-label">Select Product</label>
                <select
                  value={bomProductId}
                  onChange={(e) => setBomProductId(e.target.value)}
                  className="erp-input bg-white"
                >
                  {data.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="erp-label">Expected Batch Output (packets)</label>
                <input
                  type="number"
                  min="1"
                  value={bomExpectedOutput}
                  onChange={(e) => setBomExpectedOutput(e.target.value)}
                  className="erp-input font-mono-num"
                />
              </div>
            </div>

            <button type="button" onClick={handleAddBomRow} className="erp-btn-secondary">
              <Plus className="w-3.5 h-3.5" />
              <span>Add Material Line</span>
            </button>
          </div>

          <div className="erp-table-wrap border border-slate-200 rounded-md">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Category</th>
                  <th>Unit</th>
                  <th className="text-right">Standard Qty / Batch</th>
                  <th className="text-right">Remove</th>
                </tr>
              </thead>
              <tbody>
                {bomItems.map((item, idx) => (
                  <tr key={`${item.materialId}_${idx}`}>
                    <td>
                      <select
                        value={item.materialId}
                        onChange={(e) => {
                          const mat = data.materials.find((m) => m.id === e.target.value);
                          if (!mat) return;
                          setBomItems((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    materialId: mat.id,
                                    materialName: mat.name,
                                    category: mat.category,
                                    unit: mat.unit,
                                  }
                                : row
                            )
                          );
                        }}
                        className="erp-input py-1.5 bg-white w-auto min-w-[200px]"
                      >
                        {data.materials.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="text-slate-600">
                      {item.category === 'raw_material' ? 'Raw Material' : 'Packaging'}
                    </td>
                    <td className="text-slate-600">{item.unit}</td>
                    <td className="text-right">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={item.standardQty}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setBomItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, standardQty: val } : row
                            )
                          );
                        }}
                        className="erp-input py-1.5 w-28 text-right font-mono-num inline-block"
                      />
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setBomItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                        aria-label="Remove BOM item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {bomItems.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-slate-400">
                      No materials configured in this BOM. Click &quot;Add Material Line&quot; above.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving || bomItems.length === 0}
              className="erp-btn-primary py-2 px-5"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving BOM...' : 'Save BOM Configuration'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
