import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import {
  Bom,
  BomItem,
  Customer,
  Invoice,
  Material,
  Payment,
  Product,
  ProductionMaterialUsage,
  ProductionRun,
  Purchase,
  SalesOrder,
  StockMovement,
  WorkspaceConfig,
} from '../types/erp';
import {
  addMoney,
  calcVariancePct,
  calculateGst,
  generateDocId,
  multiplyMoney,
  roundMoney,
  roundQty,
  subtractMoney,
  todayISO,
} from '../utils/math';

const COLLECTIONS_OWNED = [
  'products',
  'materials',
  'boms',
  'customers',
  'purchases',
  'productionRuns',
  'salesOrders',
  'invoices',
  'payments',
  'stockMovements',
] as const;

export async function ensureUserAndWorkspace(user: User): Promise<WorkspaceConfig> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid,
        email: user.email || `${uid}@erp.local`,
        displayName: user.displayName || user.email?.split('@')[0] || 'Operations Manager',
        role: 'operator',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  const wsPath = `workspaces/${uid}`;
  try {
    const wsRef = doc(db, 'workspaces', uid);
    const wsSnap = await getDoc(wsRef);
    if (!wsSnap.exists()) {
      const initialWs = {
        ownerId: uid,
        companyName: 'Kaveri Traditional Snacks Pvt Ltd',
        companyState: 'Tamil Nadu',
        companyGstin: '33AAACK9845M1Z8',
        companyAddress: 'Plot 14, SIDCO Industrial Estate, Madurai, Tamil Nadu 625008',
        seededBenchmark: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(wsRef, initialWs);
      return { id: uid, ...initialWs };
    }
    return { id: wsSnap.id, ...(wsSnap.data() as Omit<WorkspaceConfig, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, wsPath);
  }
}

export async function clearAndSeedBenchmarkDataset(uid: string): Promise<void> {
  // Step 1: Delete existing user-owned records in batches
  try {
    const deleteRefs: ReturnType<typeof doc>[] = [];
    for (const colName of COLLECTIONS_OWNED) {
      const q = query(
        collection(db, colName),
        where('ownerId', '==', uid),
        limit(200)
      );
      const snap = await getDocs(q);
      snap.docs.forEach((d) => deleteRefs.push(d.ref));
    }

    for (let i = 0; i < deleteRefs.length; i += 400) {
      const batch = writeBatch(db);
      deleteRefs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'workspace_reset');
  }

  // Step 2: Write the exact Benchmark Scenario atomically
  const today = todayISO();
  const batch = writeBatch(db);

  //Deterministic IDs scoped by uid prefix so cross-tenant collisions never happen
  const idPrefix = uid.slice(0, 8);
  const pMurukkuId = `prd_mrk200_${idPrefix}`;
  const pMixtureId = `prd_mix200_${idPrefix}`;
  const pChipsId = `prd_chp150_${idPrefix}`;

  const mFlourId = `mat_flour_${idPrefix}`;
  const mOilId = `mat_oil_${idPrefix}`;
  const mSpiceId = `mat_spice_${idPrefix}`;
  const mPouchId = `mat_pouch_${idPrefix}`;
  const mCartonId = `mat_carton_${idPrefix}`;

  const bomMurukkuId = `bom_mrk200_${idPrefix}`;
  const bomMixtureId = `bom_mix200_${idPrefix}`;
  const bomChipsId = `bom_chp150_${idPrefix}`;

  const custRetailerAId = `cust_reta_${idPrefix}`;
  const custDistributorBId = `cust_distb_${idPrefix}`;

  const purchaseId = `pur_001_${idPrefix}`;
  const runId = `run_001_${idPrefix}`;
  const order1Id = `so_001_${idPrefix}`;
  const order2Id = `so_002_${idPrefix}`;
  const invoice1Id = `inv_001_${idPrefix}`;
  const payment1Id = `pay_001_${idPrefix}`;

  // Workspace sentinel update
  batch.update(doc(db, 'workspaces', uid), {
    seededBenchmark: true,
    updatedAt: serverTimestamp(),
  });

  // Materials (Closing balances after opening + purchase - production)
  // Flour: 100 opening + 60 purchase - 40 production = 120 kg
  batch.set(doc(db, 'materials', mFlourId), {
    ownerId: uid,
    code: 'RM-FLOUR',
    name: 'Flour (Rice & Urad Blend)',
    category: 'raw_material',
    unit: 'kg',
    unitCost: 45,
    openingStock: 100,
    currentStock: 120,
    reorderLevel: 50,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Cooking Oil: 30 opening - 10.5 production = 19.5 litres
  batch.set(doc(db, 'materials', mOilId), {
    ownerId: uid,
    code: 'RM-OIL',
    name: 'Cooking Oil (Groundnut)',
    category: 'raw_material',
    unit: 'litres',
    unitCost: 130,
    openingStock: 30,
    currentStock: 19.5,
    reorderLevel: 15,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Spice Mix: 5 opening - 1.2 production = 3.8 kg
  batch.set(doc(db, 'materials', mSpiceId), {
    ownerId: uid,
    code: 'RM-SPICE',
    name: 'Spice Mix (South Indian Masala)',
    category: 'raw_material',
    unit: 'kg',
    unitCost: 220,
    openingStock: 5,
    currentStock: 3.8,
    reorderLevel: 2,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Pouches: 500 opening - (188 good + 6 damaged = 194) = 306 pcs
  batch.set(doc(db, 'materials', mPouchId), {
    ownerId: uid,
    code: 'PKG-POUCH',
    name: 'Pouches (Laminated 200g)',
    category: 'packaging',
    unit: 'pcs',
    unitCost: 1.5,
    openingStock: 500,
    currentStock: 306,
    reorderLevel: 200,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Cartons: 30 opening - 9 used = 21 pcs
  batch.set(doc(db, 'materials', mCartonId), {
    ownerId: uid,
    code: 'PKG-CARTON',
    name: 'Cartons (20-Packet Master)',
    category: 'packaging',
    unit: 'pcs',
    unitCost: 18,
    openingStock: 30,
    currentStock: 21,
    reorderLevel: 10,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Products
  // Murukku 200g: 50 opening + 188 production = 238 - 150 dispatch = 88 packets
  batch.set(doc(db, 'products', pMurukkuId), {
    ownerId: uid,
    sku: 'MRK-200G',
    name: 'Murukku 200g',
    unit: 'packets',
    weightGrams: 200,
    sellingPrice: 50,
    gstRate: 5,
    openingStock: 50,
    currentStock: 88,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'products', pMixtureId), {
    ownerId: uid,
    sku: 'MIX-200G',
    name: 'Mixture',
    unit: 'packets',
    weightGrams: 200,
    sellingPrice: 55,
    gstRate: 5,
    openingStock: 0,
    currentStock: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'products', pChipsId), {
    ownerId: uid,
    sku: 'CHP-150G',
    name: 'Chips',
    unit: 'packets',
    weightGrams: 150,
    sellingPrice: 45,
    gstRate: 5,
    openingStock: 0,
    currentStock: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // BOMs
  batch.set(doc(db, 'boms', bomMurukkuId), {
    ownerId: uid,
    productId: pMurukkuId,
    productName: 'Murukku 200g',
    expectedOutput: 200,
    items: [
      { materialId: mFlourId, materialName: 'Flour (Rice & Urad Blend)', category: 'raw_material', unit: 'kg', standardQty: 40 },
      { materialId: mOilId, materialName: 'Cooking Oil (Groundnut)', category: 'raw_material', unit: 'litres', standardQty: 10 },
      { materialId: mSpiceId, materialName: 'Spice Mix (South Indian Masala)', category: 'raw_material', unit: 'kg', standardQty: 1.2 },
      { materialId: mPouchId, materialName: 'Pouches (Laminated 200g)', category: 'packaging', unit: 'pcs', standardQty: 200 },
      { materialId: mCartonId, materialName: 'Cartons (20-Packet Master)', category: 'packaging', unit: 'pcs', standardQty: 10 },
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'boms', bomMixtureId), {
    ownerId: uid,
    productId: pMixtureId,
    productName: 'Mixture',
    expectedOutput: 150,
    items: [
      { materialId: mFlourId, materialName: 'Flour (Rice & Urad Blend)', category: 'raw_material', unit: 'kg', standardQty: 28 },
      { materialId: mOilId, materialName: 'Cooking Oil (Groundnut)', category: 'raw_material', unit: 'litres', standardQty: 8 },
      { materialId: mSpiceId, materialName: 'Spice Mix (South Indian Masala)', category: 'raw_material', unit: 'kg', standardQty: 1.5 },
      { materialId: mPouchId, materialName: 'Pouches (Laminated 200g)', category: 'packaging', unit: 'pcs', standardQty: 150 },
      { materialId: mCartonId, materialName: 'Cartons (20-Packet Master)', category: 'packaging', unit: 'pcs', standardQty: 8 },
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'boms', bomChipsId), {
    ownerId: uid,
    productId: pChipsId,
    productName: 'Chips',
    expectedOutput: 180,
    items: [
      { materialId: mOilId, materialName: 'Cooking Oil (Groundnut)', category: 'raw_material', unit: 'litres', standardQty: 9 },
      { materialId: mSpiceId, materialName: 'Spice Mix (South Indian Masala)', category: 'raw_material', unit: 'kg', standardQty: 1.0 },
      { materialId: mPouchId, materialName: 'Pouches (Laminated 200g)', category: 'packaging', unit: 'pcs', standardQty: 180 },
      { materialId: mCartonId, materialName: 'Cartons (20-Packet Master)', category: 'packaging', unit: 'pcs', standardQty: 9 },
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Customers
  batch.set(doc(db, 'customers', custRetailerAId), {
    ownerId: uid,
    code: 'CUST-RETA',
    name: 'Retailer A',
    customerType: 'Retailer',
    state: 'Tamil Nadu',
    gstin: '33AABCR1234F1Z5',
    phone: '+91 98401 11223',
    address: '42 Anna Salai, Madurai, Tamil Nadu 625001',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'customers', custDistributorBId), {
    ownerId: uid,
    code: 'CUST-DISTB',
    name: 'Distributor B',
    customerType: 'Distributor',
    state: 'Karnataka',
    gstin: '29AABCD5678G1Z2',
    phone: '+91 98802 44556',
    address: '18 Indiranagar 100ft Road, Bengaluru, Karnataka 560038',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Purchase: 60 kg flour at Rs 45/kg = Rs 2,700
  batch.set(doc(db, 'purchases', purchaseId), {
    ownerId: uid,
    referenceNo: 'PUR-2026-001',
    materialId: mFlourId,
    materialName: 'Flour (Rice & Urad Blend)',
    unit: 'kg',
    supplierName: 'Cauvery Agro Mills',
    quantity: 60,
    unitPrice: 45,
    totalAmount: 2700,
    purchaseDate: today,
    notes: 'Benchmark flour replenishment',
    createdAt: serverTimestamp(),
  });

  // Production Run: Murukku 200g Batch #1
  // Material cost: 40*45 (1800) + 10.5*130 (1365) + 1.2*220 (264) + 194*1.5 (291) + 9*18 (162) = 3882
  // Total cost: 3882 + 1200 + 600 = 5682; Cost/packet = 5682 / 188 = 30.22
  batch.set(doc(db, 'productionRuns', runId), {
    ownerId: uid,
    batchNo: 'BATCH-2026-001',
    productId: pMurukkuId,
    productName: 'Murukku 200g',
    bomId: bomMurukkuId,
    plannedOutput: 200,
    actualGoodOutput: 188,
    damagedPouches: 6,
    cartonsUsed: 9,
    yieldVariancePct: -6,
    hasVarianceAlert: true,
    labourCost: 1200,
    gasPowerCost: 600,
    materialCost: 3882,
    totalBatchCost: 5682,
    costPerPacket: 30.22,
    materialsUsed: [
      {
        materialId: mFlourId,
        materialName: 'Flour (Rice & Urad Blend)',
        category: 'raw_material',
        unit: 'kg',
        plannedQty: 40,
        actualQty: 40,
        variancePct: 0,
        isFlagged: false,
        unitCost: 45,
        totalCost: 1800,
      },
      {
        materialId: mOilId,
        materialName: 'Cooking Oil (Groundnut)',
        category: 'raw_material',
        unit: 'litres',
        plannedQty: 10,
        actualQty: 10.5,
        variancePct: 5,
        isFlagged: true,
        unitCost: 130,
        totalCost: 1365,
      },
      {
        materialId: mSpiceId,
        materialName: 'Spice Mix (South Indian Masala)',
        category: 'raw_material',
        unit: 'kg',
        plannedQty: 1.2,
        actualQty: 1.2,
        variancePct: 0,
        isFlagged: false,
        unitCost: 220,
        totalCost: 264,
      },
      {
        materialId: mPouchId,
        materialName: 'Pouches (Laminated 200g)',
        category: 'packaging',
        unit: 'pcs',
        plannedQty: 200,
        actualQty: 194,
        variancePct: -3,
        isFlagged: false,
        unitCost: 1.5,
        totalCost: 291,
      },
      {
        materialId: mCartonId,
        materialName: 'Cartons (20-Packet Master)',
        category: 'packaging',
        unit: 'pcs',
        plannedQty: 10,
        actualQty: 9,
        variancePct: -10,
        isFlagged: true,
        unitCost: 18,
        totalCost: 162,
      },
    ],
    runDate: today,
    status: 'completed',
    notes: 'Benchmark batch run with +5% oil variance and -6% yield variance',
    createdAt: serverTimestamp(),
  });

  // Sales Order 1: Retailer A (Tamil Nadu) - 150 packets @ Rs 50 = 7500 + CGST 187.50 + SGST 187.50 = 7875
  batch.set(doc(db, 'salesOrders', order1Id), {
    ownerId: uid,
    orderNo: 'SO-2026-001',
    customerId: custRetailerAId,
    customerName: 'Retailer A',
    customerState: 'Tamil Nadu',
    productId: pMurukkuId,
    productName: 'Murukku 200g',
    quantity: 150,
    unitPrice: 50,
    subtotal: 7500,
    gstRate: 5,
    cgst: 187.5,
    sgst: 187.5,
    igst: 0,
    totalAmount: 7875,
    status: 'dispatched',
    shortageQty: 0,
    orderDate: today,
    invoiceId: invoice1Id,
    notes: 'Intra-state Tamil Nadu order approved and dispatched',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Sales Order 2: Distributor B (Karnataka) - 120 packets @ Rs 50 = 6000 + IGST 300 = 6300; Shortage 32 packets
  batch.set(doc(db, 'salesOrders', order2Id), {
    ownerId: uid,
    orderNo: 'SO-2026-002',
    customerId: custDistributorBId,
    customerName: 'Distributor B',
    customerState: 'Karnataka',
    productId: pMurukkuId,
    productName: 'Murukku 200g',
    quantity: 120,
    unitPrice: 50,
    subtotal: 6000,
    gstRate: 5,
    cgst: 0,
    sgst: 0,
    igst: 300,
    totalAmount: 6300,
    status: 'insufficient_stock',
    shortageQty: 32,
    orderDate: today,
    invoiceId: '',
    notes: 'Interstate Karnataka order held: 88 available vs 120 requested (short 32 packets)',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Invoice 1 for Retailer A
  batch.set(doc(db, 'invoices', invoice1Id), {
    ownerId: uid,
    invoiceNo: 'INV-2026-001',
    orderId: order1Id,
    orderNo: 'SO-2026-001',
    customerId: custRetailerAId,
    customerName: 'Retailer A',
    customerState: 'Tamil Nadu',
    customerGstin: '33AABCR1234F1Z5',
    productName: 'Murukku 200g',
    quantity: 150,
    unitPrice: 50,
    subtotal: 7500,
    gstRate: 5,
    cgst: 187.5,
    sgst: 187.5,
    igst: 0,
    totalAmount: 7875,
    paidAmount: 4000,
    outstandingAmount: 3875,
    paymentStatus: 'partial',
    invoiceDate: today,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Payment 1: Rs 4,000 against INV-2026-001
  batch.set(doc(db, 'payments', payment1Id), {
    ownerId: uid,
    receiptNo: 'RCPT-2026-001',
    invoiceId: invoice1Id,
    invoiceNo: 'INV-2026-001',
    customerId: custRetailerAId,
    customerName: 'Retailer A',
    amount: 4000,
    paymentMode: 'NEFT',
    referenceNo: 'UTR20261205001',
    paymentDate: today,
    notes: 'Part payment received from Retailer A',
    createdAt: serverTimestamp(),
  });

  // Stock Movement Ledger Entries (chronological audit trail)
  const movements: Omit<StockMovement, 'id' | 'createdAt'>[] = [
    {
      ownerId: uid,
      referenceNo: 'OPEN-001',
      transactionType: 'opening',
      itemCategory: 'raw_material',
      itemId: mFlourId,
      itemName: 'Flour (Rice & Urad Blend)',
      unit: 'kg',
      quantityChange: 100,
      balanceAfter: 100,
      remarks: 'Opening raw material stock',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'OPEN-002',
      transactionType: 'opening',
      itemCategory: 'raw_material',
      itemId: mOilId,
      itemName: 'Cooking Oil (Groundnut)',
      unit: 'litres',
      quantityChange: 30,
      balanceAfter: 30,
      remarks: 'Opening cooking oil stock',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'OPEN-003',
      transactionType: 'opening',
      itemCategory: 'raw_material',
      itemId: mSpiceId,
      itemName: 'Spice Mix (South Indian Masala)',
      unit: 'kg',
      quantityChange: 5,
      balanceAfter: 5,
      remarks: 'Opening spice mix stock',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'OPEN-004',
      transactionType: 'opening',
      itemCategory: 'packaging',
      itemId: mPouchId,
      itemName: 'Pouches (Laminated 200g)',
      unit: 'pcs',
      quantityChange: 500,
      balanceAfter: 500,
      remarks: 'Opening pouches stock',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'OPEN-005',
      transactionType: 'opening',
      itemCategory: 'packaging',
      itemId: mCartonId,
      itemName: 'Cartons (20-Packet Master)',
      unit: 'pcs',
      quantityChange: 30,
      balanceAfter: 30,
      remarks: 'Opening cartons stock',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'OPEN-006',
      transactionType: 'opening',
      itemCategory: 'finished_good',
      itemId: pMurukkuId,
      itemName: 'Murukku 200g',
      unit: 'packets',
      quantityChange: 50,
      balanceAfter: 50,
      remarks: 'Opening finished goods stock',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'PUR-2026-001',
      transactionType: 'purchase',
      itemCategory: 'raw_material',
      itemId: mFlourId,
      itemName: 'Flour (Rice & Urad Blend)',
      unit: 'kg',
      quantityChange: 60,
      balanceAfter: 160,
      remarks: 'Purchased 60 kg @ Rs 45/kg from Cauvery Agro Mills',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'BATCH-2026-001',
      transactionType: 'production_consume',
      itemCategory: 'raw_material',
      itemId: mFlourId,
      itemName: 'Flour (Rice & Urad Blend)',
      unit: 'kg',
      quantityChange: -40,
      balanceAfter: 120,
      remarks: 'Issued for Murukku 200g Batch #1',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'BATCH-2026-001',
      transactionType: 'production_consume',
      itemCategory: 'raw_material',
      itemId: mOilId,
      itemName: 'Cooking Oil (Groundnut)',
      unit: 'litres',
      quantityChange: -10.5,
      balanceAfter: 19.5,
      remarks: 'Issued for Batch #1 (+5% variance vs 10 L planned)',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'BATCH-2026-001',
      transactionType: 'production_consume',
      itemCategory: 'raw_material',
      itemId: mSpiceId,
      itemName: 'Spice Mix (South Indian Masala)',
      unit: 'kg',
      quantityChange: -1.2,
      balanceAfter: 3.8,
      remarks: 'Issued for Murukku 200g Batch #1',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'BATCH-2026-001',
      transactionType: 'production_consume',
      itemCategory: 'packaging',
      itemId: mPouchId,
      itemName: 'Pouches (Laminated 200g)',
      unit: 'pcs',
      quantityChange: -188,
      balanceAfter: 312,
      remarks: 'Filled good packets in Batch #1',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'BATCH-2026-001',
      transactionType: 'wastage',
      itemCategory: 'packaging',
      itemId: mPouchId,
      itemName: 'Pouches (Laminated 200g)',
      unit: 'pcs',
      quantityChange: -6,
      balanceAfter: 306,
      remarks: 'Damaged pouches wastage in Batch #1',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'BATCH-2026-001',
      transactionType: 'production_consume',
      itemCategory: 'packaging',
      itemId: mCartonId,
      itemName: 'Cartons (20-Packet Master)',
      unit: 'pcs',
      quantityChange: -9,
      balanceAfter: 21,
      remarks: 'Cartons consumed in Batch #1',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'BATCH-2026-001',
      transactionType: 'production_output',
      itemCategory: 'finished_good',
      itemId: pMurukkuId,
      itemName: 'Murukku 200g',
      unit: 'packets',
      quantityChange: 188,
      balanceAfter: 238,
      remarks: 'Finished output (-6% yield variance vs 200 planned)',
      movementDate: today,
    },
    {
      ownerId: uid,
      referenceNo: 'SO-2026-001',
      transactionType: 'sales_dispatch',
      itemCategory: 'finished_good',
      itemId: pMurukkuId,
      itemName: 'Murukku 200g',
      unit: 'packets',
      quantityChange: -150,
      balanceAfter: 88,
      remarks: 'Dispatched to Retailer A (INV-2026-001)',
      movementDate: today,
    },
  ];

  movements.forEach((m, idx) => {
    const movId = `mov_${String(idx + 1).padStart(3, '0')}_${idPrefix}`;
    batch.set(doc(db, 'stockMovements', movId), {
      ...m,
      createdAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'benchmark_seed_batch');
  }
}

export async function createProduct(
  uid: string,
  payload: {
    sku: string;
    name: string;
    unit: 'packets' | 'boxes' | 'kg';
    weightGrams: number;
    sellingPrice: number;
    gstRate: number;
    openingStock: number;
  }
): Promise<void> {
  const id = generateDocId('prd');
  const batch = writeBatch(db);
  batch.set(doc(db, 'products', id), {
    ownerId: uid,
    sku: payload.sku.trim().replace(/[^a-zA-Z0-9_-]/g, '-'),
    name: payload.name.trim(),
    unit: payload.unit,
    weightGrams: Number(payload.weightGrams),
    sellingPrice: roundMoney(payload.sellingPrice),
    gstRate: Number(payload.gstRate),
    openingStock: roundQty(payload.openingStock),
    currentStock: roundQty(payload.openingStock),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  if (payload.openingStock > 0) {
    const movId = generateDocId('mov');
    batch.set(doc(db, 'stockMovements', movId), {
      ownerId: uid,
      referenceNo: `OPEN-${payload.sku.trim().slice(0, 12)}`.replace(/[^a-zA-Z0-9_-]/g, '-'),
      transactionType: 'opening',
      itemCategory: 'finished_good',
      itemId: id,
      itemName: payload.name.trim(),
      unit: payload.unit,
      quantityChange: roundQty(payload.openingStock),
      balanceAfter: roundQty(payload.openingStock),
      remarks: 'Opening finished product balance',
      movementDate: todayISO(),
      createdAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `products/${id}`);
  }
}

export async function updateProduct(
  productId: string,
  payload: {
    name: string;
    unit: 'packets' | 'boxes' | 'kg';
    weightGrams: number;
    sellingPrice: number;
    gstRate: number;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', productId), {
      name: payload.name.trim(),
      unit: payload.unit,
      weightGrams: Number(payload.weightGrams),
      sellingPrice: roundMoney(payload.sellingPrice),
      gstRate: Number(payload.gstRate),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function createMaterial(
  uid: string,
  payload: {
    code: string;
    name: string;
    category: 'raw_material' | 'packaging';
    unit: 'kg' | 'litres' | 'pcs';
    unitCost: number;
    openingStock: number;
    reorderLevel: number;
  }
): Promise<void> {
  const id = generateDocId('mat');
  const batch = writeBatch(db);
  batch.set(doc(db, 'materials', id), {
    ownerId: uid,
    code: payload.code.trim().replace(/[^a-zA-Z0-9_-]/g, '-'),
    name: payload.name.trim(),
    category: payload.category,
    unit: payload.unit,
    unitCost: roundMoney(payload.unitCost),
    openingStock: roundQty(payload.openingStock),
    currentStock: roundQty(payload.openingStock),
    reorderLevel: roundQty(payload.reorderLevel),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  if (payload.openingStock > 0) {
    const movId = generateDocId('mov');
    batch.set(doc(db, 'stockMovements', movId), {
      ownerId: uid,
      referenceNo: `OPEN-${payload.code.trim().slice(0, 12)}`.replace(/[^a-zA-Z0-9_-]/g, '-'),
      transactionType: 'opening',
      itemCategory: payload.category,
      itemId: id,
      itemName: payload.name.trim(),
      unit: payload.unit,
      quantityChange: roundQty(payload.openingStock),
      balanceAfter: roundQty(payload.openingStock),
      remarks: 'Opening material balance',
      movementDate: todayISO(),
      createdAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `materials/${id}`);
  }
}

export async function updateMaterial(
  materialId: string,
  payload: {
    name: string;
    category: 'raw_material' | 'packaging';
    unit: 'kg' | 'litres' | 'pcs';
    unitCost: number;
    reorderLevel: number;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'materials', materialId), {
      name: payload.name.trim(),
      category: payload.category,
      unit: payload.unit,
      unitCost: roundMoney(payload.unitCost),
      reorderLevel: roundQty(payload.reorderLevel),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `materials/${materialId}`);
  }
}

export async function saveBom(
  uid: string,
  existingBomId: string | null,
  payload: {
    productId: string;
    productName: string;
    expectedOutput: number;
    items: BomItem[];
  }
): Promise<void> {
  if (existingBomId) {
    try {
      await updateDoc(doc(db, 'boms', existingBomId), {
        productName: payload.productName,
        expectedOutput: roundQty(payload.expectedOutput),
        items: payload.items,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `boms/${existingBomId}`);
    }
    return;
  }
  const id = generateDocId('bom');
  try {
    await setDoc(doc(db, 'boms', id), {
      ownerId: uid,
      productId: payload.productId,
      productName: payload.productName,
      expectedOutput: roundQty(payload.expectedOutput),
      items: payload.items,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `boms/${id}`);
  }
}

export async function createCustomer(
  uid: string,
  payload: {
    code: string;
    name: string;
    customerType: 'Retailer' | 'Distributor';
    state: string;
    gstin: string;
    phone: string;
    address: string;
  }
): Promise<void> {
  const id = generateDocId('cust');
  try {
    await setDoc(doc(db, 'customers', id), {
      ownerId: uid,
      code: payload.code.trim().replace(/[^a-zA-Z0-9_-]/g, '-'),
      name: payload.name.trim(),
      customerType: payload.customerType,
      state: payload.state.trim(),
      gstin: payload.gstin.trim().toUpperCase(),
      phone: payload.phone.trim(),
      address: payload.address.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `customers/${id}`);
  }
}

export async function recordPurchase(
  uid: string,
  material: Material,
  payload: {
    referenceNo: string;
    supplierName: string;
    quantity: number;
    unitPrice: number;
    purchaseDate: string;
    notes: string;
  }
): Promise<void> {
  const purchaseId = generateDocId('pur');
  const movId = generateDocId('mov');
  const qty = roundQty(payload.quantity);
  const price = roundMoney(payload.unitPrice);
  const totalAmount = multiplyMoney(qty, price);
  const newBalance = roundQty(material.currentStock + qty);
  const cleanRef = payload.referenceNo.trim().replace(/[^a-zA-Z0-9_-]/g, '-');

  const batch = writeBatch(db);
  batch.set(doc(db, 'purchases', purchaseId), {
    ownerId: uid,
    referenceNo: cleanRef,
    materialId: material.id,
    materialName: material.name,
    unit: material.unit,
    supplierName: payload.supplierName.trim(),
    quantity: qty,
    unitPrice: price,
    totalAmount,
    purchaseDate: payload.purchaseDate,
    notes: payload.notes.trim(),
    createdAt: serverTimestamp(),
  });

  batch.update(doc(db, 'materials', material.id), {
    currentStock: newBalance,
    unitCost: price,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'stockMovements', movId), {
    ownerId: uid,
    referenceNo: cleanRef,
    transactionType: 'purchase',
    itemCategory: material.category,
    itemId: material.id,
    itemName: material.name,
    unit: material.unit,
    quantityChange: qty,
    balanceAfter: newBalance,
    remarks: `Purchased ${qty} ${material.unit} @ Rs ${price} from ${payload.supplierName.trim()}`,
    movementDate: payload.purchaseDate,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `purchases/${purchaseId}`);
  }
}

export async function recordProductionRun(
  uid: string,
  product: Product,
  bom: Bom,
  materialsMap: Record<string, Material>,
  payload: {
    batchNo: string;
    plannedOutput: number;
    actualGoodOutput: number;
    damagedPouches: number;
    cartonsUsed: number;
    labourCost: number;
    gasPowerCost: number;
    actualQuantities: Record<string, number>;
    runDate: string;
    notes: string;
  }
): Promise<void> {
  const runId = generateDocId('run');
  const cleanBatchNo = payload.batchNo.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
  const batch = writeBatch(db);

  const scaleFactor = payload.plannedOutput / bom.expectedOutput;
  let totalMaterialCostPaise = 0;
  let hasMaterialVarianceAlert = false;
  const materialsUsed: ProductionMaterialUsage[] = [];

  for (const item of bom.items) {
    const mat = materialsMap[item.materialId];
    if (!mat) {
      throw new Error(`Material "${item.materialName}" not found in inventory.`);
    }

    const plannedQty = roundQty(item.standardQty * scaleFactor);
    let actualQty = roundQty(payload.actualQuantities[item.materialId] ?? plannedQty);

    // If this item is pouches, total pouches consumed = good output pouches + damaged pouches (if user entered good output or left default)
    const isPouchItem =
      mat.category === 'packaging' && mat.name.toLowerCase().includes('pouch');
    const isCartonItem =
      mat.category === 'packaging' && mat.name.toLowerCase().includes('carton');

    if (isPouchItem) {
      actualQty = roundQty(payload.actualGoodOutput + payload.damagedPouches);
    } else if (isCartonItem) {
      actualQty = roundQty(payload.cartonsUsed);
    }

    if (actualQty > mat.currentStock) {
      throw new Error(
        `Insufficient stock for ${mat.name}: need ${actualQty} ${mat.unit}, available ${mat.currentStock} ${mat.unit}.`
      );
    }

    const variancePct = calcVariancePct(actualQty, plannedQty);
    const isFlagged = Math.abs(variancePct) > 3;
    if (isFlagged && !isCartonItem && !isPouchItem) {
      hasMaterialVarianceAlert = true;
    } else if (isFlagged && mat.category === 'raw_material') {
      hasMaterialVarianceAlert = true;
    }

    const itemCost = multiplyMoney(actualQty, mat.unitCost);
    totalMaterialCostPaise += Math.round(itemCost * 100);

    materialsUsed.push({
      materialId: mat.id,
      materialName: mat.name,
      category: mat.category,
      unit: mat.unit,
      plannedQty,
      actualQty,
      variancePct,
      isFlagged: Math.abs(variancePct) > 3,
      unitCost: mat.unitCost,
      totalCost: itemCost,
    });

    const newMatBalance = roundQty(mat.currentStock - actualQty);
    batch.update(doc(db, 'materials', mat.id), {
      currentStock: newMatBalance,
      updatedAt: serverTimestamp(),
    });

    if (isPouchItem && payload.damagedPouches > 0) {
      const balanceBeforeWaste = roundQty(mat.currentStock - payload.actualGoodOutput);
      batch.set(doc(db, 'stockMovements', generateDocId('mov')), {
        ownerId: uid,
        referenceNo: cleanBatchNo,
        transactionType: 'production_consume',
        itemCategory: mat.category,
        itemId: mat.id,
        itemName: mat.name,
        unit: mat.unit,
        quantityChange: -roundQty(payload.actualGoodOutput),
        balanceAfter: balanceBeforeWaste,
        remarks: `Consumed for ${product.name} (${cleanBatchNo})`,
        movementDate: payload.runDate,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'stockMovements', generateDocId('mov')), {
        ownerId: uid,
        referenceNo: cleanBatchNo,
        transactionType: 'wastage',
        itemCategory: mat.category,
        itemId: mat.id,
        itemName: mat.name,
        unit: mat.unit,
        quantityChange: -roundQty(payload.damagedPouches),
        balanceAfter: newMatBalance,
        remarks: `Damaged pouches wastage in ${cleanBatchNo}`,
        movementDate: payload.runDate,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'stockMovements', generateDocId('mov')), {
        ownerId: uid,
        referenceNo: cleanBatchNo,
        transactionType: 'production_consume',
        itemCategory: mat.category,
        itemId: mat.id,
        itemName: mat.name,
        unit: mat.unit,
        quantityChange: -actualQty,
        balanceAfter: newMatBalance,
        remarks: `Issued for ${product.name} (${cleanBatchNo})`,
        movementDate: payload.runDate,
        createdAt: serverTimestamp(),
      });
    }
  }

  const yieldVariancePct = calcVariancePct(payload.actualGoodOutput, payload.plannedOutput);
  const hasVarianceAlert = hasMaterialVarianceAlert || Math.abs(yieldVariancePct) > 3;

  const materialCost = roundMoney(totalMaterialCostPaise / 100);
  const labourCost = roundMoney(payload.labourCost);
  const gasPowerCost = roundMoney(payload.gasPowerCost);
  const totalBatchCost = addMoney(materialCost, labourCost, gasPowerCost);
  const costPerPacket =
    payload.actualGoodOutput > 0
      ? roundMoney(totalBatchCost / payload.actualGoodOutput)
      : 0;

  const newFinishedBalance = roundQty(product.currentStock + payload.actualGoodOutput);
  batch.update(doc(db, 'products', product.id), {
    currentStock: newFinishedBalance,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'stockMovements', generateDocId('mov')), {
    ownerId: uid,
    referenceNo: cleanBatchNo,
    transactionType: 'production_output',
    itemCategory: 'finished_good',
    itemId: product.id,
    itemName: product.name,
    unit: product.unit,
    quantityChange: roundQty(payload.actualGoodOutput),
    balanceAfter: newFinishedBalance,
    remarks: `Production output (${yieldVariancePct}% yield variance)`,
    movementDate: payload.runDate,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'productionRuns', runId), {
    ownerId: uid,
    batchNo: cleanBatchNo,
    productId: product.id,
    productName: product.name,
    bomId: bom.id,
    plannedOutput: roundQty(payload.plannedOutput),
    actualGoodOutput: roundQty(payload.actualGoodOutput),
    damagedPouches: roundQty(payload.damagedPouches),
    cartonsUsed: roundQty(payload.cartonsUsed),
    yieldVariancePct,
    hasVarianceAlert,
    labourCost,
    gasPowerCost,
    materialCost,
    totalBatchCost,
    costPerPacket,
    materialsUsed,
    runDate: payload.runDate,
    status: 'completed',
    notes: payload.notes.trim(),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `productionRuns/${runId}`);
  }
}

export async function createSalesOrder(
  uid: string,
  customer: Customer,
  product: Product,
  companyState: string,
  payload: {
    orderNo: string;
    quantity: number;
    unitPrice: number;
    orderDate: string;
    notes: string;
  }
): Promise<{ status: SalesOrder['status']; shortageQty: number }> {
  const orderId = generateDocId('so');
  const cleanOrderNo = payload.orderNo.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
  const qty = roundQty(payload.quantity);
  const price = roundMoney(payload.unitPrice);

  const gst = calculateGst(qty, price, product.gstRate, companyState, customer.state);
  const shortageQty = Math.max(0, roundQty(qty - product.currentStock));
  const status: SalesOrder['status'] = shortageQty > 0 ? 'insufficient_stock' : 'pending';

  try {
    await setDoc(doc(db, 'salesOrders', orderId), {
      ownerId: uid,
      orderNo: cleanOrderNo,
      customerId: customer.id,
      customerName: customer.name,
      customerState: customer.state,
      productId: product.id,
      productName: product.name,
      quantity: qty,
      unitPrice: price,
      subtotal: gst.subtotal,
      gstRate: gst.gstRate,
      cgst: gst.cgst,
      sgst: gst.sgst,
      igst: gst.igst,
      totalAmount: gst.totalAmount,
      status,
      shortageQty,
      orderDate: payload.orderDate,
      invoiceId: '',
      notes:
        payload.notes.trim() ||
        (shortageQty > 0
          ? `Insufficient finished stock: ${product.currentStock} available vs ${qty} requested (short ${shortageQty} ${product.unit})`
          : ''),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { status, shortageQty };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `salesOrders/${orderId}`);
  }
}

export async function approveAndDispatchOrder(
  uid: string,
  order: SalesOrder,
  customer: Customer,
  product: Product
): Promise<{ ok: boolean; shortageQty: number; invoiceNo?: string }> {
  const shortageQty = Math.max(0, roundQty(order.quantity - product.currentStock));
  if (shortageQty > 0) {
    try {
      await updateDoc(doc(db, 'salesOrders', order.id), {
        status: 'insufficient_stock',
        shortageQty,
        notes: `Insufficient stock of ${shortageQty} ${product.unit} (${product.currentStock} available vs ${order.quantity} requested)`,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `salesOrders/${order.id}`);
    }
    return { ok: false, shortageQty };
  }

  const invoiceId = generateDocId('inv');
  const invoiceNo = `INV-${order.orderNo.replace(/^SO-/, '')}`;
  const newProductBalance = roundQty(product.currentStock - order.quantity);

  const batch = writeBatch(db);
  batch.update(doc(db, 'products', product.id), {
    currentStock: newProductBalance,
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'salesOrders', order.id), {
    status: 'dispatched',
    shortageQty: 0,
    invoiceId,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'invoices', invoiceId), {
    ownerId: uid,
    invoiceNo,
    orderId: order.id,
    orderNo: order.orderNo,
    customerId: customer.id,
    customerName: customer.name,
    customerState: customer.state,
    customerGstin: customer.gstin,
    productName: product.name,
    quantity: order.quantity,
    unitPrice: order.unitPrice,
    subtotal: order.subtotal,
    gstRate: order.gstRate,
    cgst: order.cgst,
    sgst: order.sgst,
    igst: order.igst,
    totalAmount: order.totalAmount,
    paidAmount: 0,
    outstandingAmount: order.totalAmount,
    paymentStatus: 'unpaid',
    invoiceDate: todayISO(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'stockMovements', generateDocId('mov')), {
    ownerId: uid,
    referenceNo: order.orderNo,
    transactionType: 'sales_dispatch',
    itemCategory: 'finished_good',
    itemId: product.id,
    itemName: product.name,
    unit: product.unit,
    quantityChange: -order.quantity,
    balanceAfter: newProductBalance,
    remarks: `Dispatched to ${customer.name} (${invoiceNo})`,
    movementDate: todayISO(),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { ok: true, shortageQty: 0, invoiceNo };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `salesOrders/${order.id}`);
  }
}

export async function rejectSalesOrder(orderId: string, reason: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'salesOrders', orderId), {
      status: 'rejected',
      notes: reason.trim() || 'Rejected by admin',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `salesOrders/${orderId}`);
  }
}

export async function recordInvoicePayment(
  uid: string,
  invoice: Invoice,
  payload: {
    receiptNo: string;
    amount: number;
    paymentMode: 'NEFT' | 'UPI' | 'Cash' | 'Cheque';
    referenceNo: string;
    paymentDate: string;
    notes: string;
  }
): Promise<void> {
  const payAmount = roundMoney(payload.amount);
  if (payAmount <= 0) {
    throw new Error('Payment amount must be greater than zero.');
  }
  if (payAmount > invoice.outstandingAmount) {
    throw new Error(
      `Payment amount (${payAmount}) cannot exceed outstanding balance (${invoice.outstandingAmount}).`
    );
  }

  const paymentId = generateDocId('pay');
  const cleanReceiptNo = payload.receiptNo.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
  const newPaid = addMoney(invoice.paidAmount, payAmount);
  const newOutstanding = Math.max(0, subtractMoney(invoice.totalAmount, newPaid));
  const paymentStatus: Invoice['paymentStatus'] =
    newOutstanding <= 0 ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';

  const batch = writeBatch(db);
  batch.set(doc(db, 'payments', paymentId), {
    ownerId: uid,
    receiptNo: cleanReceiptNo,
    invoiceId: invoice.id,
    invoiceNo: invoice.invoiceNo,
    customerId: invoice.customerId,
    customerName: invoice.customerName,
    amount: payAmount,
    paymentMode: payload.paymentMode,
    referenceNo: payload.referenceNo.trim(),
    paymentDate: payload.paymentDate,
    notes: payload.notes.trim(),
    createdAt: serverTimestamp(),
  });

  batch.update(doc(db, 'invoices', invoice.id), {
    paidAmount: newPaid,
    outstandingAmount: newOutstanding,
    paymentStatus,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `payments/${paymentId}`);
  }
}
