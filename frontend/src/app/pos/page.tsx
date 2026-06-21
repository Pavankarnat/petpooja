'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { useCartStore, CartItem } from '@/stores/cart-store';
import { 
  Search, 
  Trash2, 
  Minus, 
  Plus, 
  ArrowLeft, 
  CreditCard, 
  Smartphone, 
  Coins, 
  User, 
  Printer, 
  CheckCircle,
  AlertCircle,
  Loader2,
  Table as TableIcon,
  ChefHat,
  LogOut
} from 'lucide-react';

interface Category {
  id: number;
  name: string;
}

interface MenuItem {
  id: number;
  category_id: number;
  name: string;
  price: number;
  tax_rate: number;
  is_veg: boolean;
  is_available: boolean;
}

interface Table {
  id: number;
  number: number;
  name: string;
  status: 'available' | 'occupied' | 'reserved';
}

export default function PosBillingScreen() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuthStore();
  const cart = useCartStore();
  
  // Local state
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCatId, setActiveCatId] = useState<number | null>(null);
  const [allItems, setAllItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Checkout & Receipt Modal
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<any>(null);

  // Authenticate user
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  // Fetch initial data
  useEffect(() => {
    async function loadPosData() {
      try {
        setLoading(true);
        const [catsData, itemsData, tablesData] = await Promise.all([
          api.get<Category[]>('/menu/categories'),
          api.get<{ items: MenuItem[] }>('/menu/items'),
          api.get<Table[]>('/tables')
        ]);
        
        setCategories(catsData);
        if (catsData.length > 0) {
          setActiveCatId(catsData[0].id);
        }
        setAllItems(itemsData.items || []);
        setTables(tablesData.filter(t => t.status === 'available' || t.status === 'occupied'));
        setError(null);
      } catch (err: any) {
        setError('Failed to initialize POS screen data.');
      } finally {
        setLoading(false);
      }
    }
    loadPosData();
  }, []);

  if (isLoading || !isAuthenticated || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-white">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-500 border-t-transparent" />
          <p className="text-zinc-400 text-sm animate-pulse">Initializing POS Terminal...</p>
        </div>
      </div>
    );
  }

  // Filter items by active category & search query
  const filteredItems = allItems.filter(item => {
    const matchesCat = activeCatId === null || item.category_id === activeCatId;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch && item.is_available;
  });

  const totals = cart.getTotals();

  // Handle Checkout
  const handleCheckout = async (paymentMethod: 'CASH' | 'UPI' | 'CARD') => {
    if (cart.items.length === 0) {
      setError('Cannot checkout empty cart');
      return;
    }
    if (cart.orderType === 'DINE_IN' && !cart.tableId) {
      setError('Please select a table for Dine-in orders');
      return;
    }

    setError(null);
    setPlacingOrder(true);

    try {
      // 1. Create order
      const orderPayload = {
        order_type: cart.orderType.toLowerCase(),
        table_id: cart.tableId,
        customer_name: cart.customerName || undefined,
        customer_phone: cart.customerPhone || undefined,
        notes: cart.items.map(i => i.notes).filter(Boolean).join(', ') || undefined,
        discount_amount: cart.discountAmount,
        discount_reason: cart.discountAmount > 0 ? (cart.discountReason || 'POS Discount') : undefined,
        items: cart.items.map(item => ({
          menu_item_id: item.itemId,
          variant_id: item.variantId || undefined,
          quantity: item.quantity,
          notes: item.notes || undefined,
        }))
      };

      const placedOrder = await api.post<any>('/orders', orderPayload);

      // 2. Process payment immediately
      const paymentPayload = {
        order_id: placedOrder.id,
        amount: totals.total,
        method: paymentMethod.toLowerCase(),
        notes: 'POS Checkout'
      };
      
      const paymentResponse = await api.post<any>('/payments', paymentPayload);
      
      // Update local tables list if DINE_IN to keep table status updated
      if (cart.orderType === 'DINE_IN' && cart.tableId) {
        setTables(tables.map(t => t.id === cart.tableId ? { ...t, status: 'occupied' } : t));
      }

      setCompletedOrder({
        ...placedOrder,
        payment: paymentResponse,
        invoice_number: paymentResponse.invoice_number,
        method: paymentMethod
      });
      
      setShowReceiptModal(true);
      cart.clearCart();
    } catch (err: any) {
      setError(err.message || 'Checkout failed. Please try again.');
    } finally {
      setPlacingOrder(false);
    }
  };

  // Trigger Print Receipt Dialog
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex h-screen bg-zinc-950 overflow-hidden text-zinc-100">
      {/* LEFT PANEL: Menu Items (70% width) */}
      <div className="w-[68%] flex flex-col h-full border-r border-zinc-900 bg-zinc-950">
        {/* Top Header toolbar */}
        <div className="h-16 px-6 border-b border-zinc-900 flex items-center justify-between gap-4 shrink-0 bg-zinc-900/10 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            {user && ['OWNER', 'MANAGER', 'CASHIER', 'WAITER'].includes(user.role.toUpperCase()) && (
              <button 
                onClick={() => router.push('/dashboard')} 
                className="p-2 border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 rounded-xl text-zinc-400 hover:text-white transition-all cursor-pointer flex items-center justify-center"
                title="Back to Dashboard"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <h1 className="text-sm font-black text-white uppercase tracking-wider">POS Terminal</h1>
              <p className="text-[10px] font-semibold text-zinc-500">Spice Garden POS-1</p>
            </div>
          </div>

          {/* Right Toolbar Actions */}
          <div className="flex items-center gap-3">
            {/* Search bar */}
            <div className="relative w-64">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                placeholder="Search items by name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="glass-input block w-full rounded-xl py-2 pl-10 pr-4 text-xs text-white"
              />
            </div>

            {/* Kitchen Feed Button (for Owner/Manager/Cashier/Waiter) */}
            {user && ['OWNER', 'MANAGER', 'CASHIER', 'WAITER'].includes(user.role.toUpperCase()) && (
              <button
                onClick={() => router.push('/kitchen')}
                className="p-2 border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 rounded-xl text-zinc-400 hover:text-white transition-all cursor-pointer flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold"
                title="Kitchen View"
              >
                <ChefHat className="h-4 w-4 text-violet-400" />
                <span className="hidden sm:inline">Kitchen</span>
              </button>
            )}


          </div>
        </div>

        {/* Category horizontal scroll bar */}
        <div className="h-14 border-b border-zinc-900 px-6 py-2 overflow-x-auto flex gap-2 shrink-0 items-center scrollbar-none">
          <button
            onClick={() => setActiveCatId(null)}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
              activeCatId === null 
                ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/10' 
                : 'bg-zinc-900/60 border border-zinc-850 text-zinc-400 hover:text-white'
            }`}
          >
            All Categories
          </button>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCatId(cat.id)}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                activeCatId === cat.id 
                  ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/10' 
                  : 'bg-zinc-900/60 border border-zinc-850 text-zinc-400 hover:text-white'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Menu Items Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {filteredItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-zinc-500 gap-2">
              <span className="text-2xl">🍽️</span>
              <p className="text-xs font-medium">No dishes found in category</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => cart.addItem({
                    itemId: item.id,
                    name: item.name,
                    price: item.price,
                    taxRate: item.tax_rate,
                    modifiers: []
                  })}
                  className="rounded-2xl border border-zinc-850 bg-zinc-900/40 p-4 hover:border-violet-500/35 hover:bg-violet-950/5 transition-all text-left flex flex-col justify-between h-32 cursor-pointer group"
                >
                  <div className="flex justify-between items-start w-full">
                    <span className="text-xs font-black text-white group-hover:text-violet-400 transition-colors line-clamp-2 pr-1">{item.name}</span>
                    <span className={`h-3 w-3 shrink-0 rounded-full border flex items-center justify-center ${
                      item.is_veg ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-red-500/40 bg-red-500/10'
                    }`} />
                  </div>
                  <div className="mt-4 pt-2 border-t border-zinc-800/60 w-full flex items-end justify-between">
                    <span className="text-xs font-black text-violet-400">₹{item.price}</span>
                    <span className="text-[9px] font-semibold text-zinc-500 group-hover:text-zinc-300">Add to Bill</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT PANEL: Shopping Cart / checkout (32% width) */}
      <div className="w-[32%] flex flex-col h-full bg-zinc-900/30 backdrop-blur-2xl">
        {/* Order details header */}
        <div className="h-16 px-6 border-b border-zinc-900 flex items-center justify-between shrink-0 bg-zinc-900/40">
          <span className="text-sm font-black text-white tracking-wide uppercase">Running Bill</span>
          <button 
            onClick={cart.clearCart}
            className="text-xs font-semibold text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
          >
            Clear All
          </button>
        </div>

        {/* Tab-styled Order Type Buttons */}
        <div className="px-6 pt-4 shrink-0">
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-900/80 rounded-xl border border-zinc-850">
            {(['DINE_IN', 'TAKEAWAY', 'DELIVERY'] as const).map(type => (
              <button
                key={type}
                onClick={() => cart.setOrderType(type)}
                className={`py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all cursor-pointer text-center ${
                  cart.orderType === type 
                    ? 'bg-violet-600 text-white shadow shadow-violet-500/10' 
                    : 'text-zinc-500 hover:text-white'
                }`}
              >
                {type.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {/* Table Selector or Customer Info input based on Order Type */}
        <div className="px-6 py-4 border-b border-zinc-900 shrink-0">
          {cart.orderType === 'DINE_IN' ? (
            <div className="space-y-1">
              <label className="block text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Select Dining Table</label>
              <div className="relative mt-1">
                <TableIcon className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                <select
                  value={cart.tableId || ''}
                  onChange={(e) => {
                    const id = parseInt(e.target.value);
                    const tab = tables.find(t => t.id === id);
                    cart.setTable(id || null, tab ? tab.name : null);
                  }}
                  className="glass-input block w-full rounded-xl py-2 pl-9 pr-4 text-xs text-white"
                >
                  <option value="" className="bg-zinc-900">-- Choose Table --</option>
                  {tables.map(t => (
                    <option key={t.id} value={t.id} className="bg-zinc-900">
                      {t.name} ({t.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Customer Name</label>
                <div className="relative mt-1">
                  <User className="absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    placeholder="Guest Name"
                    value={cart.customerName}
                    onChange={(e) => cart.setCustomer(e.target.value, cart.customerPhone)}
                    className="glass-input block w-full rounded-xl py-1.5 pl-8 pr-3 text-xs text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Customer Phone</label>
                <input
                  type="text"
                  placeholder="10-digit Phone"
                  value={cart.customerPhone}
                  onChange={(e) => cart.setCustomer(cart.customerName, e.target.value)}
                  className="glass-input block w-full rounded-xl py-1.5 px-3 text-xs text-white mt-1"
                />
              </div>
            </div>
          )}
        </div>

        {/* Cart Item List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {cart.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-zinc-600 gap-1.5">
              <ShoppingCartIcon className="h-8 w-8 text-zinc-700" />
              <p className="text-[10px] font-semibold uppercase tracking-wider">Empty Ticket</p>
            </div>
          ) : (
            cart.items.map((item) => (
              <div key={`${item.itemId}-${item.variantId}`} className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/60 border border-zinc-850 hover:border-zinc-800 transition-colors">
                <div className="min-w-0 pr-2">
                  <p className="text-xs font-bold text-white truncate">{item.name}</p>
                  <p className="text-[10px] font-semibold text-violet-400">₹{item.price}</p>
                </div>
                
                {/* Quantity adjuster */}
                <div className="flex items-center gap-2.5 bg-zinc-900 border border-zinc-800 rounded-lg p-1 shrink-0">
                  <button
                    onClick={() => cart.updateQuantity(item.itemId, item.quantity - 1, item.variantId)}
                    className="p-1 hover:bg-zinc-800 rounded text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="text-xs font-bold text-white w-4 text-center">{item.quantity}</span>
                  <button
                    onClick={() => cart.updateQuantity(item.itemId, item.quantity + 1, item.variantId)}
                    className="p-1 hover:bg-zinc-800 rounded text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Bill Calculations Panel */}
        <div className="border-t border-zinc-900 bg-zinc-900/25 p-6 shrink-0 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-2.5 text-[11px] text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <p className="truncate">{error}</p>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-zinc-400 font-semibold">
              <span>Subtotal</span>
              <span>₹{totals.subtotal}</span>
            </div>
            <div className="flex justify-between text-xs text-zinc-400 font-semibold">
              <span>CGST + SGST (5%)</span>
              <span>₹{totals.taxTotal}</span>
            </div>
            
            {/* Discount input fields */}
            <div className="flex gap-2 pt-1 pb-1">
              <input
                type="number"
                placeholder="Discount"
                value={cart.discountAmount || ''}
                onChange={(e) => cart.setDiscount(parseFloat(e.target.value) || 0, cart.discountReason)}
                className="glass-input block w-20 rounded-lg py-1 px-2 text-[10px] text-white"
              />
              <input
                type="text"
                placeholder="Reason"
                value={cart.discountReason}
                onChange={(e) => cart.setDiscount(cart.discountAmount, e.target.value)}
                className="glass-input block flex-1 rounded-lg py-1 px-2 text-[10px] text-white"
              />
            </div>

            {cart.discountAmount > 0 && (
              <div className="flex justify-between text-xs text-emerald-400 font-semibold">
                <span>Discount ({cart.discountReason || 'POS'})</span>
                <span>- ₹{totals.discount}</span>
              </div>
            )}
            
            <div className="flex justify-between text-sm font-black text-white pt-2 border-t border-zinc-800/80">
              <span>Net Total</span>
              <span className="text-violet-400 text-base">₹{totals.total}</span>
            </div>
          </div>

          {/* Quick Payment Action Buttons */}
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => handleCheckout('CASH')}
              disabled={placingOrder || cart.items.length === 0}
              className="py-3 px-1 rounded-xl bg-zinc-850 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-black text-white flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Coins className="h-4 w-4 text-amber-500" /> CASH
            </button>
            <button
              onClick={() => handleCheckout('UPI')}
              disabled={placingOrder || cart.items.length === 0}
              className="py-3 px-1 rounded-xl bg-zinc-850 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-black text-white flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Smartphone className="h-4 w-4 text-cyan-400" /> UPI QR
            </button>
            <button
              onClick={() => handleCheckout('CARD')}
              disabled={placingOrder || cart.items.length === 0}
              className="py-3 px-1 rounded-xl bg-zinc-850 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-black text-white flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CreditCard className="h-4 w-4 text-indigo-400" /> CARD
            </button>
          </div>
        </div>
      </div>

      {/* RECEIPT / INVOICE MODAL */}
      {showReceiptModal && completedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/85 print:bg-white print:p-0">
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm print:hidden" onClick={() => setShowReceiptModal(false)} />
          
          <div className="relative w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl animate-fade-in print:border-none print:bg-white print:p-0 print:shadow-none print:w-full print:max-w-none">
            {/* Checkmark icon for UI (hidden during print) */}
            <div className="flex flex-col items-center text-center pb-4 mb-4 border-b border-zinc-800 print:hidden">
              <CheckCircle className="h-10 w-10 text-emerald-400" />
              <h2 className="text-base font-black text-white mt-2">Order Finalized Successfully</h2>
              <p className="text-[10px] text-zinc-500">Invoice: {completedOrder.invoice_number}</p>
            </div>

            {/* Print Area Receipt template */}
            <div className="bg-white text-zinc-950 p-4 rounded-xl font-mono text-xs space-y-4 print:p-0">
              <div className="text-center space-y-1">
                <h3 className="text-sm font-black uppercase tracking-wider">SPICE GARDEN</h3>
                <p className="text-[9px] text-zinc-600">123 MG Road, Indiranagar, Bangalore</p>
                <p className="text-[9px] text-zinc-600">Tel: +91 9876543210</p>
              </div>

              <div className="border-t border-b border-dashed border-zinc-400 py-2 space-y-1 text-[9px] text-zinc-700">
                <div className="flex justify-between">
                  <span>Bill No: {completedOrder.invoice_number}</span>
                  <span>Date: {new Date(completedOrder.created_at).toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Order Type: {completedOrder.order_type}</span>
                  <span>Time: {new Date(completedOrder.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                </div>
                {completedOrder.table_id && (
                  <div>Table: Table {completedOrder.table_id}</div>
                )}
                {completedOrder.customer_name && (
                  <div>Guest: {completedOrder.customer_name} ({completedOrder.customer_phone})</div>
                )}
              </div>

              {/* Items List */}
              <div className="space-y-1 text-[9px]">
                <div className="flex justify-between font-black border-b border-zinc-300 pb-1 text-zinc-800">
                  <span className="w-1/2">Item Name</span>
                  <span className="w-1/6 text-center">Qty</span>
                  <span className="w-1/6 text-right">Price</span>
                  <span className="w-1/6 text-right">Total</span>
                </div>
                {completedOrder.items.map((item: any) => (
                  <div key={item.id} className="flex justify-between text-zinc-800">
                    <span className="w-1/2 truncate">{item.item_name}</span>
                    <span className="w-1/6 text-center">{item.quantity}</span>
                    <span className="w-1/6 text-right">₹{item.unit_price}</span>
                    <span className="w-1/6 text-right">₹{(item.unit_price * item.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              {/* Math summary */}
              <div className="border-t border-dashed border-zinc-400 pt-2 space-y-1 text-[9px] text-zinc-800">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>₹{completedOrder.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>CGST+SGST (5.0%)</span>
                  <span>₹{completedOrder.tax_amount.toFixed(2)}</span>
                </div>
                {completedOrder.discount_amount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-₹{completedOrder.discount_amount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-black text-xs border-t border-zinc-300 pt-1 text-zinc-950">
                  <span>GRAND TOTAL</span>
                  <span>₹{completedOrder.total.toFixed(2)}</span>
                </div>
              </div>

              <div className="text-center pt-2 text-[8px] text-zinc-500 border-t border-zinc-200">
                <p>PAID via {completedOrder.method}</p>
                <p className="mt-1 font-semibold text-zinc-700">Thank you! Visit again.</p>
              </div>
            </div>

            {/* Print Modal Footer Toolbar (hidden during print) */}
            <div className="mt-6 flex gap-2 print:hidden">
              <button
                onClick={handlePrint}
                className="flex-1 py-2 bg-zinc-800 hover:bg-zinc-750 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Printer className="h-4 w-4" /> Print Invoice
              </button>
              <button
                onClick={() => {
                  setShowReceiptModal(false);
                  setCompletedOrder(null);
                }}
                className="flex-1 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold cursor-pointer text-center"
              >
                New Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Simple shopping cart icon fallback
function ShoppingCartIcon(props: any) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="8" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
    </svg>
  );
}
