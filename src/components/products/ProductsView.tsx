import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Product } from '../../types';
import { formatNaira, formatNumber } from '../../lib/format';
import { EmptyState } from '../ui/EmptyState';

interface ProductsViewProps {
  products: Product[];
  loading: boolean;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (product: Product) => void;
  onRestockProduct: (product: Product) => void;
}

type StockFilter = 'all' | 'in_stock' | 'low' | 'out';

function getProductStatus(product: Product): {
  key: Exclude<StockFilter, 'all'>;
  label: string;
  className: string;
} {
  const qty = Number(product.quantity) || 0;
  const min = Number(product.minThreshold) || 0;

  if (qty <= 0) {
    return { key: 'out', label: 'Out of stock', className: 'text-red-700 font-medium' };
  }
  if (qty <= min) {
    return { key: 'low', label: 'Low stock', className: 'text-amber-700 font-medium' };
  }
  return { key: 'in_stock', label: 'In stock', className: 'text-[#0F624A]' };
}

export function ProductsView({
  products,
  loading,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onRestockProduct,
}: ProductsViewProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))).sort(),
    [products],
  );

  const counts = useMemo(() => {
    let inStock = 0;
    let low = 0;
    let out = 0;
    for (const p of products) {
      const status = getProductStatus(p).key;
      if (status === 'in_stock') inStock += 1;
      else if (status === 'low') low += 1;
      else out += 1;
    }
    return { all: products.length, in_stock: inStock, low, out };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
        const status = getProductStatus(p).key;
        if (stockFilter !== 'all' && status !== stockFilter) return false;
        if (q) {
          return (
            p.name.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            (p.sku ?? '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, search, selectedCategory, stockFilter]);

  const filterTabs: { id: StockFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'in_stock', label: 'In Stock', count: counts.in_stock },
    { id: 'low', label: 'Low Stock', count: counts.low },
    { id: 'out', label: 'Out of Stock', count: counts.out },
  ];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Product Catalog</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {formatNumber(products.length)} item{products.length === 1 ? '' : 's'} tracked across{' '}
            {categories.length} categor{categories.length === 1 ? 'y' : 'ies'}
          </p>
        </div>
        <button
          type="button"
          onClick={onAddProduct}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F624A] hover:bg-[#0C4F3C] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      {/* Filters + Product List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col xl:flex-row gap-3 xl:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name, SKU, or category..."
              aria-label="Search products"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filter by category"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="All">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
              {filterTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStockFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    stockFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Loading / Empty / Data */}
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-11 bg-slate-50 rounded-md animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            title="Your product list is empty"
            description="Add the goods you sell in your shop—along with buying price, selling price, and minimum stock alert levels."
            actionLabel="Add first product"
            onAction={onAddProduct}
            showIllustration
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No matching products"
            description="Try clearing your search term or switching category and stock filters."
            actionLabel="Show all products"
            onAction={() => {
              setSearch('');
              setSelectedCategory('All');
              setStockFilter('all');
            }}
          />
        ) : (
          <>
            {/* Mobile Card Layout (keeps Edit & Delete always visible) */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {filtered.map((product) => {
                const status = getProductStatus(product);
                return (
                  <li key={product.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {product.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {product.category}
                          {product.sku ? ` · ${product.sku}` : ''} · Per {product.unit}
                        </div>
                      </div>
                      <span className={`text-xs whitespace-nowrap shrink-0 ${status.className}`}>
                        {status.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="text-slate-500 block">Buying</span>
                        <span className="font-mono tabular-nums text-slate-700 font-medium">
                          {formatNaira(product.buyingPrice)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Selling</span>
                        <span className="font-mono tabular-nums text-slate-900 font-semibold">
                          {formatNaira(product.sellingPrice)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">In Stock</span>
                        <span className="font-mono tabular-nums text-slate-900 font-semibold">
                          {formatNumber(product.quantity)} / Min {formatNumber(product.minThreshold)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onRestockProduct(product)}
                        className="px-3 py-2 text-xs font-medium text-[#0F624A] border border-slate-200 hover:bg-[#EFFAF5] rounded-lg transition-colors whitespace-nowrap"
                      >
                        Restock
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditProduct(product)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProduct(product)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Desktop Table Layout with clearly labeled Edit & Delete buttons */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Product</th>
                    <th className="py-3 px-3 whitespace-nowrap">Category</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Buying</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Selling</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Stock</th>
                    <th className="py-3 px-3 whitespace-nowrap">Status</th>
                    <th className="py-3 px-5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((product) => {
                    const status = getProductStatus(product);
                    return (
                      <tr key={product.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-5 min-w-[160px]">
                          <div className="font-medium text-slate-900">{product.name}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {product.sku ? `${product.sku} · ` : ''}Per {product.unit} · Min{' '}
                            {formatNumber(product.minThreshold)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                          {product.category}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatNaira(product.buyingPrice)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {formatNaira(product.sellingPrice)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {formatNumber(product.quantity)}
                        </td>
                        <td className={`py-3 px-3 text-xs whitespace-nowrap ${status.className}`}>
                          {status.label}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onRestockProduct(product)}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#0F624A] border border-slate-200 hover:bg-[#EFFAF5] rounded-md transition-colors whitespace-nowrap"
                            >
                              Restock
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditProduct(product)}
                              aria-label={`Edit ${product.name}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteProduct(product)}
                              aria-label={`Delete ${product.name}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
