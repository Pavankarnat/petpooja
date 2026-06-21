'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { 
  TrendingUp, 
  ShoppingBag, 
  DollarSign, 
  Users, 
  Clock, 
  ChevronRight,
  TrendingDown,
  ArrowUpRight
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell
} from 'recharts';

interface DashboardSummary {
  today_sales: number;
  sales_change_pct: number;
  order_count: number;
  order_change_pct: number;
  average_order_value: number;
  aov_change_pct: number;
  active_tables: number;
  order_type_breakdown: {
    DINE_IN: number;
    TAKEAWAY: number;
    DELIVERY: number;
  };
}

interface TopItem {
  name: string;
  quantity: number;
  revenue: number;
}

interface HourlySales {
  hour: number;
  sales: number;
  order_count: number;
}

export default function DashboardOverview() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [topItems, setTopItems] = useState<TopItem[]>([]);
  const [hourlySales, setHourlySales] = useState<HourlySales[]>([]);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setLoading(true);
        const [summaryData, itemsData, hourlyData, ordersData] = await Promise.all([
          api.get<any>('/dashboard/summary'),
          api.get<TopItem[]>('/dashboard/top-items'),
          api.get<any[]>('/dashboard/hourly'),
          api.get<{ items: any[] }>('/orders', { params: { per_page: 5 } })
        ]);

        const summaryDataMapped: DashboardSummary = {
          today_sales: summaryData.today?.revenue || 0,
          sales_change_pct: 0,
          order_count: summaryData.today?.total_orders || 0,
          order_change_pct: 0,
          average_order_value: summaryData.today?.avg_order_value || 0,
          aov_change_pct: 0,
          active_tables: summaryData.tables?.occupied || 0,
          order_type_breakdown: {
            DINE_IN: summaryData.today?.dine_in_orders || 0,
            TAKEAWAY: summaryData.today?.takeaway_orders || 0,
            DELIVERY: summaryData.today?.delivery_orders || 0,
          }
        };

        setSummary(summaryDataMapped);
        setTopItems(itemsData);
        
        // Format hourly data for the chart (convert 24h to 12h format for display)
        const formattedHourly = hourlyData.map(h => ({
          hour: h.hour,
          sales: h.revenue,
          order_count: h.orders,
          name: h.hour === 12 ? '12 PM' : h.hour > 12 ? `${h.hour - 12} PM` : h.hour === 0 ? '12 AM' : `${h.hour} AM`
        }));
        setHourlySales(formattedHourly);
        setRecentOrders(ordersData.items || []);
        setError(null);
      } catch (err: any) {
        console.error(err);
        setError('Failed to fetch dashboard metrics. Is the database online?');
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-8 animate-pulse">
        {/* Header Skeleton */}
        <div className="flex justify-between items-center">
          <div className="h-8 w-48 bg-zinc-800 rounded-lg" />
          <div className="h-10 w-32 bg-zinc-800 rounded-lg" />
        </div>

        {/* Stats Grid Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={`skeleton-card-${i}`} className="h-32 bg-zinc-900 border border-zinc-850 rounded-2xl p-6" />
          ))}
        </div>

        {/* Charts & Table Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-[400px] bg-zinc-900 border border-zinc-850 rounded-2xl" />
          <div className="h-[400px] bg-zinc-900 border border-zinc-850 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <div className="h-12 w-12 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20 text-red-500">
          ⚠️
        </div>
        <p className="text-zinc-400 font-medium">{error}</p>
        <button 
          onClick={() => window.location.reload()} 
          className="px-4 py-2 bg-zinc-800 text-white rounded-lg hover:bg-zinc-700 transition-colors"
        >
          Retry Load
        </button>
      </div>
    );
  }

  // Format currency
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(val);
  };

  const statCards = [
    {
      name: "Today's Revenue",
      value: formatCurrency(summary?.today_sales || 0),
      change: `${summary?.sales_change_pct || 0}%`,
      changeType: (summary?.sales_change_pct || 0) >= 0 ? 'increase' : 'decrease',
      icon: DollarSign,
      color: 'from-violet-500 to-indigo-500'
    },
    {
      name: "Total Orders",
      value: summary?.order_count || 0,
      change: `${summary?.order_change_pct || 0}%`,
      changeType: (summary?.order_change_pct || 0) >= 0 ? 'increase' : 'decrease',
      icon: ShoppingBag,
      color: 'from-blue-500 to-cyan-500'
    },
    {
      name: "Average Order Value",
      value: formatCurrency(summary?.average_order_value || 0),
      change: `${summary?.aov_change_pct || 0}%`,
      changeType: (summary?.aov_change_pct || 0) >= 0 ? 'increase' : 'decrease',
      icon: TrendingUp,
      color: 'from-emerald-500 to-teal-500'
    },
    {
      name: "Active Tables",
      value: `${summary?.active_tables || 0} / 10`,
      change: "Live status",
      changeType: 'neutral',
      icon: Users,
      color: 'from-amber-500 to-orange-500'
    }
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">Spice Garden Overview</h1>
          <p className="text-sm text-zinc-400 mt-1">Real-time operational dashboard and analytics</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-400 font-semibold">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          Live Server Online
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.name} className="relative overflow-hidden rounded-2xl border border-zinc-850 bg-zinc-900/40 p-6 backdrop-blur-xl hover:border-zinc-800 transition-colors">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{card.name}</span>
                  <p className="text-3xl font-extrabold text-white">{card.value}</p>
                </div>
                <div className={`p-3 rounded-xl bg-gradient-to-tr ${card.color} shadow-lg shadow-black/10`}>
                  <Icon className="h-5 w-5 text-white" />
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2">
                {card.changeType === 'increase' && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-400">
                    <TrendingUp className="h-3 w-3" /> {card.change}
                  </span>
                )}
                {card.changeType === 'decrease' && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-semibold text-red-400">
                    <TrendingDown className="h-3 w-3" /> {card.change}
                  </span>
                )}
                {card.changeType === 'neutral' && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-zinc-400">
                    {card.change}
                  </span>
                )}
                <span className="text-[11px] font-medium text-zinc-500">since yesterday</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Charts & Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Chart */}
        <div className="lg:col-span-2 rounded-2xl border border-zinc-850 bg-zinc-900/40 p-6 backdrop-blur-xl flex flex-col justify-between">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-lg font-bold text-white">Hourly Sales Curve</h2>
              <p className="text-xs text-zinc-400">Today's transaction volume timeline</p>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span className="h-3 w-3 rounded bg-violet-600/30 border border-violet-500/40" />
              Sales Volume (₹)
            </div>
          </div>
          <div className="h-[300px] w-full">
            {hourlySales.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={hourlySales} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid key="grid" strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis key="xaxis" dataKey="name" stroke="#71717a" fontSize={10} tickLine={false} />
                  <YAxis key="yaxis" stroke="#71717a" fontSize={10} tickLine={false} />
                  <Tooltip 
                    key="tooltip"
                    contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '12px' }}
                    labelStyle={{ color: '#fff', fontSize: '12px', fontWeight: 'bold' }}
                    itemStyle={{ color: '#c084fc', fontSize: '12px' }}
                  />
                  <Area key="area" type="monotone" dataKey="sales" name="Sales" stroke="#8b5cf6" strokeWidth={2} fillOpacity={1} fill="url(#colorSales)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                No transactions today yet
              </div>
            )}
          </div>
        </div>

        {/* Top Selling Items */}
        <div className="rounded-2xl border border-zinc-850 bg-zinc-900/40 p-6 backdrop-blur-xl flex flex-col">
          <h2 className="text-lg font-bold text-white mb-1">Top Selling Items</h2>
          <p className="text-xs text-zinc-400 mb-6">Highest performing menu articles today</p>
          <div className="space-y-4 flex-1 overflow-y-auto max-h-[300px] pr-2">
            {topItems.map((item, index) => (
              <div key={item.name} className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/60 border border-zinc-800">
                <div className="flex items-center gap-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-zinc-800 text-[11px] font-bold text-zinc-400">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">{item.name}</p>
                    <p className="text-[10px] text-zinc-500 font-medium">{item.quantity} portions sold</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-violet-400">{formatCurrency(item.revenue)}</span>
              </div>
            ))}
            {topItems.length === 0 && (
              <div key="empty-items" className="h-full flex items-center justify-center text-xs text-zinc-500 py-12">
                No portions sold today yet
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Grid: Recent Orders */}
      <div className="rounded-2xl border border-zinc-850 bg-zinc-900/40 p-6 backdrop-blur-xl">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-lg font-bold text-white">Recent Orders</h2>
            <p className="text-xs text-zinc-400">Real-time status stream of current tickets</p>
          </div>
          <Link href="/pos" className="text-xs font-semibold text-violet-400 hover:text-violet-300 flex items-center gap-1">
            Go to Billing <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400 text-xs font-semibold uppercase tracking-wider pb-3">
                <th className="pb-3">Order Number</th>
                <th className="pb-3">Type</th>
                <th className="pb-3">Table/Detail</th>
                <th className="pb-3">Total Amount</th>
                <th className="pb-3">Status</th>
                <th className="pb-3">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {recentOrders.map((order: any) => {
                const date = new Date(order.created_at);
                const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                return (
                  <tr key={order.id} className="text-xs text-zinc-300 hover:bg-zinc-900/20">
                    <td className="py-4 font-bold text-white">{order.order_number}</td>
                    <td className="py-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                        order.order_type.toLowerCase() === 'dine_in' 
                          ? 'bg-blue-500/10 text-blue-400' 
                          : order.order_type.toLowerCase() === 'takeaway' 
                            ? 'bg-amber-500/10 text-amber-400' 
                            : 'bg-emerald-500/10 text-emerald-400'
                      }`}>
                        {order.order_type.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-4 font-medium">
                      {order.table_id ? `Table ${order.table_id}` : (order.customer_phone ? `Call: ${order.customer_phone.substring(0,5)}...` : 'Walk-in')}
                    </td>
                    <td className="py-4 font-bold text-white">{formatCurrency(order.total)}</td>
                    <td className="py-4">
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                        order.status === 'PAID'
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                          : order.status === 'PREPARING'
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/25'
                            : order.status === 'READY'
                              ? 'bg-violet-500/15 text-violet-400 border border-violet-500/25'
                              : 'bg-zinc-800 text-zinc-400'
                      }`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="py-4 text-zinc-500 font-medium">{timeStr}</td>
                  </tr>
                );
              })}
              {recentOrders.length === 0 && (
                <tr key="empty-orders">
                  <td colSpan={6} className="py-8 text-center text-zinc-500 text-xs">
                    No orders recorded today yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
