import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  BusinessFormInput,
  CartItem,
  ID_PATTERN,
  LIMITS,
  MovementType,
  OperationType,
  PaymentMethod,
  Product,
  ProductFormInput,
  SaleItem,
} from '../types';
import { auth, db, handleFirestoreError } from './firebase';
import { clampString, generateReceiptNumber, roundMoney } from './format';

function requireUid(): string {
  const user = auth.currentUser;
  if (!user?.uid) {
    throw new Error('You must be signed in to perform this action.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before making changes.');
  }
  return user.uid;
}

function requireBusinessId(businessId: string): string {
  const trimmed = (businessId || '').trim();
  if (!trimmed || !ID_PATTERN.test(trimmed)) {
    throw new Error('No valid active business selected. Please select or register a business first.');
  }
  return trimmed;
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string,
): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    const safeName = clampString(displayName || email.split('@')[0] || 'Shop Owner', LIMITS.DISPLAY_NAME_MAX);
    const safeEmail = clampString(email, LIMITS.EMAIL_MAX);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: safeName,
        email: safeEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function setDefaultBusinessId(uid: string, businessId: string): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      defaultBusinessId: businessId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function createBusiness(input: BusinessFormInput): Promise<string> {
  const uid = requireUid();
  const bizRef = doc(collection(db, 'businesses'));
  const name = clampString(input.name, LIMITS.BUSINESS_NAME_MAX);
  if (name.length < LIMITS.BUSINESS_NAME_MIN) {
    throw new Error('Business name must be at least 2 characters.');
  }
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      name,
      category: input.category,
      currency: 'NGN',
      phone: clampString(input.phone, LIMITS.PHONE_MAX),
      address: clampString(input.address, LIMITS.ADDRESS_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(bizRef, payload);
    return bizRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `businesses/${bizRef.id}`);
  }
}

export async function updateBusiness(businessId: string, input: BusinessFormInput): Promise<void> {
  requireUid();
  const name = clampString(input.name, LIMITS.BUSINESS_NAME_MAX);
  if (name.length < LIMITS.BUSINESS_NAME_MIN) {
    throw new Error('Business name must be at least 2 characters.');
  }
  const ref = doc(db, 'businesses', businessId);
  try {
    await updateDoc(ref, {
      name,
      category: input.category,
      phone: clampString(input.phone, LIMITS.PHONE_MAX),
      address: clampString(input.address, LIMITS.ADDRESS_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `businesses/${businessId}`);
  }
}

export async function deleteBusiness(businessId: string): Promise<void> {
  requireUid();
  const ref = doc(db, 'businesses', businessId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `businesses/${businessId}`);
  }
}

function validateProductNumbers(input: {
  buyingPrice: number;
  sellingPrice: number;
  quantity?: number;
  minThreshold: number;
}): void {
  if (!Number.isFinite(input.buyingPrice) || input.buyingPrice < 0 || input.buyingPrice > LIMITS.MAX_PRICE) {
    throw new Error('Buying price must be a valid non-negative amount.');
  }
  if (!Number.isFinite(input.sellingPrice) || input.sellingPrice < 0 || input.sellingPrice > LIMITS.MAX_PRICE) {
    throw new Error('Selling price must be a valid non-negative amount.');
  }
  if (
    input.quantity !== undefined &&
    (!Number.isFinite(input.quantity) || input.quantity < 0 || input.quantity > LIMITS.MAX_QTY)
  ) {
    throw new Error('Stock quantity must be a valid non-negative number.');
  }
  if (
    !Number.isFinite(input.minThreshold) ||
    input.minThreshold < 0 ||
    input.minThreshold > LIMITS.MAX_QTY
  ) {
    throw new Error('Minimum stock threshold must be a valid non-negative number.');
  }
}

export async function addProductWithInitialStock(
  businessId: string,
  input: ProductFormInput,
): Promise<string> {
  const uid = requireUid();
  const safeBusinessId = requireBusinessId(businessId);
  const name = clampString(input.name, LIMITS.PRODUCT_NAME_MAX);
  const category = clampString(input.category, LIMITS.CATEGORY_MAX);
  const unit = clampString(input.unit || 'pcs', LIMITS.UNIT_MAX);
  const sku = clampString(input.sku, LIMITS.SKU_MAX);

  if (!name) throw new Error('Product name is required.');
  if (!category) throw new Error('Product category is required.');
  validateProductNumbers(input);

  const productRef = doc(collection(db, 'businesses', safeBusinessId, 'products'));
  const buyingPrice = roundMoney(input.buyingPrice);
  const sellingPrice = roundMoney(input.sellingPrice);
  const quantity = Math.floor(input.quantity);
  const minThreshold = Math.floor(input.minThreshold);

  try {
    const batch = writeBatch(db);
    batch.set(productRef, {
      businessId: safeBusinessId,
      ownerId: uid,
      name,
      sku,
      category,
      unit,
      buyingPrice,
      sellingPrice,
      quantity,
      minThreshold,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (quantity > 0) {
      const movementRef = doc(collection(db, 'businesses', safeBusinessId, 'movements'));
      batch.set(movementRef, {
        businessId: safeBusinessId,
        ownerId: uid,
        productId: productRef.id,
        productName: name,
        type: 'initial' as MovementType,
        quantityChange: quantity,
        quantityBefore: 0,
        quantityAfter: quantity,
        unitCost: buyingPrice,
        note: 'Opening stock added when creating product',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return productRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `businesses/${safeBusinessId}/products`);
  }
}

export async function updateProductDetails(
  businessId: string,
  productId: string,
  input: Omit<ProductFormInput, 'quantity'>,
): Promise<void> {
  requireUid();
  const safeBusinessId = requireBusinessId(businessId);
  const name = clampString(input.name, LIMITS.PRODUCT_NAME_MAX);
  const category = clampString(input.category, LIMITS.CATEGORY_MAX);
  const unit = clampString(input.unit || 'pcs', LIMITS.UNIT_MAX);
  const sku = clampString(input.sku, LIMITS.SKU_MAX);

  if (!name) throw new Error('Product name is required.');
  if (!category) throw new Error('Product category is required.');
  validateProductNumbers(input);

  const ref = doc(db, 'businesses', safeBusinessId, 'products', productId);
  try {
    await updateDoc(ref, {
      name,
      sku,
      category,
      unit,
      buyingPrice: roundMoney(input.buyingPrice),
      sellingPrice: roundMoney(input.sellingPrice),
      minThreshold: Math.floor(input.minThreshold),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `businesses/${safeBusinessId}/products/${productId}`,
    );
  }
}

export async function deleteProduct(businessId: string, productId: string): Promise<void> {
  requireUid();
  const safeBusinessId = requireBusinessId(businessId);
  const ref = doc(db, 'businesses', safeBusinessId, 'products', productId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `businesses/${safeBusinessId}/products/${productId}`,
    );
  }
}

export async function recordStockMovement(
  businessId: string,
  productId: string,
  params: {
    type: 'restock' | 'adjustment';
    quantityChange: number;
    note: string;
    newBuyingPrice?: number;
  },
): Promise<void> {
  const uid = requireUid();
  if (!Number.isFinite(params.quantityChange) || params.quantityChange === 0) {
    throw new Error('Quantity change must be a non-zero number.');
  }
  const change = Math.trunc(params.quantityChange);
  const productRef = doc(db, 'businesses', businessId, 'products', productId);
  const movementRef = doc(collection(db, 'businesses', businessId, 'movements'));
  const note = clampString(
    params.note || (params.type === 'restock' ? 'Incoming stock received' : 'Manual stock adjustment'),
    LIMITS.NOTE_MAX,
  );

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(productRef);
      if (!snap.exists()) {
        throw new Error('This product no longer exists.');
      }
      const data = snap.data() as Omit<Product, 'id'>;
      const quantityBefore = Number(data.quantity) || 0;
      const quantityAfter = quantityBefore + change;

      if (quantityAfter < 0) {
        throw new Error(
          `Cannot reduce stock below zero. Available stock for ${data.name} is ${quantityBefore} ${data.unit}.`,
        );
      }
      if (quantityAfter > LIMITS.MAX_QTY) {
        throw new Error('Stock quantity exceeds the maximum supported limit.');
      }

      const updatePayload: Record<string, unknown> = {
        quantity: quantityAfter,
        updatedAt: serverTimestamp(),
      };

      let unitCost = data.buyingPrice;
      if (
        params.type === 'restock' &&
        params.newBuyingPrice !== undefined &&
        Number.isFinite(params.newBuyingPrice) &&
        params.newBuyingPrice >= 0 &&
        params.newBuyingPrice <= LIMITS.MAX_PRICE
      ) {
        unitCost = roundMoney(params.newBuyingPrice);
        updatePayload.buyingPrice = unitCost;
      }

      tx.update(productRef, updatePayload);
      tx.set(movementRef, {
        businessId,
        ownerId: uid,
        productId,
        productName: clampString(data.name, LIMITS.PRODUCT_NAME_MAX),
        type: params.type,
        quantityChange: change,
        quantityBefore,
        quantityAfter,
        unitCost,
        note,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Cannot reduce stock') ||
        error.message.includes('no longer exists') ||
        error.message.includes('exceeds the maximum'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `businesses/${businessId}/movements`);
  }
}

export async function createSaleTransaction(
  businessId: string,
  params: {
    cart: CartItem[];
    customerName: string;
    paymentMethod: PaymentMethod;
    note: string;
  },
): Promise<{ saleId: string; receiptNumber: string }> {
  const uid = requireUid();
  if (params.cart.length === 0) {
    throw new Error('Add at least one product to record a sale.');
  }
  if (params.cart.length > LIMITS.MAX_SALE_ITEMS) {
    throw new Error(`A single receipt can contain up to ${LIMITS.MAX_SALE_ITEMS} products.`);
  }

  // Validate unique items and positive quantities
  const merged = new Map<string, number>();
  for (const item of params.cart) {
    const qty = Math.floor(item.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error(`Invalid quantity for ${item.product.name}.`);
    }
    merged.set(item.product.id, (merged.get(item.product.id) ?? 0) + qty);
  }

  const productEntries = Array.from(merged.entries());
  const saleRef = doc(collection(db, 'businesses', businessId, 'sales'));
  const receiptNumber = clampString(generateReceiptNumber(), LIMITS.RECEIPT_MAX);
  const customerName = clampString(params.customerName, LIMITS.CUSTOMER_NAME_MAX);
  const note = clampString(params.note, LIMITS.NOTE_MAX);

  try {
    await runTransaction(db, async (tx) => {
      // Phase 1: Read all live product documents first (Firestore transaction rule)
      const productDocs = await Promise.all(
        productEntries.map(([productId]) =>
          tx.get(doc(db, 'businesses', businessId, 'products', productId)),
        ),
      );

      const saleItems: SaleItem[] = [];
      let totalAmount = 0;
      let totalCost = 0;
      let totalUnits = 0;

      const updates: {
        ref: ReturnType<typeof doc>;
        newQty: number;
        oldQty: number;
        productId: string;
        productName: string;
        buyingPrice: number;
      }[] = [];

      // Phase 2: Validate stock strictly against live DB quantities & snapshot prices
      for (let i = 0; i < productEntries.length; i++) {
        const [productId, requestedQty] = productEntries[i];
        const snap = productDocs[i];
        if (!snap.exists()) {
          throw new Error('One of the selected products is no longer available in your catalog.');
        }

        const data = snap.data() as Omit<Product, 'id'>;
        const available = Number(data.quantity) || 0;
        if (available < requestedQty) {
          throw new Error(
            `Not enough stock for ${data.name}. Available: ${available} ${data.unit}, Requested: ${requestedQty}.`,
          );
        }

        const buyingPriceAtSale = roundMoney(Number(data.buyingPrice) || 0);
        const sellingPriceAtSale = roundMoney(Number(data.sellingPrice) || 0);
        const lineTotal = roundMoney(sellingPriceAtSale * requestedQty);
        const lineCost = roundMoney(buyingPriceAtSale * requestedQty);
        const lineProfit = roundMoney((sellingPriceAtSale - buyingPriceAtSale) * requestedQty);

        saleItems.push({
          productId,
          productName: clampString(data.name, LIMITS.PRODUCT_NAME_MAX),
          unit: clampString(data.unit || 'pcs', LIMITS.UNIT_MAX),
          quantity: requestedQty,
          buyingPriceAtSale,
          sellingPriceAtSale,
          lineTotal,
          lineProfit,
        });

        totalAmount = roundMoney(totalAmount + lineTotal);
        totalCost = roundMoney(totalCost + lineCost);
        totalUnits += requestedQty;

        updates.push({
          ref: snap.ref,
          newQty: available - requestedQty,
          oldQty: available,
          productId,
          productName: clampString(data.name, LIMITS.PRODUCT_NAME_MAX),
          buyingPrice: buyingPriceAtSale,
        });
      }

      const grossProfit = roundMoney(
        saleItems.reduce((sum, item) => roundMoney(sum + item.lineProfit), 0),
      );

      // Phase 3: Apply all writes atomically
      for (const u of updates) {
        tx.update(u.ref, {
          quantity: u.newQty,
          updatedAt: serverTimestamp(),
        });

        const movementRef = doc(collection(db, 'businesses', businessId, 'movements'));
        tx.set(movementRef, {
          businessId,
          ownerId: uid,
          productId: u.productId,
          productName: u.productName,
          type: 'sale' as MovementType,
          quantityChange: -(u.oldQty - u.newQty),
          quantityBefore: u.oldQty,
          quantityAfter: u.newQty,
          unitCost: u.buyingPrice,
          referenceId: saleRef.id,
          note: customerName ? `Sale ${receiptNumber} to ${customerName}` : `Sale ${receiptNumber}`,
          createdAt: serverTimestamp(),
        });
      }

      tx.set(saleRef, {
        businessId,
        ownerId: uid,
        receiptNumber,
        customerName,
        paymentMethod: params.paymentMethod,
        items: saleItems,
        totalAmount,
        totalCost,
        grossProfit,
        totalUnits,
        note,
        createdAt: serverTimestamp(),
      });
    });

    return { saleId: saleRef.id, receiptNumber };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Not enough stock') ||
        error.message.includes('no longer available') ||
        error.message.includes('Add at least one'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `businesses/${businessId}/sales`);
  }
}
