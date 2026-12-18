import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { formatCurrencyINR } from '@family-expense-tracker/shared';
import {
  ShoppingBag,
  Plus,
  Check,
  Trash2,
  Edit2,
  Search,
  ArrowLeft,
  Sparkles,
  Zap,
  Tag,
  CheckCircle2,
  Clock,
  ArrowRight,
  Receipt,
  RotateCw
} from 'lucide-react';
import { BottomSheet } from '../components/BottomSheet';
import { ReachableSelect, ReachableOption } from '../components/ReachableSelect';
import { AppLoader } from '../components/AppLoader';
import { ConfirmationModal } from '../components/ConfirmationModal';

interface GroceryItem {
  id: number;
  name: string;
  quantity: string;
  category: string;
  isPurchased: boolean;
  estimatedCost: number;
  createdAt: string;
  purchasedAt?: string;
  addedByName?: string;
  purchasedByName?: string;
}

interface PantryChecklistViewProps {
  onBackToDashboard: () => void;
}

const CATEGORY_CHIPS = ['All', 'Groceries', 'Dairy', 'Vegetables', 'Cleaning', 'Snacks', 'Other'];

const PANTRY_PRESETS = [
  { name: 'Nandini Milk', qty: '1 Litre', cat: 'Dairy', cost: 50 },
  { name: 'Eggs', qty: '12 nos', cat: 'Groceries', cost: 90 },
  { name: 'Cooking Oil', qty: '1 Litre', cat: 'Groceries', cost: 140 },
  { name: 'Aashirvaad Atta', qty: '5 kg', cat: 'Groceries', cost: 280 },
  { name: 'Vim Dishwash Liquid', qty: '500 ml', cat: 'Cleaning', cost: 110 },
  { name: 'Onions', qty: '2 kg', cat: 'Vegetables', cost: 70 },
  { name: 'Tomatoes', qty: '1 kg', cat: 'Vegetables', cost: 40 },
  { name: 'Chai Tea Powder', qty: '500 g', cat: 'Groceries', cost: 160 }
];

export const PantryChecklistView: React.FC<PantryChecklistViewProps> = ({ onBackToDashboard }) => {
  const { user, members } = useAuth();
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Modal States
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<GroceryItem | null>(null);
  const [showConvertModal, setShowConvertModal] = useState<boolean>(false);
  const [itemToDelete, setItemToDelete] = useState<GroceryItem | null>(null);

  // Form States
  const [formName, setFormName] = useState<string>('');
  const [formQty, setFormQty] = useState<string>('');
  const [formCategory, setFormCategory] = useState<string>('Groceries');
  const [formCost, setFormCost] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Convert to Expense Form States
  const [convertTotalAmount, setConvertTotalAmount] = useState<string>('');
  const [convertExpenseName, setConvertExpenseName] = useState<string>('Household Groceries');
  const [convertPayerId, setConvertPayerId] = useState<number>(user?.id || 0);

  const [notification, setNotification] = useState<{ msg: string; isError?: boolean } | null>(null);

  const showToast = (msg: string, isError = false) => {
    setNotification({ msg, isError });
    setTimeout(() => setNotification(null), 3000);
  };

  const loadItems = async () => {
    try {
      setLoading(true);
      const res = await api.getGroceryItems();
      if (res.success && res.items) {
        setItems(res.items);
      }
    } catch (err) {
      console.error('Failed to load grocery items:', err);
      showToast('Failed to load pantry items.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const pendingItems = useMemo(() => items.filter((i) => !i.isPurchased), [items]);
  const purchasedItems = useMemo(() => items.filter((i) => i.isPurchased), [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(search.toLowerCase().trim()) ||
        item.category.toLowerCase().includes(search.toLowerCase().trim());
      const matchesCategory =
        selectedCategory === 'All' || item.category.toLowerCase() === selectedCategory.toLowerCase();
      return matchesSearch && matchesCategory;
    });
  }, [items, search, selectedCategory]);

  const totalEstimatedPendingCost = useMemo(() => {
    return pendingItems.reduce((acc, i) => acc + (Number(i.estimatedCost) || 0), 0);
  }, [pendingItems]);

  const totalPurchasedCost = useMemo(() => {
    return purchasedItems.reduce((acc, i) => acc + (Number(i.estimatedCost) || 0), 0);
  }, [purchasedItems]);

  // Handle Toggle Purchased
  const handleToggle = async (item: GroceryItem) => {
    try {
      // Optimistic update
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, isPurchased: !i.isPurchased } : i))
      );
      await api.toggleGroceryPurchased(item.id);
      showToast(item.isPurchased ? `Marked "${item.name}" as needed.` : `Marked "${item.name}" as bought!`);
      loadItems();
    } catch (err: any) {
      showToast(err.message || 'Failed to update item.', true);
      loadItems();
    }
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormName('');
    setFormQty('');
    setFormCategory('Groceries');
    setFormCost('');
    setFormError(null);
    setShowAddModal(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (item: GroceryItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormQty(item.quantity || '');
    setFormCategory(item.category || 'Groceries');
    setFormCost(item.estimatedCost ? String(item.estimatedCost) : '');
    setFormError(null);
    setShowAddModal(true);
  };

  // Quick Preset Add
  const handleApplyPreset = (p: { name: string; qty: string; cat: string; cost: number }) => {
    setFormName(p.name);
    setFormQty(p.qty);
    setFormCategory(p.cat);
    setFormCost(String(p.cost));
    setFormError(null);
  };

  // Save Item (Create or Edit)
  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError('Please enter an item name.');
      return;
    }
    try {
      setIsSaving(true);
      setFormError(null);
      const cleanCost = parseFloat(formCost) || 0;
      if (editingItem) {
        await api.updateGroceryItem(editingItem.id, {
          name: formName.trim(),
          quantity: formQty.trim(),
          category: formCategory.trim(),
          estimatedCost: cleanCost
        });
        showToast(`Updated "${formName.trim()}".`);
      } else {
        await api.createGroceryItem({
          name: formName.trim(),
          quantity: formQty.trim(),
          category: formCategory.trim(),
          estimatedCost: cleanCost
        });
        showToast(`Added "${formName.trim()}" to pantry list!`);
      }
      setShowAddModal(false);
      loadItems();
    } catch (err: any) {
      const msg = err.message || 'Failed to save grocery item. Please try again.';
      setFormError(msg);
      showToast(msg, true);
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Item
  const handleDeleteItem = async () => {
    if (!itemToDelete) return;
    try {
      await api.deleteGroceryItem(itemToDelete.id);
      showToast(`Removed "${itemToDelete.name}".`);
      setItems((prev) => prev.filter((i) => i.id !== itemToDelete.id));
      setItemToDelete(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to delete item.', true);
    }
  };

  // Open Convert to Expense Modal
  const handleOpenConvert = () => {
    const purchased = items.filter((i) => i.isPurchased);
    const sum = purchased.reduce((acc, i) => acc + (Number(i.estimatedCost) || 0), 0);
    setConvertTotalAmount(sum > 0 ? String(sum) : '');
    setConvertExpenseName(
      purchased.length > 0
        ? `Pantry: ${purchased.slice(0, 3).map((i) => i.name).join(', ')}${purchased.length > 3 ? ` +${purchased.length - 3}` : ''}`
        : 'Household Groceries'
    );
    setConvertPayerId(user?.id || 0);
    setShowConvertModal(true);
  };

  // Convert to Shared Expense Submit
  const handleConvertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(convertTotalAmount);
    if (!amount || amount <= 0) {
      showToast('Please enter a valid expense amount.', true);
      return;
    }
    try {
      setIsSaving(true);
      const purchasedIds = items.filter((i) => i.isPurchased).map((i) => i.id);
      const res = await api.convertGroceryToExpense({
        itemIds: purchasedIds,
        totalAmount: amount,
        name: convertExpenseName.trim(),
        paidByUserId: convertPayerId
      });
      showToast(res.message || 'Converted to shared household expense!');
      setShowConvertModal(false);
      loadItems();
    } catch (err: any) {
      showToast(err.message || 'Failed to convert to expense.', true);
    } finally {
      setIsSaving(false);
    }
  };

  const payerOptions: ReachableOption[] = (members || []).map((m: any) => ({
    value: m.id,
    label: `${m.name} ${m.id === user?.id ? '(You)' : ''}`
  }));

  if (loading && items.length === 0) {
    return <AppLoader message="Loading household pantry & groceries..." compact />;
  }

  return (
    <div style={{ padding: '16px 16px 100px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Toast Notification */}
      {notification && (
        <div
          style={{
            position: 'fixed',
            top: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 10000,
            background: notification.isError ? 'var(--error)' : 'var(--primary)',
            color: '#FFFFFF',
            padding: '10px 20px',
            borderRadius: 24,
            fontSize: 13,
            fontWeight: 600,
            boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
            animation: 'overlayFadeIn 0.2s ease-out'
          }}
        >
          {notification.msg}
        </div>
      )}

      {/* Header Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <button
          type="button"
          onClick={onBackToDashboard}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            background: 'var(--bg-card)',
            border: '1.5px solid var(--border-subtle)',
            borderRadius: 14,
            padding: '8px 14px',
            color: 'var(--text-primary)',
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          <ArrowLeft size={16} />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="btn-primary"
          style={{ minHeight: 40, padding: '0 16px', fontSize: 13, gap: 6, whiteSpace: 'nowrap', flexShrink: 0 }}
        >
          <Plus size={16} />
          <span>+ Add Need</span>
        </button>
      </div>

      {/* Overview Metric Banner */}
      <div
        className="fintech-card"
        style={{
          padding: 18,
          borderRadius: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          background: 'linear-gradient(135deg, var(--bg-card) 0%, var(--primary-subtle) 100%)',
          border: '1.5px solid var(--border-subtle)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'var(--primary)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 14px rgba(213, 72, 16, 0.3)'
              }}
            >
              <ShoppingBag size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Household Pantry & Needs
              </h2>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Live shared grocery checklist for all roommates
              </span>
            </div>
          </div>
        </div>

        {/* 3-Pill Summary Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <div
            style={{
              background: 'var(--bg-app)',
              padding: '10px 12px',
              borderRadius: 14,
              border: '1px solid var(--border-subtle)',
              textAlign: 'center'
            }}
          >
            <div style={{ fontSize: 18, fontWeight: 800, color: '#F59E0B' }}>{pendingItems.length}</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginTop: 2 }}>
              Needs to Buy
            </div>
          </div>

          <div
            style={{
              background: 'var(--bg-app)',
              padding: '10px 12px',
              borderRadius: 14,
              border: '1px solid var(--border-subtle)',
              textAlign: 'center'
            }}
          >
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--success)' }}>{purchasedItems.length}</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginTop: 2 }}>
              Bought / In Stock
            </div>
          </div>

          <div
            style={{
              background: 'var(--bg-app)',
              padding: '10px 12px',
              borderRadius: 14,
              border: '1px solid var(--border-subtle)',
              textAlign: 'center'
            }}
          >
            <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--primary)' }}>
              {formatCurrencyINR(totalEstimatedPendingCost)}
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginTop: 2 }}>
              Est. Needed
            </div>
          </div>
        </div>

        {/* 1-Tap Convert Bought to Expense CTA */}
        {purchasedItems.length > 0 && (
          <button
            type="button"
            onClick={handleOpenConvert}
            className="btn-primary"
            style={{
              width: '100%',
              minHeight: 42,
              fontSize: 13,
              fontWeight: 700,
              gap: 8,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)'
            }}
          >
            <Receipt size={16} />
            <span>Convert {purchasedItems.length} Bought Items to Shared Expense</span>
            <ArrowRight size={15} />
          </button>
        )}
      </div>

      {/* Search Input Bar with Loading Spinner & Category Pills */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadItems();
          }}
          style={{ display: 'flex', gap: 8, width: '100%' }}
        >
          <div style={{ position: 'relative', flex: 1 }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 14,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-tertiary)'
              }}
            />
            <input
              type="text"
              placeholder="Search pantry need, milk, veggies..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-control"
              style={{ height: 42, paddingLeft: 38, fontSize: 13 }}
            />
          </div>
          <button
            type="submit"
            className="btn-primary"
            disabled={loading}
            style={{ minHeight: 42, padding: '0 16px', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, flexShrink: 0 }}
          >
            {loading ? (
              <>
                <RotateCw size={14} className="spin" />
                <span>Searching...</span>
              </>
            ) : (
              <>
                <Search size={14} />
                <span>Search</span>
              </>
            )}
          </button>
        </form>

        {/* Horizontal Category Filter Pills */}
        <div
          className="mobile-scroll-row"
          style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}
        >
          {CATEGORY_CHIPS.map((cat) => {
            const isActive = selectedCategory.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`filter-pill ${isActive ? 'active' : ''}`}
                style={{
                  padding: '6px 14px',
                  borderRadius: 20,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: isActive ? '1.5px solid var(--primary)' : '1px solid var(--border-subtle)',
                  background: isActive ? 'var(--primary-subtle)' : 'var(--bg-card)',
                  color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 1: Pending Needs to Buy */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
            ● Needed for House ({pendingItems.length})
          </span>
          {totalEstimatedPendingCost > 0 && (
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Est. ~{formatCurrencyINR(totalEstimatedPendingCost)}
            </span>
          )}
        </div>

        {filteredItems.filter((i) => !i.isPurchased).length === 0 ? (
          <div
            className="fintech-card"
            style={{ textAlign: 'center', padding: '28px 16px', color: 'var(--text-secondary)' }}
          >
            <CheckCircle2 size={32} color="var(--success)" style={{ margin: '0 auto 8px auto' }} />
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
              All household needs are stocked!
            </div>
            <span style={{ fontSize: 12 }}>Tap "+ Add Need" above when groceries or supplies are running low.</span>
          </div>
        ) : (
          filteredItems
            .filter((i) => !i.isPurchased)
            .map((item) => (
              <div
                key={item.id}
                className="fintech-card"
                style={{
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  borderRadius: 16
                }}
              >
                {/* Left: Checkbox & Name */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                  <button
                    type="button"
                    onClick={() => handleToggle(item)}
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      border: '2px solid var(--border-subtle)',
                      background: 'var(--bg-app)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                    title="Tap to mark as bought"
                  />

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {item.name}
                      </span>
                      {item.quantity && (
                        <span
                          style={{
                            fontSize: 11,
                            padding: '2px 8px',
                            borderRadius: 12,
                            background: 'var(--primary-subtle)',
                            color: 'var(--primary)',
                            fontWeight: 600
                          }}
                        >
                          {item.quantity}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2, display: 'flex', gap: 8 }}>
                      <span>Category: {item.category}</span>
                      {item.addedByName && <span>· Added by {item.addedByName}</span>}
                    </div>
                  </div>
                </div>

                {/* Right: Cost & Quick Actions */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                  {item.estimatedCost > 0 && (
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', textAlign: 'right' }}>
                      ~{formatCurrencyINR(item.estimatedCost)}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenEdit(item)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      padding: 4
                    }}
                  >
                    <Edit2 size={15} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setItemToDelete(item)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--error)',
                      cursor: 'pointer',
                      padding: 4
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))
        )}
      </div>

      {/* Section 2: Recently Bought / Stocked */}
      {purchasedItems.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              ✓ Stocked in Pantry ({purchasedItems.length})
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Tap check to re-add</span>
          </div>

          {filteredItems
            .filter((i) => i.isPurchased)
            .map((item) => (
              <div
                key={item.id}
                className="fintech-card"
                style={{
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  borderRadius: 14,
                  opacity: 0.72,
                  background: 'var(--bg-app)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                  <button
                    type="button"
                    onClick={() => handleToggle(item)}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      background: 'var(--success)',
                      color: '#FFFFFF',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                    title="Tap to uncheck and mark as needed"
                  >
                    <Check size={14} strokeWidth={3} />
                  </button>

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13.5, textDecoration: 'line-through', color: 'var(--text-secondary)' }}>
                      {item.name} {item.quantity ? `(${item.quantity})` : ''}
                    </div>
                    {item.purchasedByName && (
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
                        Bought by {item.purchasedByName}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                  {item.estimatedCost > 0 && (
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {formatCurrencyINR(item.estimatedCost)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setItemToDelete(item)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 2 }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}

      {/* Add / Edit Pantry Need Modal */}
      <BottomSheet
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={editingItem ? 'Edit Pantry Item' : 'Add Household Need'}
        subtitle="Shared grocery checklist for roommates"
      >
        <form onSubmit={handleSaveSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Quick Preset Chips (Only when adding) */}
          {!editingItem && (
            <div>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                ⚡ 1-Tap Quick Presets:
              </span>
              <div className="mobile-scroll-row" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
                {PANTRY_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => handleApplyPreset(p)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 14,
                      background: 'var(--bg-app)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: 11,
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}
                  >
                    + {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="input-group">
            <label className="input-label">Item Name *</label>
            <input
              type="text"
              className="input-control"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. Nandini Milk, Cooking Oil, Eggs"
              required
              autoFocus
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="input-group">
              <label className="input-label">Quantity</label>
              <input
                type="text"
                className="input-control"
                value={formQty}
                onChange={(e) => setFormQty(e.target.value)}
                placeholder="e.g. 1 Litre, 2 kg"
              />
            </div>

            <div className="input-group">
              <label className="input-label">Est. Cost (₹)</label>
              <input
                type="number"
                step="0.01"
                className="input-control"
                value={formCost}
                onChange={(e) => setFormCost(e.target.value)}
                placeholder="e.g. 120"
              />
            </div>
          </div>

          <div className="input-group">
            <label className="input-label">Category</label>
            <select
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
              className="input-control"
            >
              <option value="Groceries">Groceries</option>
              <option value="Dairy">Dairy</option>
              <option value="Vegetables">Vegetables</option>
              <option value="Cleaning">Cleaning & Detergent</option>
              <option value="Snacks">Snacks & Beverages</option>
              <option value="Other">Other Household Need</option>
            </select>
          </div>

          {formError && (
            <div style={{ background: 'var(--error-bg)', color: 'var(--error-text)', padding: 10, borderRadius: 10, fontSize: 13, border: '1px solid var(--error-border)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>⚠️</span>
              <span>{formError}</span>
            </div>
          )}

          <button
            type="submit"
            className="btn-primary"
            aria-busy={isSaving} disabled={isSaving || !formName.trim()}
            style={{ width: '100%', minHeight: 46, marginTop: 4 }}
          >
            <span>{isSaving ? 'Saving...' : editingItem ? 'Update Need' : 'Add to Pantry List'}</span>
          </button>
        </form>
      </BottomSheet>

      {/* Convert Bought Items to Shared Expense Modal */}
      <BottomSheet
        isOpen={showConvertModal}
        onClose={() => setShowConvertModal(false)}
        title="Convert to Shared Expense"
        subtitle={`Split cost of ${purchasedItems.length} bought pantry items across roommates`}
      >
        <form onSubmit={handleConvertSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="input-group">
            <label className="input-label">Total Expense Amount (₹) *</label>
            <input
              type="number"
              step="0.01"
              className="input-control"
              value={convertTotalAmount}
              onChange={(e) => setConvertTotalAmount(e.target.value)}
              placeholder="Enter total bill amount paid"
              required
              autoFocus
            />
          </div>

          <div className="input-group">
            <label className="input-label">Expense Description</label>
            <input
              type="text"
              className="input-control"
              value={convertExpenseName}
              onChange={(e) => setConvertExpenseName(e.target.value)}
              placeholder="e.g. Monthly Groceries & Supplies"
              required
            />
          </div>

          <ReachableSelect
            label="Who Paid For These Groceries?"
            title="Select Payer"
            value={convertPayerId}
            onChange={(val) => setConvertPayerId(Number(val))}
            options={payerOptions}
            placeholder="Select payer"
          />

          <div
            style={{
              background: 'var(--bg-app)',
              padding: 12,
              borderRadius: 12,
              border: '1px solid var(--border-subtle)',
              fontSize: 12,
              color: 'var(--text-secondary)'
            }}
          >
            <div>• Cost will be equally split across all active household roommates.</div>
            <div style={{ marginTop: 4 }}>• Net balances will automatically update.</div>
          </div>

          <button
            type="submit"
            className="btn-primary"
            aria-busy={isSaving} disabled={isSaving || !convertTotalAmount}
            style={{ width: '100%', minHeight: 46, marginTop: 4 }}
          >
            <span>{isSaving ? 'Recording Expense...' : 'Record as Shared Expense'}</span>
          </button>
        </form>
      </BottomSheet>

      {/* Delete Item Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(itemToDelete)}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleDeleteItem}
        title="Remove Pantry Item?"
        message={itemToDelete ? `Remove "${itemToDelete.name}" from household pantry list?` : ''}
        confirmText="Yes, Remove"
        type="danger"
      />
    </div>
  );
};
