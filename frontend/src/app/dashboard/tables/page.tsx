'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { 
  Users, 
  Plus, 
  MapPin, 
  Loader2, 
  AlertCircle,
  Armchair
} from 'lucide-react';

interface Table {
  id: number;
  number: number;
  name: string;
  capacity: number;
  section: string;
  status: 'available' | 'occupied' | 'reserved' | 'AVAILABLE' | 'OCCUPIED' | 'RESERVED';
}

export default function TableLayoutManagement() {
  const [tables, setTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeZone, setActiveZone] = useState('All Areas');
  
  // Add Table form states
  const [showAddModal, setShowAddModal] = useState(false);
  const [newNumber, setNewNumber] = useState('');
  const [newCapacity, setNewCapacity] = useState('4');
  const [newSection, setNewSection] = useState('Indoor');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchTables();
  }, []);

  async function fetchTables() {
    try {
      setLoading(true);
      const data = await api.get<Table[]>('/tables');
      // Sort tables by number ascending
      setTables(data.sort((a, b) => a.number - b.number));
      setError(null);
    } catch (err: any) {
      setError('Failed to fetch floor plan tables');
    } finally {
      setLoading(false);
    }
  }

  // Handle status update
  const handleUpdateStatus = async (tableId: number, newStatus: 'available' | 'occupied' | 'reserved') => {
    try {
      const updated = await api.put<Table>(`/tables/${tableId}/status`, {
        status: newStatus
      });
      setTables(tables.map(t => t.id === tableId ? { ...t, status: updated.status } : t));
    } catch (err: any) {
      setError(err.message || 'Failed to update table status');
    }
  };

  // Handle Add Table
  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNumber || !newCapacity) return;
    setSubmitting(true);
    try {
      const created = await api.post<Table>('/tables', {
        number: parseInt(newNumber),
        name: `Table ${newNumber}`,
        capacity: parseInt(newCapacity),
        section: newSection,
        status: 'available'
      });
      setTables([...tables, created].sort((a, b) => a.number - b.number));
      setNewNumber('');
      setNewCapacity('4');
      setShowAddModal(false);
    } catch (err: any) {
      setError(err.message || 'Failed to create table');
    } finally {
      setSubmitting(false);
    }
  };

  // Render physical seats surrounding the table
  const renderSeats = (capacity: number, status: string) => {
    const dots = [];
    const colorClass = status.toLowerCase() === 'available' 
      ? 'bg-zinc-800 border-zinc-700' 
      : status.toLowerCase() === 'occupied' 
        ? 'bg-orange-505/90 border-orange-400' 
        : 'bg-blue-500 border-blue-400';

    for (let i = 0; i < Math.min(capacity, 12); i++) {
      dots.push(
        <div 
          key={`seat-${i}`} 
          className={`h-2 w-2 rounded-full border shadow-sm shrink-0 ${colorClass}`} 
        />
      );
    }
    return (
      <div className="flex flex-wrap justify-center items-center gap-1 max-w-[120px] mx-auto mt-2">
        {dots}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
        <p className="text-zinc-400 text-sm">Loading floor layout...</p>
      </div>
    );
  }

  // Get distinct zones present
  const zones = ['All Areas', 'Indoor', 'Outdoor'];

  // Filter tables by active zone
  const filteredTables = activeZone === 'All Areas' 
    ? tables 
    : tables.filter(t => t.section.toLowerCase() === activeZone.toLowerCase());

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">Table Floor Layout</h1>
          <p className="text-sm text-zinc-400 mt-1">Configure layout, view capacity, and update table statuses in real-time</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-violet-500/10"
        >
          <Plus className="h-4 w-4" /> Add New Table
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p>{error}</p>
          <button onClick={() => setError(null)} className="ml-auto text-xs underline font-bold cursor-pointer">Dismiss</button>
        </div>
      )}

      {/* Visual Floor Plan summary ribbon */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-zinc-850 bg-zinc-900/30 p-4 flex items-center justify-between backdrop-blur-xl">
          <div>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Total Tables</p>
            <p className="text-xl font-black text-white mt-1">{tables.length}</p>
          </div>
          <div className="h-2 w-2 rounded-full bg-zinc-500" />
        </div>
        <div className="rounded-2xl border border-zinc-850 bg-zinc-900/30 p-4 flex items-center justify-between backdrop-blur-xl">
          <div>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Available</p>
            <p className="text-xl font-black text-emerald-400 mt-1">{tables.filter(t => t.status.toLowerCase() === 'available').length}</p>
          </div>
          <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
        </div>
        <div className="rounded-2xl border border-zinc-850 bg-zinc-900/30 p-4 flex items-center justify-between backdrop-blur-xl">
          <div>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Occupied</p>
            <p className="text-xl font-black text-orange-400 mt-1">{tables.filter(t => t.status.toLowerCase() === 'occupied').length}</p>
          </div>
          <div className="h-2 w-2 rounded-full bg-orange-505 animate-pulse" />
        </div>
        <div className="rounded-2xl border border-zinc-850 bg-zinc-900/30 p-4 flex items-center justify-between backdrop-blur-xl">
          <div>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Reserved</p>
            <p className="text-xl font-black text-blue-400 mt-1">{tables.filter(t => t.status.toLowerCase() === 'reserved').length}</p>
          </div>
          <div className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
        </div>
      </div>

      {/* Zone selection filter tabs */}
      <div className="flex gap-2 p-1 bg-zinc-900/80 border border-zinc-850 rounded-xl max-w-xs">
        {zones.map((zone) => (
          <button
            key={zone}
            onClick={() => setActiveZone(zone)}
            className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all cursor-pointer text-center ${
              activeZone === zone 
                ? 'bg-violet-600 text-white shadow shadow-violet-500/10' 
                : 'text-zinc-500 hover:text-white'
            }`}
          >
            {zone}
          </button>
        ))}
      </div>

      {/* Grid of Tables */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
        {filteredTables.map((table) => (
          <div 
            key={table.id} 
            className={`rounded-2xl border p-4 bg-zinc-900/20 backdrop-blur-xl flex flex-col justify-between h-56 transition-all hover:scale-[1.02] group ${
              table.status.toLowerCase() === 'available'
                ? 'border-zinc-850 hover:border-zinc-700 shadow-sm'
                : table.status.toLowerCase() === 'occupied'
                  ? 'border-orange-500/30 shadow-[0_0_15px_rgba(249,115,22,0.05)]'
                  : 'border-blue-500/30 shadow-[0_0_15px_rgba(59,130,246,0.05)]'
            }`}
          >
            {/* Header info */}
            <div className="flex items-center justify-between shrink-0">
              <div className="flex flex-col">
                <span className="text-xs font-black text-white tracking-wide">{table.name}</span>
                <span className="text-[9px] text-zinc-500 font-semibold mt-0.5">{table.section} Zone</span>
              </div>
              <span className="flex items-center gap-1 text-[9px] text-zinc-400 font-bold bg-zinc-850 px-2 py-0.5 rounded border border-zinc-800">
                <Users className="h-2.5 w-2.5" /> {table.capacity}
              </span>
            </div>

            {/* Visual Graphic Representation of Table */}
            <div className="relative my-3 flex-1 flex flex-col justify-center items-center">
              <div className={`relative flex flex-col items-center justify-center border shadow-inner transition-all ${
                table.capacity <= 2 
                  ? 'h-16 w-16 rounded-full' 
                  : 'h-14 w-24 rounded-2xl'
              } ${
                table.status.toLowerCase() === 'available'
                  ? 'border-zinc-800 bg-zinc-900/60 text-zinc-500 group-hover:border-zinc-750'
                  : table.status.toLowerCase() === 'occupied'
                    ? 'border-orange-500/40 bg-orange-950/20 text-orange-400 shadow-[0_0_10px_rgba(249,115,22,0.05)]'
                    : 'border-blue-500/40 bg-blue-950/20 text-blue-400 shadow-[0_0_10px_rgba(59,130,246,0.05)]'
              }`}>
                <Armchair className={`h-4 w-4 ${
                  table.status.toLowerCase() === 'available'
                    ? 'text-zinc-600'
                    : table.status.toLowerCase() === 'occupied'
                      ? 'text-orange-400 animate-pulse'
                      : 'text-blue-400'
                }`} />
                <span className="text-[9px] font-black uppercase mt-1 tracking-wider">
                  {table.status.toLowerCase() === 'occupied' ? 'LIVE' : table.status}
                </span>
              </div>
              
              {/* Seats surrounding table graphic */}
              <div className="absolute inset-x-0 -bottom-2">
                {renderSeats(table.capacity, table.status)}
              </div>
            </div>

            {/* Status Control Actions */}
            <div className="mt-4 pt-3 border-t border-zinc-850 flex items-center justify-between gap-1 shrink-0">
              <button
                onClick={() => handleUpdateStatus(table.id, 'available')}
                disabled={table.status.toLowerCase() === 'available'}
                className="flex-1 py-1 rounded bg-zinc-850 hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-zinc-850 text-[9px] font-bold text-zinc-400 cursor-pointer text-center transition-colors"
                title="Mark Available"
              >
                Clear
              </button>
              <button
                onClick={() => handleUpdateStatus(table.id, 'occupied')}
                disabled={table.status.toLowerCase() === 'occupied'}
                className="flex-1 py-1 rounded bg-orange-500/10 hover:bg-orange-500/20 disabled:opacity-30 disabled:hover:bg-transparent text-[9px] font-bold text-orange-400 cursor-pointer text-center transition-colors"
                title="Mark Occupied"
              >
                Occupy
              </button>
              <button
                onClick={() => handleUpdateStatus(table.id, 'reserved')}
                disabled={table.status.toLowerCase() === 'reserved'}
                className="flex-1 py-1 rounded bg-blue-500/10 hover:bg-blue-500/20 disabled:opacity-30 disabled:hover:bg-transparent text-[9px] font-bold text-blue-400 cursor-pointer text-center transition-colors"
                title="Mark Reserved"
              >
                Book
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredTables.length === 0 && (
        <div className="h-64 flex flex-col items-center justify-center border border-dashed border-zinc-800 rounded-2xl text-zinc-500">
          <Armchair className="h-8 w-8 text-zinc-600 mb-2" />
          <p className="text-xs font-semibold uppercase tracking-wider">No tables found in zone</p>
        </div>
      )}

      {/* Add Table Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowAddModal(false)} />
          <div className="relative w-full max-w-sm glass-panel rounded-2xl p-6 shadow-2xl animate-fade-in">
            <h2 className="text-base font-bold text-white mb-4">Add Table</h2>
            <form onSubmit={handleAddTable} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Table Number</label>
                <input
                  type="number"
                  required
                  value={newNumber}
                  onChange={(e) => setNewNumber(e.target.value)}
                  placeholder="e.g. 11"
                  className="glass-input block w-full rounded-xl py-2 px-3 text-xs text-white mt-1.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Capacity</label>
                  <input
                    type="number"
                    required
                    value={newCapacity}
                    onChange={(e) => setNewCapacity(e.target.value)}
                    className="glass-input block w-full rounded-xl py-2 px-3 text-xs text-white mt-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Zone Section</label>
                  <select
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value)}
                    className="glass-input block w-full rounded-xl py-2 px-3 text-xs text-white mt-1.5"
                  >
                    <option value="Indoor" className="bg-zinc-900">Indoor</option>
                    <option value="Outdoor" className="bg-zinc-900">Outdoor</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-zinc-800 rounded-xl text-xs font-semibold text-zinc-400 hover:bg-zinc-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {submitting && <Loader2 className="h-3 w-3 animate-spin" />} Add Table
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
