export type ErpModuleId =
  | 'dashboard'
  | 'master-data'
  | 'production'
  | 'inventory'
  | 'sales-billing'
  | 'reports';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'operator';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceConfig {
  id: string;
  ownerId: string;
  companyName: string;
  companyState: string;
  companyGstin: string;
  companyAddress: string;
  seededBenchmark: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  ownerId: string;
  sku: string;
  name: string;
  unit: 'packets' | 'boxes' | 'kg';
  weightGrams: number;
  sellingPrice: number;
  gstRate: number;
  openingStock: number;
  currentStock: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Material {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  category: 'raw_material' | 'packaging';
  unit: 'kg' | 'litres' | 'pcs';
  unitCost: number;
  openingStock: number;
  currentStock: number;
  reorderLevel: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BomItem {
  materialId: string;
  materialName: string;
  category: 'raw_material' | 'packaging';
  unit: 'kg' | 'litres' | 'pcs';
  standardQty: number;
}

export interface Bom {
  id: string;
  ownerId: string;
  productId: string;
  productName: string;
  expectedOutput: number;
  items: BomItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  customerType: 'Retailer' | 'Distributor';
  state: string;
  gstin: string;
  phone: string;
  address: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Purchase {
  id: string;
  ownerId: string;
  referenceNo: string;
  materialId: string;
  materialName: string;
  unit: 'kg' | 'litres' | 'pcs';
  supplierName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  purchaseDate: string;
  notes: string;
  createdAt?: unknown;
}

export interface ProductionMaterialUsage {
  materialId: string;
  materialName: string;
  category: 'raw_material' | 'packaging';
  unit: 'kg' | 'litres' | 'pcs';
  plannedQty: number;
  actualQty: number;
  variancePct: number;
  isFlagged: boolean;
  unitCost: number;
  totalCost: number;
}

export interface ProductionRun {
  id: string;
  ownerId: string;
  batchNo: string;
  productId: string;
  productName: string;
  bomId: string;
  plannedOutput: number;
  actualGoodOutput: number;
  damagedPouches: number;
  cartonsUsed: number;
  yieldVariancePct: number;
  hasVarianceAlert: boolean;
  labourCost: number;
  gasPowerCost: number;
  materialCost: number;
  totalBatchCost: number;
  costPerPacket: number;
  materialsUsed: ProductionMaterialUsage[];
  runDate: string;
  status: 'completed';
  notes: string;
  createdAt?: unknown;
}

export type SalesOrderStatus =
  | 'pending'
  | 'approved'
  | 'dispatched'
  | 'rejected'
  | 'insufficient_stock';

export interface SalesOrder {
  id: string;
  ownerId: string;
  orderNo: string;
  customerId: string;
  customerName: string;
  customerState: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  gstRate: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  status: SalesOrderStatus;
  shortageQty: number;
  orderDate: string;
  invoiceId: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Invoice {
  id: string;
  ownerId: string;
  invoiceNo: string;
  orderId: string;
  orderNo: string;
  customerId: string;
  customerName: string;
  customerState: string;
  customerGstin: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  gstRate: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  paymentStatus: 'unpaid' | 'partial' | 'paid';
  invoiceDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Payment {
  id: string;
  ownerId: string;
  receiptNo: string;
  invoiceId: string;
  invoiceNo: string;
  customerId: string;
  customerName: string;
  amount: number;
  paymentMode: 'NEFT' | 'UPI' | 'Cash' | 'Cheque';
  referenceNo: string;
  paymentDate: string;
  notes: string;
  createdAt?: unknown;
}

export type StockTransactionType =
  | 'opening'
  | 'purchase'
  | 'production_consume'
  | 'production_output'
  | 'sales_dispatch'
  | 'wastage';

export interface StockMovement {
  id: string;
  ownerId: string;
  referenceNo: string;
  transactionType: StockTransactionType;
  itemCategory: 'raw_material' | 'packaging' | 'finished_good';
  itemId: string;
  itemName: string;
  unit: string;
  quantityChange: number;
  balanceAfter: number;
  remarks: string;
  movementDate: string;
  createdAt?: unknown;
}
