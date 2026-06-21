'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { 
  ChefHat, 
  Clock, 
  ArrowLeft, 
  Check, 
  Play, 
  BellRing, 
  Volume2, 
  VolumeX,
  AlertCircle,
  Loader2,
  Table as TableIcon,
  LogOut,
  CreditCard
} from 'lucide-react';

interface OrderItem {
  id: number;
  item_name: string;
  quantity: number;
  notes?: string;
  status: string;
}

interface Order {
  id: number;
  order_number: string;
  order_type: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY' | 'dine_in' | 'takeaway' | 'delivery';
  status: 'PENDING' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED' | 'PAID' | 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled' | 'paid';
  table_id?: number;
  customer_name?: string;
  created_at: string;
  items: OrderItem[];
}

export default function KitchenDisplayScreen() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuthStore();
  
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);

  // Authenticate user
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  // Fetch initial active orders
  useEffect(() => {
    async function loadActiveOrders() {
      try {
        setLoading(true);
        const data = await api.get<Order[]>('/orders/active');
        setOrders(data);
        setError(null);
      } catch (err: any) {
        setError('Failed to fetch active kitchen tickets.');
      } finally {
        setLoading(false);
      }
    }

    if (isAuthenticated && user?.restaurant_id) {
      loadActiveOrders();
    }
  }, [isAuthenticated, user]);

  // Synthesis a clean beep sound for incoming orders
  const playNewOrderSound = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5 note
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.15); // 150ms beep
    } catch (e) {
      console.warn("Audio Context blocked by browser permission.", e);
    }
  };

  // Connect to WebSocket room
  useEffect(() => {
    if (!isAuthenticated || !user?.restaurant_id) return;

    let active = true;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.hostname === 'localhost' ? '127.0.0.1' : window.location.hostname;
    const wsUrl = `${protocol}//${host}:8000/api/v1/ws/kitchen/${user.restaurant_id}`;
    
    console.log(`Connecting to Kitchen WebSocket (attempt ${reconnectAttempt}):`, wsUrl);
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      if (active) {
        console.log("Kitchen WebSocket connected successfully.");
      }
    };

    ws.onmessage = (event) => {
      if (!active) return;
      try {
        const message = JSON.parse(event.data);
        console.log("WebSocket event received:", message);
        
        const { event: eventName, data: order } = message;

        if (eventName === 'new_order') {
          // Play notification beep
          playNewOrderSound();
          // Add to pending orders
          setOrders(prev => {
            if (prev.some(o => o.id === order.id)) return prev;
            return [order, ...prev];
          });
        } 
        else if (eventName === 'order_updated' || eventName === 'order_ready') {
          setOrders(prev => prev.map(o => o.id === order.id ? order : o));
        } 
        else if (eventName === 'order_served' || eventName === 'order_cancelled') {
          // Remove from active list
          setOrders(prev => prev.filter(o => o.id !== order.id));
        }
      } catch (err) {
        console.error("Error parsing WebSocket message:", err);
      }
    };

    ws.onerror = (err) => {
      if (active) {
        console.error("WebSocket connection error. Connection might be closed or host unreachable.");
      }
    };

    ws.onclose = () => {
      if (active) {
        console.log("WebSocket disconnected. Retrying in 5 seconds...");
        setTimeout(() => {
          if (active && isAuthenticated && user?.restaurant_id) {
            // increment reconnectAttempt state to trigger effect re-run
            setReconnectAttempt(prev => prev + 1);
          }
        }, 5000);
      }
    };

    return () => {
      active = false;
      ws.close();
    };
  }, [isAuthenticated, user, soundEnabled, reconnectAttempt]);

  // Advance Order Status
  const handleAdvanceStatus = async (orderId: number, currentStatus: string) => {
    let nextStatus: 'preparing' | 'ready' | 'served';
    const statusLower = currentStatus.toLowerCase();
    
    if (statusLower === 'pending') {
      nextStatus = 'preparing';
    } else if (statusLower === 'preparing') {
      nextStatus = 'ready';
    } else if (statusLower === 'ready') {
      nextStatus = 'served';
    } else {
      return;
    }

    try {
      await api.put(`/orders/${orderId}/status`, { status: nextStatus });
      // WS broadcast updates local state, but we can optimistically update it too
      setOrders(prev => {
        if (nextStatus === 'served') {
          return prev.filter(o => o.id !== orderId);
        }
        return prev.map(o => o.id === orderId ? { ...o, status: nextStatus } : o);
      });
    } catch (err: any) {
      setError(err.message || 'Failed to update kitchen ticket status.');
    }
  };

  // Compute ticket timer
  const getTicketAgeText = (createdAt: string) => {
    const elapsedMs = Date.now() - new Date(createdAt).getTime();
    const mins = Math.floor(elapsedMs / 60000);
    
    if (mins < 1) return 'Just now';
    return `${mins}m ago`;
  };

  const getTicketAgeColor = (createdAt: string) => {
    const elapsedMs = Date.now() - new Date(createdAt).getTime();
    const mins = Math.floor(elapsedMs / 60000);
    
    if (mins >= 20) return 'text-red-400 border-red-500/30 bg-red-500/5';
    if (mins >= 10) return 'text-amber-400 border-amber-500/30 bg-amber-500/5';
    return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/5';
  };

  // Group columns
  const pendingOrders = orders.filter(o => o.status.toLowerCase() === 'pending');
  const preparingOrders = orders.filter(o => o.status.toLowerCase() === 'preparing');
  const readyOrders = orders.filter(o => o.status.toLowerCase() === 'ready');

  if (isLoading || !isAuthenticated || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-white">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-500 border-t-transparent" />
          <p className="text-zinc-400 text-sm animate-pulse">Connecting Kitchen Display...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-zinc-950 text-zinc-100 overflow-hidden">
      {/* Top Header */}
      <div className="h-16 px-6 border-b border-zinc-900 flex items-center justify-between shrink-0 bg-zinc-900/40 backdrop-blur-xl">
        <div className="flex items-center gap-4">
          {user && ['OWNER', 'MANAGER', 'CASHIER', 'WAITER'].includes(user.role.toUpperCase()) && (
            <button 
              onClick={() => router.push('/dashboard')} 
              className="p-2 border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 rounded-xl text-zinc-400 hover:text-white transition-all cursor-pointer"
              title="Back to Dashboard"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-violet-400" />
            <h1 className="text-sm font-black text-white uppercase tracking-wider">Kitchen Display feed</h1>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold">
          {/* POS View Button (for Owner/Manager/Cashier/Waiter) */}
          {user && ['OWNER', 'MANAGER', 'CASHIER', 'WAITER'].includes(user.role.toUpperCase()) && (
            <button
              onClick={() => router.push('/pos')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-all cursor-pointer"
              title="POS Terminal"
            >
              <CreditCard className="h-4 w-4 text-violet-400" />
              <span>POS Terminal</span>
            </button>
          )}

          {/* Sound configuration */}
          <button 
            onClick={() => setSoundEnabled(!soundEnabled)} 
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            {soundEnabled ? 'Sound On' : 'Muted'}
          </button>

          <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            WS Connected
          </div>

          {/* Logout Button */}
          {user && user.role.toUpperCase() === 'CHEF' && (
            <button
              onClick={async () => {
                await logout();
                router.push('/login');
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/25 text-red-400 hover:text-red-300 transition-all cursor-pointer font-semibold"
              title="Logout"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 border-b border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400 shrink-0">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <p>{error}</p>
          <button onClick={() => setError(null)} className="ml-auto underline font-bold cursor-pointer">Dismiss</button>
        </div>
      )}

      {/* Kanban Grid */}
      <div className="flex-1 grid grid-cols-3 gap-6 p-6 overflow-hidden">
        {/* Column 1: PENDING */}
        <div className="flex flex-col h-full bg-zinc-900/15 border border-zinc-900 rounded-2xl p-4 overflow-hidden">
          <div className="flex justify-between items-center mb-4 shrink-0">
            <span className="text-xs font-black text-zinc-400 uppercase tracking-wider">New Tickets</span>
            <span className="h-5 w-5 rounded-full bg-zinc-800 border border-zinc-700 text-[10px] font-bold flex items-center justify-center text-zinc-300">
              {pendingOrders.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {pendingOrders.map(order => (
              <KitchenTicketCard key={order.id} order={order} onAdvance={handleAdvanceStatus} getAgeText={getTicketAgeText} getAgeColor={getTicketAgeColor} />
            ))}
          </div>
        </div>

        {/* Column 2: PREPARING */}
        <div className="flex flex-col h-full bg-zinc-900/15 border border-zinc-900 rounded-2xl p-4 overflow-hidden">
          <div className="flex justify-between items-center mb-4 shrink-0">
            <span className="text-xs font-black text-orange-400 uppercase tracking-wider">Preparing</span>
            <span className="h-5 w-5 rounded-full bg-orange-950/20 border border-orange-500/20 text-[10px] font-bold flex items-center justify-center text-orange-400">
              {preparingOrders.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {preparingOrders.map(order => (
              <KitchenTicketCard key={order.id} order={order} onAdvance={handleAdvanceStatus} getAgeText={getTicketAgeText} getAgeColor={getTicketAgeColor} />
            ))}
          </div>
        </div>

        {/* Column 3: READY */}
        <div className="flex flex-col h-full bg-zinc-900/15 border border-zinc-900 rounded-2xl p-4 overflow-hidden">
          <div className="flex justify-between items-center mb-4 shrink-0">
            <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">Ready to Serve</span>
            <span className="h-5 w-5 rounded-full bg-emerald-950/20 border border-emerald-500/20 text-[10px] font-bold flex items-center justify-center text-emerald-400">
              {readyOrders.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {readyOrders.map(order => (
              <KitchenTicketCard key={order.id} order={order} onAdvance={handleAdvanceStatus} getAgeText={getTicketAgeText} getAgeColor={getTicketAgeColor} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Sub-Component: Kitchen Ticket Card
interface KitchenTicketCardProps {
  order: Order;
  onAdvance: (id: number, status: string) => void;
  getAgeText: (created: string) => string;
  getAgeColor: (created: string) => string;
}

function KitchenTicketCard({ order, onAdvance, getAgeText, getAgeColor }: KitchenTicketCardProps) {
  const [age, setAge] = useState(getAgeText(order.created_at));

  // Update age string every 15 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setAge(getAgeText(order.created_at));
    }, 15000);
    return () => clearInterval(timer);
  }, [order.created_at, getAgeText]);

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 space-y-3 shadow-lg shadow-black/20 hover:border-zinc-750 transition-colors animate-fade-in">
      {/* Header Info */}
      <div className="flex items-start justify-between">
        <div>
          <span className="text-xs font-black text-white">{order.order_number}</span>
          <div className="flex items-center gap-1.5 mt-1 text-[10px] text-zinc-500 font-bold">
            <TableIcon className="h-3 w-3" />
            {order.order_type.toLowerCase() === 'dine_in' 
              ? `Table ${order.table_id || '?'}`
              : order.order_type.toLowerCase() === 'takeaway' 
                ? 'Takeaway' 
                : 'Delivery'}
          </div>
        </div>

        {/* Age Indicator */}
        <span className={`flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-lg border ${getAgeColor(order.created_at)}`}>
          <Clock className="h-2.5 w-2.5" /> {age}
        </span>
      </div>

      {/* Guest name if takeaway/delivery */}
      {order.customer_name && (
        <p className="text-[10px] font-bold text-zinc-400 bg-zinc-800/30 px-2 py-1 rounded">
          Guest: {order.customer_name}
        </p>
      )}

      {/* Dishes list */}
      <div className="space-y-1.5 py-1 border-t border-b border-zinc-800/80">
        {order.items.map(item => (
          <div key={item.id} className="flex justify-between items-start text-xs">
            <div className="flex items-start gap-2">
              <span className="font-extrabold text-violet-400">{item.quantity}x</span>
              <div>
                <p className="font-bold text-zinc-100">{item.item_name}</p>
                {item.notes && (
                  <p className="text-[9px] text-amber-500 italic mt-0.5">{item.notes}</p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Button to advance status */}
      <button
        onClick={() => onAdvance(order.id, order.status.toLowerCase())}
        className={`w-full py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-all ${
          order.status.toLowerCase() === 'pending'
            ? 'bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/25'
            : order.status.toLowerCase() === 'preparing'
              ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/25'
              : 'bg-zinc-800 hover:bg-zinc-750 text-zinc-300'
        }`}
      >
        {order.status.toLowerCase() === 'pending' && (
          <>
            <Play className="h-3 w-3" /> Start Cooking
          </>
        )}
        {order.status.toLowerCase() === 'preparing' && (
          <>
            <Check className="h-3.5 w-3.5" /> Ready to Serve
          </>
        )}
        {order.status.toLowerCase() === 'ready' && (
          <>
            <Check className="h-3.5 w-3.5" /> Mark Served
          </>
        )}
      </button>
    </div>
  );
}
