import * as React from 'react';
import type { CartItem } from '@/types';

const STORAGE_KEY = 'storefront.cart.v1';
// Read-only migration key: sessions created before the generic rename keep their bag.
const LEGACY_STORAGE_KEY = 'northline.cart.v1';

interface CartContextValue {
  items: CartItem[];
  count: number;
  subtotal: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
}

const CartContext = React.createContext<CartContextValue | null>(null);

function readCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is CartItem => {
      if (!entry || typeof entry !== 'object') return false;
      const item = entry as Partial<CartItem>;
      return (
        typeof item.variantId === 'string' &&
        typeof item.name === 'string' &&
        typeof item.unitPriceVnd === 'number' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
      );
    });
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<CartItem[]>(() => readCart());
  const [isOpen, setIsOpen] = React.useState(false);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // A full or blocked localStorage must not break the storefront.
    }
  }, [items]);

  const addItem = React.useCallback((input: Omit<CartItem, 'quantity'> & { quantity?: number }) => {
    const quantity = Math.max(1, Math.min(input.quantity ?? 1, input.maxQty || 10));
    setItems((current) => {
      const existing = current.find((item) => item.variantId === input.variantId);
      if (existing) {
        return current.map((item) =>
          item.variantId === input.variantId
            ? { ...item, quantity: Math.min(item.quantity + quantity, item.maxQty || 10) }
            : item,
        );
      }
      return [...current, { ...input, quantity }];
    });
    setIsOpen(true);
  }, []);

  const updateQuantity = React.useCallback((variantId: string, quantity: number) => {
    setItems((current) =>
      current.map((item) =>
        item.variantId === variantId
          ? { ...item, quantity: Math.max(1, Math.min(quantity, item.maxQty || 10)) }
          : item,
      ),
    );
  }, []);

  const removeItem = React.useCallback((variantId: string) => {
    setItems((current) => current.filter((item) => item.variantId !== variantId));
  }, []);

  const clearCart = React.useCallback(() => setItems([]), []);

  const subtotal = items.reduce((sum, item) => sum + item.unitPriceVnd * item.quantity, 0);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);

  const value: CartContextValue = {
    items,
    count,
    subtotal,
    isOpen,
    openCart: () => setIsOpen(true),
    closeCart: () => setIsOpen(false),
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = React.useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
