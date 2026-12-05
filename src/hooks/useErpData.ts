import { useEffect, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import {
  Bom,
  Customer,
  Invoice,
  Material,
  Payment,
  Product,
  ProductionRun,
  Purchase,
  SalesOrder,
  StockMovement,
  WorkspaceConfig,
} from '../types/erp';
import { ensureUserAndWorkspace } from '../services/erpService';

export interface ErpDataset {
  loading: boolean;
  workspace: WorkspaceConfig | null;
  products: Product[];
  materials: Material[];
  boms: Bom[];
  customers: Customer[];
  purchases: Purchase[];
  productionRuns: ProductionRun[];
  salesOrders: SalesOrder[];
  invoices: Invoice[];
  payments: Payment[];
  stockMovements: StockMovement[];
}

export function useErpData(authReady: boolean, user: User | null): ErpDataset {
  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState<WorkspaceConfig | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [boms, setBoms] = useState<Bom[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [productionRuns, setProductionRuns] = useState<ProductionRun[]>([]);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !user || !uid) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    ensureUserAndWorkspace(user)
      .then((ws) => {
        if (!cancelled) {
          setWorkspace(ws);
        }
      })
      .catch((err) => {
        console.error('Failed to ensure workspace:', err);
      });

    const subscribeCol = <T,>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      onFirstLoad?: () => void
    ) => {
      const q = query(
        collection(db, colName),
        where('ownerId', '==', uid),
        limit(200)
      );
      return onSnapshot(
        q,
        (snapshot) => {
          const rows = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<T, 'id'>),
          })) as T[];
          setter(rows);
          if (onFirstLoad) onFirstLoad();
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, colName);
        }
      );
    };

    const unsubs = [
      subscribeCol<Product>('products', setProducts, () => setLoading(false)),
      subscribeCol<Material>('materials', setMaterials),
      subscribeCol<Bom>('boms', setBoms),
      subscribeCol<Customer>('customers', setCustomers),
      subscribeCol<Purchase>('purchases', setPurchases),
      subscribeCol<ProductionRun>('productionRuns', setProductionRuns),
      subscribeCol<SalesOrder>('salesOrders', setSalesOrders),
      subscribeCol<Invoice>('invoices', setInvoices),
      subscribeCol<Payment>('payments', setPayments),
      subscribeCol<StockMovement>('stockMovements', setStockMovements),
    ];

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid, user]);

  return {
    loading,
    workspace,
    products,
    materials,
    boms,
    customers,
    purchases,
    productionRuns,
    salesOrders,
    invoices,
    payments,
    stockMovements,
  };
}
