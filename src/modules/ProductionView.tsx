import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Factory,
  Sparkles,
} from 'lucide-react';
import { ErpDataset } from '../hooks/useErpData';
import { Material } from '../types/erp';
import { recordProductionRun } from '../services/erpService';
import {
  addMoney,
  calcVariancePct,
  formatINR,
  formatNumber,
  multiplyMoney,
  roundMoney,
  roundQty,
  todayISO,
} from '../utils/math';

interface ProductionViewProps {
  uid: string;
  data: ErpDataset;
  onNotify: (type: 'ok' | 'err', title: string, detail?: string) => void;
}

export function ProductionView({ uid, data, onNotify }: ProductionViewProps) {
  const [selectedProductId, setSelectedProductId] = useState('');
  const [batchNo, setBatchNo] = useState(
    `BATCH-${new Date().getFullYear()}-${String(data.productionRuns.length + 1).padStart(3, '0')}`
  );
  const [runDate, setRunDate] = useState(todayISO());
  const [plannedOutput, setPlannedOutput] = useState('200');
  const [actualGoodOutput, setActualGoodOutput] = useState('200');
  const [damagedPouches, setDamagedPouches] = useState('0');
  const [cartonsUsed, setCartonsUsed] = useState('10');
  const [labourCost, setLabourCost] = useState('1200');
  const [gasPowerCost, setGasPowerCost] = useState('600');
  const [notes, setNotes] = useState('');
  const [actualQtyInputs, setActualQtyInputs] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);

  const materialsMap = useMemo(() => {
    const map: Record<string, Material> = {};
    data.materials.forEach((m) => {
      map[m.id] = m;
    });
    return map;
  }, [data.materials]);

  useEffect(() => {
    if (!selectedProductId && data.products.length > 0) {
      setSelectedProductId(data.products[0].id);
    }
  }, [data.products, selectedProductId]);

  useEffect(() => {
    setBatchNo(
      `BATCH-${new Date().getFullYear()}-${String(data.productionRuns.length + 1).padStart(3, '0')}`
    );
  }, [data.productionRuns.length]);

  const selectedProduct = data.products.find((p) => p.id === selectedProductId);
  const selectedBom = data.boms.find((b) => b.productId === selectedProductId);

  useEffect(() => {
    if (!selectedBom) return;
    const scale = (Number(plannedOutput) || selectedBom.expectedOutput) / selectedBom.expectedOutput;
    const defaults: Record<string, string> = {};
    selectedBom.items.forEach((item) => {
      defaults[item.materialId] = String(roundQty(item.standardQty * scale));
    });
    setActualQtyInputs(defaults);
    setActualGoodOutput(String(Number(plannedOutput) || selectedBom.expectedOutput));
    const cartonItem = selectedBom.items.find((i) =>
      i.materialName.toLowerCase().includes('carton')
    );
    if (cartonItem) {
      setCartonsUsed(String(Math.round(cartonItem.standardQty * scale)));
    }
  }, [selectedBom, plannedOutput]);

  const handlePrefillBenchmarkRun = () => {
    const murukku = data.products.find((p) =>
      p.name.toLowerCase().includes('murukku')
    );
    if (murukku) setSelectedProductId(murukku.id);
    setPlannedOutput('200');
    setActualGoodOutput('188');
    setDamagedPouches('6');
    setCartonsUsed('9');
    setLabourCost('1200');
    setGasPowerCost('600');

    const bom = data.boms.find((b) => b.productId === (murukku?.id || selectedProductId));
    if (bom) {
      const nextActuals: Record<string, string> = {};
      bom.items.forEach((item) => {
        if (item.materialName.toLowerCase().includes('oil')) {
          nextActuals[item.materialId] = '10.5';
        } else {
          nextActuals[item.materialId] = String(item.standardQty);
        }
      });
      setActualQtyInputs(nextActuals);
    }
    onNotify('ok', 'Benchmark Values Loaded', 'Batch parameters prefilled with 10.5 L oil and 188 good packets.');
  };

  const livePreview = useMemo(() => {
    if (!selectedBom) return null;
    const pOut = Number(plannedOutput) || 0;
    const aOut = Number(actualGoodOutput) || 0;
    const dmg = Number(damagedPouches) || 0;
    const cUsed = Number(cartonsUsed) || 0;
    const scale = pOut > 0 ? pOut / selectedBom.expectedOutput : 1;

    let matCost = 0;
    const lines = selectedBom.items.map((item) => {
      const mat = materialsMap[item.materialId];
      const planned = roundQty(item.standardQty * scale);
      const isPouch =
        item.category === 'packaging' && item.materialName.toLowerCase().includes('pouch');
      const isCarton =
        item.category === 'packaging' && item.materialName.toLowerCase().includes('carton');

      const actual = isPouch
        ? roundQty(aOut + dmg)
        : isCarton
        ? roundQty(cUsed)
        : roundQty(Number(actualQtyInputs[item.materialId] ?? planned) || 0);

      const variancePct = calcVariancePct(actual, planned);
      const flagged = Math.abs(variancePct) > 3;
      const unitCost = mat ? mat.unitCost : 0;
      const lineCost = multiplyMoney(actual, unitCost);
      matCost = addMoney(matCost, lineCost);

      return {
        ...item,
        planned,
        actual,
        variancePct,
        flagged,
        available: mat ? mat.currentStock : 0,
        lineCost,
      };
    });

    const yieldVariancePct = calcVariancePct(aOut, pOut);
    const yieldFlagged = Math.abs(yieldVariancePct) > 3;
    const totalBatchCost = addMoney(
      matCost,
      Number(labourCost) || 0,
      Number(gasPowerCost) || 0
    );
    const costPerPacket = aOut > 0 ? roundMoney(totalBatchCost / aOut) : 0;

    return {
      lines,
      yieldVariancePct,
      yieldFlagged,
      matCost,
      totalBatchCost,
      costPerPacket,
    };
  }, [
    selectedBom,
    plannedOutput,
    actualGoodOutput,
    damagedPouches,
    cartonsUsed,
    actualQtyInputs,
    labourCost,
    gasPowerCost,
    materialsMap,
  ]);

  const handleSubmitProduction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !selectedBom) {
      onNotify('err', 'Missing BOM', 'Please select a product with a configured BOM.');
      return;
    }
    const pOut = Number(plannedOutput);
    const aOut = Number(actualGoodOutput);
    const dmg = Number(damagedPouches) || 0;
    const cUsed = Number(cartonsUsed) || 0;
    if (!batchNo.trim() || pOut <= 0 || aOut < 0) {
      onNotify('err', 'Invalid Quantities', 'Enter valid batch number and output quantities.');
      return;
    }

    const numericActuals: Record<string, number> = {};
    selectedBom.items.forEach((item) => {
      numericActuals[item.materialId] = Number(actualQtyInputs[item.materialId] ?? 0);
    });

    setSubmitting(true);
    try {
      await recordProductionRun(uid, selectedProduct, selectedBom, materialsMap, {
        batchNo,
        plannedOutput: pOut,
        actualGoodOutput: aOut,
        damagedPouches: dmg,
        cartonsUsed: cUsed,
        labourCost: Number(labourCost) || 0,
        gasPowerCost: Number(gasPowerCost) || 0,
        actualQuantities: numericActuals,
        runDate,
        notes,
      });
      onNotify(
        'ok',
        `Batch ${batchNo} Completed`,
        `Added ${aOut} ${selectedProduct.unit} to finished stock and updated raw material balances.`
      );
      setNotes('');
    } catch (err) {
      onNotify(
        'err',
        'Production Run Failed',
        err instanceof Error ? err.message : 'Failed to record production run.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Production Batch Entry Form */}
      <form onSubmit={handleSubmitProduction} className="erp-card p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Execute Production Batch
            </h2>
            <p className="text-xs text-slate-500">
              Standard BOM consumption vs actual issuance · Variances exceeding ±3% are automatically flagged
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handlePrefillBenchmarkRun}
              className="erp-btn-secondary text-xs py-1.5 px-3"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Prefill Benchmark Batch</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="erp-label">Product</label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="erp-input bg-white"
            >
              {data.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="erp-label">Batch Number</label>
            <input
              type="text"
              value={batchNo}
              onChange={(e) => setBatchNo(e.target.value)}
              className="erp-input font-mono-num"
            />
          </div>
          <div>
            <label className="erp-label">Planned Output (packets)</label>
            <input
              type="number"
              min="1"
              value={plannedOutput}
              onChange={(e) => setPlannedOutput(e.target.value)}
              className="erp-input font-mono-num"
            />
          </div>
          <div>
            <label className="erp-label">Production Date</label>
            <input
              type="date"
              value={runDate}
              onChange={(e) => setRunDate(e.target.value)}
              className="erp-input font-mono-num"
            />
          </div>
        </div>

        {/* BOM Consumption Table */}
        {selectedBom && livePreview ? (
          <div className="erp-table-wrap border border-slate-200 rounded-md">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th className="text-right">In Stock</th>
                  <th className="text-right">Standard BOM</th>
                  <th className="text-right">Actual Issued</th>
                  <th className="text-right">Variance %</th>
                  <th className="text-right">Audit Flag</th>
                </tr>
              </thead>
              <tbody>
                {livePreview.lines.map((line) => {
                  const isAutoPack =
                    line.category === 'packaging' &&
                    (line.materialName.toLowerCase().includes('pouch') ||
                      line.materialName.toLowerCase().includes('carton'));
                  const insufficient = line.actual > line.available;
                  return (
                    <tr key={line.materialId}>
                      <td className="font-medium text-slate-900">
                        {line.materialName}
                      </td>
                      <td
                        className={`text-right font-mono-num ${
                          insufficient ? 'text-rose-600 font-semibold' : 'text-slate-600'
                        }`}
                      >
                        {formatNumber(line.available)} {line.unit}
                      </td>
                      <td className="text-right font-mono-num text-slate-700">
                        {formatNumber(line.planned)} {line.unit}
                      </td>
                      <td className="text-right">
                        {isAutoPack ? (
                          <span className="font-mono-num font-medium text-slate-900">
                            {formatNumber(line.actual)} {line.unit}
                          </span>
                        ) : (
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={actualQtyInputs[line.materialId] ?? ''}
                            onChange={(e) =>
                              setActualQtyInputs((prev) => ({
                                ...prev,
                                [line.materialId]: e.target.value,
                              }))
                            }
                            className="erp-input py-1.5 w-28 text-right font-mono-num inline-block"
                          />
                        )}
                      </td>
                      <td
                        className={`text-right font-mono-num font-semibold ${
                          line.flagged ? 'text-rose-600' : 'text-slate-700'
                        }`}
                      >
                        {line.variancePct > 0 ? '+' : ''}
                        {line.variancePct}%
                      </td>
                      <td className="text-right text-xs font-semibold">
                        {line.flagged ? (
                          <span className="inline-flex items-center gap-1 text-rose-600">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>&gt;3% Variance</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-600">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Within Tolerance</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 border border-slate-200 rounded-md text-sm text-slate-500">
            No BOM configured for the selected product. Configure a BOM in Master Data first.
          </div>
        )}

        {/* Output, Wastage & Overhead Expenses */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="erp-label">Actual Good Output (pkts)</label>
            <input
              type="number"
              min="0"
              value={actualGoodOutput}
              onChange={(e) => setActualGoodOutput(e.target.value)}
              className="erp-input font-mono-num"
            />
          </div>
          <div>
            <label className="erp-label">Damaged Pouches (pcs)</label>
            <input
              type="number"
              min="0"
              value={damagedPouches}
              onChange={(e) => setDamagedPouches(e.target.value)}
              className="erp-input font-mono-num"
            />
          </div>
          <div>
            <label className="erp-label">Cartons Used (pcs)</label>
            <input
              type="number"
              min="0"
              value={cartonsUsed}
              onChange={(e) => setCartonsUsed(e.target.value)}
              className="erp-input font-mono-num"
            />
          </div>
          <div>
            <label className="erp-label">Labour Expense (INR)</label>
            <input
              type="number"
              min="0"
              value={labourCost}
              onChange={(e) => setLabourCost(e.target.value)}
              className="erp-input font-mono-num"
            />
          </div>
          <div>
            <label className="erp-label">Gas &amp; Power (INR)</label>
            <input
              type="number"
              min="0"
              value={gasPowerCost}
              onChange={(e) => setGasPowerCost(e.target.value)}
              className="erp-input font-mono-num"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-200">
          {livePreview && (
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="text-slate-600">
                Yield Variance:{' '}
                <strong
                  className={`font-mono-num ${
                    livePreview.yieldFlagged ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {livePreview.yieldVariancePct > 0 ? '+' : ''}
                  {livePreview.yieldVariancePct}%
                </strong>
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-slate-600">
                Material Cost:{' '}
                <strong className="font-mono-num text-slate-900">
                  {formatINR(livePreview.matCost)}
                </strong>
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-slate-600">
                Total Batch Cost:{' '}
                <strong className="font-mono-num text-indigo-700">
                  {formatINR(livePreview.totalBatchCost)}
                </strong>
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-slate-600">
                Cost / Packet:{' '}
                <strong className="font-mono-num text-blue-600">
                  {formatINR(livePreview.costPerPacket)}
                </strong>
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !selectedBom}
            className="erp-btn-primary py-2.5 px-5"
          >
            <Factory className="w-4 h-4" />
            <span>{submitting ? 'Recording Batch...' : 'Complete Production Run'}</span>
          </button>
        </div>
      </form>

      {/* Production History Table */}
      <div className="erp-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Production Run &amp; Variance History ({data.productionRuns.length})
          </h3>
        </div>
        <div className="erp-table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th className="pl-5">Batch No</th>
                <th>Date</th>
                <th>Product</th>
                <th className="text-right">Planned / Actual</th>
                <th className="text-right">Yield Var.</th>
                <th className="text-right">Damaged Pouches</th>
                <th className="text-right">Cost / Pkt</th>
                <th>Variance Audit</th>
                <th className="text-right pr-5">Breakdown</th>
              </tr>
            </thead>
            <tbody>
              {data.productionRuns.map((run) => {
                const flaggedMats = run.materialsUsed.filter((m) => m.isFlagged);
                const isExpanded = expandedRunId === run.id;
                return (
                  <React.Fragment key={run.id}>
                    <tr>
                      <td className="pl-5 font-mono-num text-xs font-medium text-slate-900">
                        {run.batchNo}
                      </td>
                      <td className="font-mono-num text-xs text-slate-600">
                        {run.runDate}
                      </td>
                      <td className="font-medium text-slate-900">{run.productName}</td>
                      <td className="text-right font-mono-num text-slate-700">
                        {run.plannedOutput} / {run.actualGoodOutput} pkts
                      </td>
                      <td
                        className={`text-right font-mono-num font-semibold ${
                          Math.abs(run.yieldVariancePct) > 3
                            ? 'text-rose-600'
                            : 'text-emerald-600'
                        }`}
                      >
                        {run.yieldVariancePct > 0 ? '+' : ''}
                        {run.yieldVariancePct}%
                      </td>
                      <td className="text-right font-mono-num text-slate-700">
                        {run.damagedPouches} pcs
                      </td>
                      <td className="text-right font-mono-num font-semibold text-blue-700">
                        {formatINR(run.costPerPacket)}
                      </td>
                      <td className="text-xs">
                        {run.hasVarianceAlert ? (
                          <span className="text-amber-600 font-semibold">
                            Alert: Yield {run.yieldVariancePct}%
                            {flaggedMats.length > 0 &&
                              ` · ${flaggedMats
                                .map(
                                  (m) =>
                                    `${m.materialName.split('(')[0].trim()} ${
                                      m.variancePct > 0 ? '+' : ''
                                    }${m.variancePct}%`
                                )
                                .join(', ')}`}
                          </span>
                        ) : (
                          <span className="text-emerald-600 font-semibold">Normal</span>
                        )}
                      </td>
                      <td className="text-right pr-5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRunId(isExpanded ? null : run.id)
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                        >
                          <span>{isExpanded ? 'Hide' : 'Details'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={9} className="px-6 py-4">
                          <div className="text-xs font-semibold text-slate-700 mb-2">
                            Material Issuance &amp; Cost Breakdown for {run.batchNo}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                            {run.materialsUsed.map((m) => (
                              <div
                                key={m.materialId}
                                className="bg-white border border-slate-200 rounded-md p-3 space-y-1 text-xs"
                              >
                                <div className="font-medium text-slate-900 truncate">
                                  {m.materialName.split('(')[0].trim()}
                                </div>
                                <div className="font-mono-num text-slate-600">
                                  {m.actualQty} / {m.plannedQty} {m.unit}
                                </div>
                                <div className="flex justify-between pt-1 border-t border-slate-100">
                                  <span
                                    className={`font-mono-num font-semibold ${
                                      m.isFlagged ? 'text-rose-600' : 'text-emerald-600'
                                    }`}
                                  >
                                    {m.variancePct > 0 ? '+' : ''}
                                    {m.variancePct}%
                                  </span>
                                  <span className="font-mono-num text-slate-900">
                                    {formatINR(m.totalCost)}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {data.productionRuns.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-sm text-slate-400">
                    No production runs recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
