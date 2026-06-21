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

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
        <p className="text-zinc-400 text-sm">Loading floor layout...</p>
      </div>
    );
  }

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
          className="px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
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

      {/* Visual Floor Plan sections */}
      {['Indoor', 'Outdoor'].map((section) => {
        const sectionTables = tables.filter(t => t.section === section);
        if (sectionTables.length === 0) return null;

        return (
          <div key={section} className="space-y-4">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-zinc-500" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">{section} Zone</h2>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {sectionTables.map((table) => (
                <div 
                  key={table.id} 
                  className={`rounded-2xl border p-4 backdrop-blur-xl flex flex-col justify-between h-40 transition-all ${
                    table.status.toLowerCase() === 'available'
                      ? 'border-zinc-800 bg-zinc-900/20 hover:border-zinc-700'
                      : table.status.toLowerCase() === 'occupied'
                        ? 'border-orange-500/30 bg-orange-950/10 hover:border-orange-500/40'
                        : 'border-blue-500/30 bg-blue-950/10 hover:border-blue-500/40'
                  }`}
                >
                  <div>
                    {/* Header: Table Num + Capacity */}
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-white">{table.name}</span>
                      <span className="flex items-center gap-1 text-[10px] text-zinc-500 font-bold bg-zinc-800/40 px-2 py-0.5 rounded-lg border border-zinc-800">
                        <Users className="h-3 w-3" /> {table.capacity}
                      </span>
                    </div>

                    {/* Status Badge */}
                    <div className="mt-3">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold ${
                        table.status.toLowerCase() === 'available'
                          ? 'bg-zinc-800 text-zinc-400'
                          : table.status.toLowerCase() === 'occupied'
                            ? 'bg-orange-500/10 text-orange-400'
                            : 'bg-blue-500/10 text-blue-400'
                      }`}>
                        {table.status.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  {/* Actions footer */}
                  <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-1">
                    <button
                      onClick={() => handleUpdateStatus(table.id, 'available')}
                      disabled={table.status.toLowerCase() === 'available'}
                      className="flex-1 py-1 rounded bg-zinc-800 hover:bg-zinc-750 disabled:opacity-30 disabled:hover:bg-zinc-800 text-[9px] font-bold text-zinc-400 cursor-pointer text-center"
                    >
                      Clear
                    </button>
                    <button
                      onClick={() => handleUpdateStatus(table.id, 'occupied')}
                      disabled={table.status.toLowerCase() === 'occupied'}
                      className="flex-1 py-1 rounded bg-orange-500/10 hover:bg-orange-500/20 disabled:opacity-30 disabled:hover:bg-transparent text-[9px] font-bold text-orange-400 cursor-pointer text-center"
                    >
                      Occupy
                    </button>
                    <button
                      onClick={() => handleUpdateStatus(table.id, 'reserved')}
                      disabled={table.status.toLowerCase() === 'reserved'}
                      className="flex-1 py-1 rounded bg-blue-500/10 hover:bg-blue-500/20 disabled:opacity-30 disabled:hover:bg-transparent text-[9px] font-bold text-blue-400 cursor-pointer text-center"
                    >
                      Book
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}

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
