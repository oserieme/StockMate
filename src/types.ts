import { Timestamp } from 'firebase/firestore';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export type AppView =
  | 'dashboard'
  | 'products'
  | 'inventory'
  | 'sales'
  | 'reports'
  | 'settings';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export const LIMITS = {
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 100,
  EMAIL_MIN: 3,
  EMAIL_MAX: 200,
  BUSINESS_NAME_MIN: 2,
  BUSINESS_NAME_MAX: 120,
  PHONE_MAX: 40,
  ADDRESS_MAX: 240,
  PRODUCT_NAME_MIN: 1,
  PRODUCT_NAME_MAX: 120,
  SKU_MAX: 60,
  CATEGORY_MAX: 60,
  UNIT_MAX: 30,
  NOTE_MAX: 240,
  CUSTOMER_NAME_MAX: 120,
  RECEIPT_MAX: 40,
  MAX_PRICE: 100_000_000,
  MAX_QTY: 10_000_000,
  MAX_SALE_ITEMS: 50,
} as const;

export const BUSINESS_CATEGORIES = [
  'Provision Store',
  'Mini-Mart',
  'Supermarket',
  'Pharmacy',
  'Electronics',
  'Clothing & Retail',
  'Wholesale & Depot',
  'General Retail',
] as const;

export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number];

export const DEFAULT_PRODUCT_CATEGORIES = [
  'Beverages',
  'Grains & Staples',
  'Dairy & Breakfast',
  'Snacks & Biscuits',
  'Cooking Oil & Spices',
  'Canned & Packaged',
  'Toiletries & Household',
  'Personal Care',
  'General',
] as const;

export const PRODUCT_UNITS = [
  'pcs',
  'pack',
  'carton',
  'bottle',
  'can',
  'tin',
  'sachet',
  'bag',
  'kg',
  'litre',
  'box',
  'roll',
] as const;

export const PAYMENT_METHODS = ['Cash', 'Transfer', 'POS Card'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type MovementType = 'initial' | 'restock' | 'sale' | 'adjustment';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  defaultBusinessId?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Business {
  id: string;
  ownerId: string;
  name: string;
  category: BusinessCategory;
  currency: 'NGN';
  phone?: string;
  address?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  /** Client-only flag indicating this business document is confirmed on the Firestore server. */
  serverConfirmed?: boolean;
}

export interface Product {
  id: string;
  businessId: string;
  ownerId: string;
  name: string;
  sku?: string;
  category: string;
  unit: string;
  buyingPrice: number;
  sellingPrice: number;
  quantity: number;
  minThreshold: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface StockMovement {
  id: string;
  businessId: string;
  ownerId: string;
  productId: string;
  productName: string;
  type: MovementType;
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  unitCost?: number;
  referenceId?: string;
  note: string;
  createdAt?: Timestamp | null;
}

export interface SaleItem {
  productId: string;
  productName: string;
  unit: string;
  quantity: number;
  buyingPriceAtSale: number;
  sellingPriceAtSale: number;
  lineTotal: number;
  lineProfit: number;
}

export interface Sale {
  id: string;
  businessId: string;
  ownerId: string;
  receiptNumber: string;
  customerName?: string;
  paymentMethod: PaymentMethod;
  items: SaleItem[];
  totalAmount: number;
  totalCost: number;
  grossProfit: number;
  totalUnits: number;
  note: string;
  createdAt?: Timestamp | null;
  /** Client-only flag indicating this sale write has not yet been confirmed by the Firestore server. */
  isPending?: boolean;
}

export interface ProductFormInput {
  name: string;
  sku: string;
  category: string;
  unit: string;
  buyingPrice: number;
  sellingPrice: number;
  quantity: number;
  minThreshold: number;
}

export interface BusinessFormInput {
  name: string;
  category: BusinessCategory;
  phone: string;
  address: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}
