'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { 
  Plus, 
  Utensils, 
  Search, 
  ToggleLeft, 
  ToggleRight, 
  FolderPlus, 
  Loader2,
  Trash2,
  Edit2,
  Check,
  AlertCircle
} from 'lucide-react';

interface Category {
  id: number;
  name: string;
  description?: string;
  sort_order: number;
}

interface MenuItem {
  id: number;
  category_id: number;
  name: string;
  description?: string;
  price: number;
  tax_rate: number;
  is_veg: boolean;
  is_available: boolean;
  preparation_time?: number;
}

export default function MenuManagement() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCatId, setSelectedCatId] = useState<number | null>(null);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingCats, setLoadingCats] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [submittingCat, setSubmittingCat] = useState(false);
  const [submittingItem, setSubmittingItem] = useState(false);

  // Modals / Form States
  const [showCatModal, setShowCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  
  const [showItemModal, setShowItemModal] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemVeg, setNewItemVeg] = useState(true);
  const [newItemTax, setNewItemTax] = useState('5.0');
  const [newItemPrepTime, setNewItemPrepTime] = useState('15');

  const [error, setError] = useState<string | null>(null);

  // Fetch categories
  useEffect(() => {
    async function fetchCategories() {
      try {
        setLoadingCats(true);
        const cats = await api.get<Category[]>('/menu/categories');
        setCategories(cats);
        if (cats.length > 0) {
          setSelectedCatId(cats[0].id);
        }
      } catch (err: any) {
        setError('Failed to load categories');
      } finally {
        setLoadingCats(false);
      }
    }
    fetchCategories();
  }, []);

  // Fetch items when selected category changes
  useEffect(() => {
    if (selectedCatId === null) return;
    
    async function fetchItems() {
      try {
        setLoadingItems(true);
        const data = await api.get<{ items: MenuItem[] }>('/menu/items', { 
          params: { category_id: selectedCatId || undefined } 
        });
        setItems(data.items || []);
      } catch (err: any) {
        setError('Failed to load menu items');
      } finally {
        setLoadingItems(false);
      }
    }
    fetchItems();
  }, [selectedCatId]);

  // Handle Add Category
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName) return;
    setSubmittingCat(true);
    try {
      const created = await api.post<Category>('/menu/categories', {
        name: newCatName,
        description: newCatDesc,
        sort_order: categories.length + 1
      });
      setCategories([...categories, created]);
      setSelectedCatId(created.id);
      setNewCatName('');
      setNewCatDesc('');
      setShowCatModal(false);
    } catch (err: any) {
      setError(err.message || 'Failed to create category');
    } finally {
      setSubmittingCat(false);
    }
  };

  // Handle Add Menu Item
  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName || !newItemPrice || selectedCatId === null) return;
    setSubmittingItem(true);
    try {
      const created = await api.post<MenuItem>('/menu/items', {
        category_id: selectedCatId,
        name: newItemName,
        description: newItemDesc,
        price: parseFloat(newItemPrice),
        tax_rate: parseFloat(newItemTax),
        is_veg: newItemVeg,
        preparation_time: parseInt(newItemPrepTime) || 15
      });
      setItems([...items, created]);
      setNewItemName('');
      setNewItemPrice('');
      setNewItemDesc('');
      setNewItemVeg(true);
      setNewItemTax('5.0');
      setNewItemPrepTime('15');
      setShowItemModal(false);
    } catch (err: any) {
      setError(err.message || 'Failed to create menu item');
    } finally {
      setSubmittingItem(false);
    }
  };

  // Toggle item availability
  const handleToggleAvailability = async (item: MenuItem) => {
    try {
      const updated = await api.put<MenuItem>(`/menu/items/${item.id}/toggle`);
      setItems(items.map(i => i.id === item.id ? { ...i, is_available: updated.is_available } : i));
    } catch (err: any) {
      setError('Failed to toggle availability');
    }
  };

  const filteredItems = items.filter(item => 
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">Menu Configuration</h1>
          <p className="text-sm text-zinc-400 mt-1">Manage categories, dishes, modifiers, and item statuses</p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p>{error}</p>
          <button onClick={() => setError(null)} className="ml-auto text-xs underline font-bold cursor-pointer">Dismiss</button>
        </div>
      )}

      {/* Main Panel Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Category Panel */}
        <div className="md:col-span-1 glass-panel rounded-2xl p-4 flex flex-col h-[calc(100vh-220px)] min-h-[400px]">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-zinc-800">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Categories</span>
            <button 
              onClick={() => setShowCatModal(true)} 
              className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-violet-400 hover:text-violet-300 rounded-lg transition-all cursor-pointer"
              title="Add Category"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {loadingCats ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-5 w-5 animate-spin text-zinc-600" />
              </div>
            ) : categories.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-12">No categories found</p>
            ) : (
              categories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCatId(cat.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all border ${
                    selectedCatId === cat.id 
                      ? 'bg-violet-600/10 border-violet-500/25 text-violet-400' 
                      : 'bg-transparent border-transparent text-zinc-400 hover:bg-zinc-800/40 hover:text-white'
                  }`}
                >
                  {cat.name}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Menu Items Grid */}
        <div className="md:col-span-3 glass-panel rounded-2xl p-6 flex flex-col h-[calc(100vh-220px)] min-h-[400px]">
          {/* Item List Header Toolbar */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6 pb-4 border-b border-zinc-800">
            {/* Search */}
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                placeholder="Search items in category..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="glass-input block w-full rounded-xl py-2 pl-9 pr-4 text-xs text-white"
              />
            </div>
            
            {/* Action buttons */}
            {selectedCatId !== null && (
              <button 
                onClick={() => setShowItemModal(true)}
                className="w-full sm:w-auto px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Add Menu Item
              </button>
            )}
          </div>

          {/* Items Display */}
          <div className="flex-1 overflow-y-auto pr-1">
            {loadingItems ? (
              <div className="flex items-center justify-center py-24">
                <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-zinc-500 gap-3">
                <Utensils className="h-10 w-10 text-zinc-700" />
                <p className="text-xs font-medium">No dishes found in this category</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredItems.map(item => (
                  <div key={item.id} className="relative rounded-xl border border-zinc-800 bg-zinc-900/30 p-4 hover:border-zinc-750 transition-colors flex flex-col justify-between">
                    <div>
                      {/* Title & Veg Label */}
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-xs font-bold text-white tracking-wide truncate">{item.name}</h3>
                        <span className={`h-4 w-4 shrink-0 rounded border flex items-center justify-center ${
                          item.is_veg 
                            ? 'border-emerald-500/35 bg-emerald-500/5 text-[8px] font-extrabold text-emerald-400' 
                            : 'border-red-500/35 bg-red-500/5 text-[8px] font-extrabold text-red-400'
                        }`} title={item.is_veg ? 'Vegetarian' : 'Non-Vegetarian'}>
                          ●
                        </span>
                      </div>

                      {/* Desc */}
                      <p className="text-[10px] text-zinc-500 mt-1.5 leading-relaxed line-clamp-2">
                        {item.description || 'No description provided'}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between">
                      {/* Price */}
                      <div>
                        <p className="text-[9px] font-semibold text-zinc-500 uppercase tracking-wide">Price</p>
                        <p className="text-xs font-extrabold text-violet-400">₹{item.price}</p>
                      </div>

                      {/* Availability toggle */}
                      <button
                        onClick={() => handleToggleAvailability(item)}
                        className={`flex items-center gap-1.5 text-[10px] font-bold rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer ${
                          item.is_available
                            ? 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                            : 'bg-zinc-800 text-zinc-500 hover:bg-zinc-700'
                        }`}
                      >
                        {item.is_available ? 'Available' : 'Unavailable'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Category Modal */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowCatModal(false)} />
          <div className="relative w-full max-w-sm glass-panel rounded-2xl p-6 shadow-2xl animate-fade-in">
            <h2 className="text-base font-bold text-white mb-4">Add Menu Category</h2>
            <form onSubmit={handleAddCategory} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Category Name</label>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g. Desserts"
                  className="glass-input block w-full rounded-xl py-2 px-3 text-xs text-white mt-1.5"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Description</label>
                <textarea
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="e.g. Sweet delicacies to complete your meal"
                  rows={3}
                  className="glass-input block w-full rounded-xl py-2 px-3 text-xs text-white mt-1.5 resize-none"
                />
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowCatModal(false)}
                  className="px-4 py-2 border border-zinc-800 rounded-xl text-xs font-semibold text-zinc-400 hover:bg-zinc-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCat}
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {submittingCat && <Loader2 className="h-3 w-3 animate-spin" />} Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Item Modal */}
      {showItemModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowItemModal(false)} />
          <div className="relative w-full max-w-md glass-panel rounded-2xl p-6 shadow-2xl animate-fade-in">
            <h2 className="text-base font-bold text-white mb-4">Add Menu Item</h2>
            <form onSubmit={handleAddItem} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Item Name</label>
                  <input
                    type="text"
                    required
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    placeholder="e.g. Sizzling Brownie"
                    className="glass-input block w-full rounded-xl py-2 px-3 text-xs text-white mt-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Price (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newItemPrice}
                    onChange={(e) => setNewItemPrice(e.target.value)}
                    placeholder="e.g. 199"
                    className="glass-input block w-full rounded-xl py-2 px-3 text-xs text-white mt-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Tax Rate (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={newItemTax}
                    onChange={(e) => setNewItemTax(e.target.value)}
                    className="glass-input block w-full rounded-xl py-2 px-3 text-xs text-white mt-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Prep Time (mins)</label>
                  <input
                    type="number"
                    value={newItemPrepTime}
                    onChange={(e) => setNewItemPrepTime(e.target.value)}
                    className="glass-input block w-full rounded-xl py-2 px-3 text-xs text-white mt-1.5"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wide mb-3">Food Tag</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setNewItemVeg(true)}
                      className={`flex-1 py-1.5 border rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        newItemVeg 
                          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-400' 
                          : 'bg-transparent border-zinc-800 text-zinc-500'
                      }`}
                    >
                      Veg
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewItemVeg(false)}
                      className={`flex-1 py-1.5 border rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        !newItemVeg 
                          ? 'bg-red-500/10 border-red-500/35 text-red-400' 
                          : 'bg-transparent border-zinc-800 text-zinc-500'
                      }`}
                    >
                      Non-Veg
                    </button>
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Description</label>
                <textarea
                  value={newItemDesc}
                  onChange={(e) => setNewItemDesc(e.target.value)}
                  placeholder="e.g. Rich chocolate brownie served with hot fudge sauce and vanilla ice cream"
                  rows={2}
                  className="glass-input block w-full rounded-xl py-2 px-3 text-xs text-white mt-1.5 resize-none"
                />
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowItemModal(false)}
                  className="px-4 py-2 border border-zinc-800 rounded-xl text-xs font-semibold text-zinc-400 hover:bg-zinc-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingItem}
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {submittingItem && <Loader2 className="h-3 w-3 animate-spin" />} Create Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
