import React, { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider, useToast } from './components/ui/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/auth/AuthScreen';
import { VerifyEmailScreen } from './components/auth/VerifyEmailScreen';
import { OnboardingScreen } from './components/onboarding/OnboardingScreen';
import { BusinessModal } from './components/onboarding/BusinessModal';
import { AppShell } from './components/layout/AppShell';
import { DashboardView } from './components/dashboard/DashboardView';
import { ProductsView } from './components/products/ProductsView';
import { ProductModal } from './components/products/ProductModal';
import { InventoryView } from './components/inventory/InventoryView';
import { StockMovementModal } from './components/inventory/StockMovementModal';
import { SalesView } from './components/sales/SalesView';
import { ReceiptModal } from './components/sales/ReceiptModal';
import { ReportsView } from './components/reports/ReportsView';
import { SettingsView } from './components/settings/SettingsView';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { db, formatReadableError, reportFirestoreError } from './lib/firebase';
import {
  addProductWithInitialStock,
  createSaleTransaction,
  deleteProduct,
  recordStockMovement,
  updateProductDetails,
} from './lib/db';
import { getDayKey, getSaleDate } from './lib/salesAnalytics';
import {
  AppView,
  Business,
  BusinessFormInput,
  CartItem,
  OperationType,
  PaymentMethod,
  Product,
  ProductFormInput,
  Sale,
  StockMovement,
} from './types';

function Workspace() {
  const {
    user,
    authReady,
    emailVerified,
    businesses,
    businessesLoading,
    activeBusiness,
    createBusiness,
    updateBusiness,
  } = useAuth();
  const { showToast } = useToast();

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [listenerVersion, setListenerVersion] = useState(0);
  const [todayKey, setTodayKey] = useState(() => getDayKey(new Date()));

  // Keep Dashboard and Reports aligned on the same local calendar day across midnight
  useEffect(() => {
    const syncDay = () => {
      const next = getDayKey(new Date());
      setTodayKey((prev) => (prev === next ? prev : next));
    };
    const interval = window.setInterval(syncDay, 60_000);
    window.addEventListener('focus', syncDay);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncDay);
    };
  }, []);

  // Modals state
  const [businessModalOpen, setBusinessModalOpen] = useState(false);
  const [editingBusiness, setEditingBusiness] = useState<Business | null>(null);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [restockTarget, setRestockTarget] = useState<Product | null>(null);

  const [viewingSale, setViewingSale] = useState<Sale | null>(null);

  const uid = user?.uid ?? null;
  const businessId = activeBusiness?.id ?? null;
  const businessReady = Boolean(activeBusiness?.serverConfirmed);

  // Subscribe to business subcollections only once the parent business exists on the server
  useEffect(() => {
    // Always clear previous business data immediately so totals never leak across businesses
    setProducts([]);
    setSales([]);
    setMovements([]);
    setDataError(null);

    if (!authReady || !uid || !emailVerified || !businessId) {
      setDataLoading(false);
      return;
    }

    if (!businessReady) {
      setDataLoading(true);
      return;
    }

    setDataLoading(true);
    let productsLoaded = false;
    let salesLoaded = false;
    const markReady = () => {
      if (productsLoaded && salesLoaded) setDataLoading(false);
    };

    const productsPath = `businesses/${businessId}/products`;
    const productsQuery = query(
      collection(db, productsPath),
      where('ownerId', '==', uid),
      where('businessId', '==', businessId),
      limit(500),
    );
    const unsubProducts = onSnapshot(
      productsQuery,
      (snap) => {
        setProducts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })),
        );
        productsLoaded = true;
        setDataError((prev) => (prev?.includes(productsPath) ? null : prev));
        markReady();
      },
      (err) => {
        setDataLoading(false);
        const msg = reportFirestoreError(err, OperationType.LIST, productsPath);
        setDataError(msg);
      },
    );

    const salesPath = `businesses/${businessId}/sales`;
    const salesQuery = query(
      collection(db, salesPath),
      where('ownerId', '==', uid),
      where('businessId', '==', businessId),
      limit(1000),
    );
    const unsubSales = onSnapshot(
      salesQuery,
      { includeMetadataChanges: true },
      (snap) => {
        const now = new Date();
        const list: Sale[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Sale, 'id' | 'isPending'>),
          isPending: d.metadata.hasPendingWrites,
        }));
        list.sort((a, b) => {
          const tA = getSaleDate(a, now)?.getTime() ?? 0;
          const tB = getSaleDate(b, now)?.getTime() ?? 0;
          return tB - tA;
        });
        setSales(list);
        salesLoaded = true;
        setDataError((prev) => (prev?.includes(salesPath) ? null : prev));
        markReady();
      },
      (err) => {
        setDataLoading(false);
        const msg = reportFirestoreError(err, OperationType.LIST, salesPath);
        setDataError(msg);
      },
    );

    const movementsPath = `businesses/${businessId}/movements`;
    const movementsQuery = query(
      collection(db, movementsPath),
      where('ownerId', '==', uid),
      where('businessId', '==', businessId),
      limit(250),
    );
    const unsubMovements = onSnapshot(
      movementsQuery,
      (snap) => {
        const list: StockMovement[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StockMovement, 'id'>),
        }));
        list.sort((a, b) => (b.createdAt?.toMillis?.() ?? Date.now()) - (a.createdAt?.toMillis?.() ?? Date.now()));
        setMovements(list);
        setDataError((prev) => (prev?.includes(movementsPath) ? null : prev));
      },
      (err) => {
        const msg = reportFirestoreError(err, OperationType.LIST, movementsPath);
        setDataError(msg);
      },
    );

    return () => {
      unsubProducts();
      unsubSales();
      unsubMovements();
    };
  }, [authReady, uid, emailVerified, businessId, businessReady, listenerVersion]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.quantity <= p.minThreshold).length,
    [products],
  );

  const productCategories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))).sort(),
    [products],
  );

  // Handlers
  const handleSaveBusiness = async (input: BusinessFormInput) => {
    if (editingBusiness) {
      await updateBusiness(editingBusiness.id, input);
      showToast('Business profile updated.', 'success');
    } else {
      await createBusiness(input);
      showToast(`Registered "${input.name}".`, 'success');
      setActiveView('dashboard');
    }
  };

  const handleSaveProduct = async (input: ProductFormInput, existing?: Product | null) => {
    if (!businessId) {
      throw new Error('No active business selected. Please select or register a business first.');
    }
    if (!businessReady) {
      throw new Error('Your business workspace is still finishing setup. Please try again in a moment.');
    }
    if (existing) {
      await updateProductDetails(businessId, existing.id, input);
      showToast(`Updated "${input.name}".`, 'success');
    } else {
      await addProductWithInitialStock(businessId, input);
      if (dataError) {
        setListenerVersion((v) => v + 1);
      }
      showToast(`Added "${input.name}" to catalog.`, 'success');
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!businessId || !deletingProduct) return;
    setDeletingLoading(true);
    try {
      await deleteProduct(businessId, deletingProduct.id);
      showToast(`Deleted "${deletingProduct.name}".`, 'success');
      setDeletingProduct(null);
    } catch (err) {
      showToast(formatReadableError(err), 'error');
    } finally {
      setDeletingLoading(false);
    }
  };

  const handleStockMovement = async (
    productId: string,
    params: {
      type: 'restock' | 'adjustment';
      quantityChange: number;
      note: string;
      newBuyingPrice?: number;
    },
  ) => {
    if (!businessId) {
      throw new Error('No active business selected. Please select or register a business first.');
    }
    await recordStockMovement(businessId, productId, params);
    if (dataError) {
      setListenerVersion((v) => v + 1);
    }
    showToast(
      params.type === 'restock' ? 'Incoming stock recorded.' : 'Stock adjustment saved.',
      'success',
    );
  };

  const handleCompleteSale = async (params: {
    cart: CartItem[];
    customerName: string;
    paymentMethod: PaymentMethod;
    note: string;
  }) => {
    if (!businessId) throw new Error('No active business selected.');
    const result = await createSaleTransaction(businessId, params);
    if (dataError) {
      setListenerVersion((v) => v + 1);
    }
    showToast(`Sale ${result.receiptNumber} recorded and stock updated.`, 'success');
    return result;
  };

  // Auth & readiness gates
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-600 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#0F624A]" />
          Loading StockMate...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!emailVerified) {
    return <VerifyEmailScreen />;
  }

  if (businessesLoading && businesses.length === 0) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-600 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#0F624A]" />
          Loading your businesses...
        </div>
      </div>
    );
  }

  if (businesses.length === 0) {
    return <OnboardingScreen />;
  }

  return (
    <>
      <AppShell
        activeView={activeView}
        onNavigate={setActiveView}
        onOpenNewBusiness={() => {
          setEditingBusiness(null);
          setBusinessModalOpen(true);
        }}
        lowStockCount={lowStockCount}
      >
        {dataError && (
          <div
            role="alert"
            className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
              <span>{dataError}</span>
            </div>
            <button
              type="button"
              onClick={() => setListenerVersion((v) => v + 1)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-800 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry sync
            </button>
          </div>
        )}

        {activeView === 'dashboard' && (
          <DashboardView
            products={products}
            sales={sales}
            todayKey={todayKey}
            loading={dataLoading}
            onNavigate={setActiveView}
            onQuickAddProduct={() => {
              setEditingProduct(null);
              setProductModalOpen(true);
            }}
            onQuickRestock={(prod) => {
              setRestockTarget(prod);
              setRestockModalOpen(true);
            }}
            onViewSale={(sale) => setViewingSale(sale)}
          />
        )}

        {activeView === 'products' && (
          <ProductsView
            products={products}
            loading={dataLoading}
            onAddProduct={() => {
              setEditingProduct(null);
              setProductModalOpen(true);
            }}
            onEditProduct={(prod) => {
              setEditingProduct(prod);
              setProductModalOpen(true);
            }}
            onDeleteProduct={(prod) => setDeletingProduct(prod)}
            onRestockProduct={(prod) => {
              setRestockTarget(prod);
              setRestockModalOpen(true);
            }}
          />
        )}

        {activeView === 'inventory' && (
          <InventoryView
            products={products}
            movements={movements}
            loading={dataLoading}
            onOpenRestock={(prod) => {
              setRestockTarget(prod ?? null);
              setRestockModalOpen(true);
            }}
            onAddProduct={() => {
              setEditingProduct(null);
              setProductModalOpen(true);
            }}
          />
        )}

        {activeView === 'sales' && (
          <SalesView
            products={products}
            sales={sales}
            loading={dataLoading}
            onCompleteSale={handleCompleteSale}
            onViewSale={(sale) => setViewingSale(sale)}
            onAddProduct={() => {
              setEditingProduct(null);
              setProductModalOpen(true);
            }}
          />
        )}

        {activeView === 'reports' && (
          <ReportsView
            business={activeBusiness}
            sales={sales}
            todayKey={todayKey}
            loading={dataLoading}
          />
        )}

        {activeView === 'settings' && (
          <SettingsView
            onNewBusiness={() => {
              setEditingBusiness(null);
              setBusinessModalOpen(true);
            }}
            onEditBusiness={(biz) => {
              setEditingBusiness(biz);
              setBusinessModalOpen(true);
            }}
          />
        )}
      </AppShell>

      <BusinessModal
        open={businessModalOpen}
        onClose={() => {
          setBusinessModalOpen(false);
          setEditingBusiness(null);
        }}
        onSubmit={handleSaveBusiness}
        initial={editingBusiness}
      />

      <ProductModal
        open={productModalOpen}
        onClose={() => {
          setProductModalOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleSaveProduct}
        existing={editingProduct}
        categories={productCategories}
      />

      <StockMovementModal
        open={restockModalOpen}
        onClose={() => {
          setRestockModalOpen(false);
          setRestockTarget(null);
        }}
        products={products}
        initialProduct={restockTarget}
        onSubmit={handleStockMovement}
      />

      <ReceiptModal
        sale={viewingSale}
        business={activeBusiness}
        onClose={() => setViewingSale(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        onConfirm={handleConfirmDeleteProduct}
        title="Delete product?"
        description={`Are you sure you want to remove "${deletingProduct?.name}" from your catalog? Past sales receipts containing this product will remain intact.`}
        confirmLabel="Delete Product"
        destructive
        loading={deletingLoading}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <Workspace />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
