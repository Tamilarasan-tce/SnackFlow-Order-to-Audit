/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FirebaseProvider, useFirebaseAuth } from './firebase/FirebaseContext';
import { SignInScreen } from './components/SignInScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ToastContainer, ToastMessage } from './components/Toast';
import { useErpData } from './hooks/useErpData';
import { ErpModuleId } from './types/erp';
import { clearAndSeedBenchmarkDataset } from './services/erpService';
import { DashboardView } from './modules/DashboardView';
import { MasterDataView } from './modules/MasterDataView';
import { ProductionView } from './modules/ProductionView';
import { InventoryView } from './modules/InventoryView';
import { SalesBillingView } from './modules/SalesBillingView';
import { ReportsView } from './modules/ReportsView';

function ErpWorkspace() {
  const { authReady, user, authError, signInWithGoogle, signOutUser } =
    useFirebaseAuth();
  const [activeModule, setActiveModule] = useState<ErpModuleId>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const erpData = useErpData(authReady, user);

  const notify = useCallback(
    (type: 'ok' | 'err', title: string, detail?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, detail }]);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Initializing workspace...
      </div>
    );
  }

  if (!user) {
    return <SignInScreen onSignIn={signInWithGoogle} error={authError} />;
  }

  const handleSeedBenchmark = async () => {
    setSeeding(true);
    try {
      await clearAndSeedBenchmarkDataset(user.uid);
      notify(
        'ok',
        'Benchmark Dataset Loaded',
        'Opening balances, 60 kg flour purchase, Batch #1 variance, Retailer A invoice, and Distributor B shortage are synced.'
      );
    } catch (err) {
      notify(
        'err',
        'Benchmark Seed Failed',
        err instanceof Error ? err.message : 'Failed to load benchmark dataset.'
      );
    } finally {
      setSeeding(false);
    }
  };

  const varianceAlertCount = erpData.productionRuns.filter(
    (r) => r.hasVarianceAlert
  ).length;
  const insufficientOrderCount = erpData.salesOrders.filter(
    (o) => o.status === 'insufficient_stock'
  ).length;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        varianceAlertCount={varianceAlertCount}
        insufficientOrderCount={insufficientOrderCount}
        workspace={erpData.workspace}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeModule={activeModule}
          userEmail={user.email}
          seeding={seeding}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onSeedBenchmark={handleSeedBenchmark}
          onSignOut={signOutUser}
        />

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeModule === 'dashboard' && (
            <DashboardView
              data={erpData}
              seeding={seeding}
              onSeedBenchmark={handleSeedBenchmark}
              onNavigate={setActiveModule}
            />
          )}
          {activeModule === 'master-data' && (
            <MasterDataView uid={user.uid} data={erpData} onNotify={notify} />
          )}
          {activeModule === 'production' && (
            <ProductionView uid={user.uid} data={erpData} onNotify={notify} />
          )}
          {activeModule === 'inventory' && (
            <InventoryView uid={user.uid} data={erpData} onNotify={notify} />
          )}
          {activeModule === 'sales-billing' && (
            <SalesBillingView
              uid={user.uid}
              data={erpData}
              onNotify={notify}
              onGoToProduction={() => setActiveModule('production')}
            />
          )}
          {activeModule === 'reports' && <ReportsView data={erpData} />}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <ErpWorkspace />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
