import { create } from 'zustand';

export interface CartItem {
  itemId: number;
  name: string;
  price: number; // base price + variant adjustment
  quantity: number;
  taxRate: number;
  variantId?: number;
  variantName?: string;
  modifiers: {
    id: number;
    name: string;
    price: number;
  }[];
  notes?: string;
}

interface CartState {
  items: CartItem[];
  orderType: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  tableId: number | null;
  tableName: string | null;
  customerName: string;
  customerPhone: string;
  discountAmount: number;
  discountReason: string;
  
  // Actions
  addItem: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void;
  removeItem: (itemId: number, variantId?: number) => void;
  updateQuantity: (itemId: number, quantity: number, variantId?: number) => void;
  setTable: (tableId: number | null, tableName: string | null) => void;
  setCustomer: (name: string, phone: string) => void;
  setOrderType: (type: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY') => void;
  setDiscount: (amount: number, reason: string) => void;
  clearCart: () => void;
  
  // Computations
  getTotals: () => {
    subtotal: number;
    taxTotal: number;
    discount: number;
    total: number;
  };
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  orderType: 'DINE_IN',
  tableId: null,
  tableName: null,
  customerName: '',
  customerPhone: '',
  discountAmount: 0,
  discountReason: '',

  addItem: (newItem, quantity = 1) => set((state) => {
    const existingIndex = state.items.findIndex(
      (item) => item.itemId === newItem.itemId && item.variantId === newItem.variantId
    );

    let updatedItems = [...state.items];
    if (existingIndex > -1) {
      updatedItems[existingIndex].quantity += quantity;
    } else {
      updatedItems.push({ ...newItem, quantity });
    }

    return { items: updatedItems };
  }),

  removeItem: (itemId, variantId) => set((state) => ({
    items: state.items.filter(
      (item) => !(item.itemId === itemId && item.variantId === variantId)
    ),
  })),

  updateQuantity: (itemId, quantity, variantId) => set((state) => {
    if (quantity <= 0) {
      return {
        items: state.items.filter(
          (item) => !(item.itemId === itemId && item.variantId === variantId)
        ),
      };
    }
    return {
      items: state.items.map((item) =>
        item.itemId === itemId && item.variantId === variantId
          ? { ...item, quantity }
          : item
      ),
    };
  }),

  setTable: (tableId, tableName) => set({ tableId, tableName }),
  
  setCustomer: (customerName, customerPhone) => set({ customerName, customerPhone }),
  
  setOrderType: (orderType) => set((state) => ({
    orderType,
    // Clear table if switching away from DINE_IN
    tableId: orderType === 'DINE_IN' ? state.tableId : null,
    tableName: orderType === 'DINE_IN' ? state.tableName : null,
  })),

  setDiscount: (discountAmount, discountReason) => set({ discountAmount, discountReason }),

  clearCart: () => set({
    items: [],
    tableId: null,
    tableName: null,
    customerName: '',
    customerPhone: '',
    discountAmount: 0,
    discountReason: '',
  }),

  getTotals: () => {
    const { items, discountAmount } = get();
    
    // Subtotal = sum of (price * quantity) + modifiers
    let subtotal = 0;
    let taxTotal = 0;

    items.forEach((item) => {
      const modifierSum = item.modifiers.reduce((sum, mod) => sum + mod.price, 0);
      const itemUnitTotal = item.price + modifierSum;
      const itemSubtotal = itemUnitTotal * item.quantity;
      
      const itemTax = itemSubtotal * (item.taxRate / 100);
      
      subtotal += itemSubtotal;
      taxTotal += itemTax;
    });

    const discount = Math.min(discountAmount, subtotal + taxTotal);
    const total = Math.max(0, subtotal + taxTotal - discount);

    return {
      subtotal: Math.round(subtotal * 100) / 100,
      taxTotal: Math.round(taxTotal * 100) / 100,
      discount: Math.round(discount * 100) / 100,
      total: Math.round(total * 100) / 100,
    };
  },
}));
