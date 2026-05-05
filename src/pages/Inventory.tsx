import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where,
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Product } from '../types';
import { 
  Plus, 
  Edit2, 
  Trash2, 
  Search, 
  Filter, 
  AlertTriangle,
  Package,
  X,
  PlusCircle,
  Save
} from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import { useAuth } from '../App';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';
import PinModal from '../components/PinModal';
import { logActivity } from '../lib/audit';

export default function Inventory() {
  const { profile } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<{ type: 'save' | 'delete', data?: any }>({ type: 'save' });

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    price: 0,
    category: 'General',
    stock: 0,
    lowStockThreshold: 5,
    imageUrl: ''
  });

  useEffect(() => {
    if (!profile?.businessId) return;
    const q = query(
      collection(db, 'products'),
      where('businessId', '==', profile.businessId)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      setProducts(items);
      setLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'products');
    });

    return () => unsubscribe();
  }, [profile?.businessId]);

  const handleOpenModal = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name,
        sku: product.sku || '',
        price: product.price,
        category: product.category,
        stock: product.stock,
        lowStockThreshold: product.lowStockThreshold || 5,
        imageUrl: product.imageUrl || ''
      });
    } else {
      setEditingProduct(null);
      setFormData({
        name: '',
        sku: '',
        price: 0,
        category: 'General',
        stock: 0,
        lowStockThreshold: 5,
        imageUrl: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (profile?.role !== 'admin' && profile?.role !== 'owner') {
      alert("Only admins and owners can modify inventory.");
      return;
    }
    setPendingAction({ type: 'save' });
    setIsPinModalOpen(true);
  };

  const processSubmit = async () => {
    try {
      if (!profile?.businessId || !profile?.id) return;
      
      const data = {
        ...formData,
        businessId: profile.businessId,
        price: Number(formData.price),
        stock: Number(formData.stock),
        lowStockThreshold: Number(formData.lowStockThreshold),
        updatedAt: serverTimestamp()
      };

      if (editingProduct) {
        await updateDoc(doc(db, 'products', editingProduct.id), data);
        await logActivity(profile.businessId, profile.id, profile.name, 'UPDATE_PRODUCT', `Updated ${data.name} (SKU: ${data.sku})`);
      } else {
        await addDoc(collection(db, 'products'), data);
        await logActivity(profile.businessId, profile.id, profile.name, 'CREATE_PRODUCT', `Added ${data.name} (Price: ${data.price})`);
      }
      setIsModalOpen(false);
      setIsPinModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, editingProduct ? OperationType.UPDATE : OperationType.CREATE, 'products');
    }
  };

  const handleDelete = (id: string) => {
    if (profile?.role !== 'admin' && profile?.role !== 'owner') return;
    if (!confirm('Are you sure you want to delete this product?')) return;
    
    setPendingAction({ type: 'delete', data: id });
    setIsPinModalOpen(true);
  };

  const processDelete = async () => {
    const id = pendingAction.data;
    if (!id || !profile?.businessId || !profile?.id) return;

    try {
      const product = products.find(p => p.id === id);
      await deleteDoc(doc(db, 'products', id));
      await logActivity(profile.businessId, profile.id, profile.name, 'DELETE_PRODUCT', `Deleted product: ${product?.name || id}`);
      setIsPinModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'products');
    }
  };

  const [categoryFilter, setCategoryFilter] = useState('All');

  const categories = ['All', ...Array.from(new Set(products.map(p => p.category)))];

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         p.sku.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || p.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const lowStockProducts = products.filter(p => p.stock <= p.lowStockThreshold);

  const tier = profile?.subscriptionTier || 'starter';

  return (
    <div className="space-y-8 transition-colors duration-300">
      <header className="flex flex-col md:flex-row gap-6 items-start justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight uppercase italic underline decoration-brand-primary decoration-4 underline-offset-8">Inventory</h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium tracking-tight">
            {tier === 'premium' ? "Full control of stock and supplier data" : tier === 'standard' ? "Basic stock level monitoring" : "Standard catalog viewer"}
          </p>
        </div>
        {(profile?.role === 'admin' || profile?.role === 'owner') && tier !== 'starter' && (
          <button 
            onClick={() => handleOpenModal()}
            className="group flex items-center gap-2 bg-brand-primary text-slate-950 px-6 py-3.5 rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-brand-primary/20 transition-all active:scale-95 hover:opacity-90"
          >
            <PlusCircle className="w-5 h-5 group-hover:rotate-90 transition-transform" />
            Add Item
          </button>
        )}
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: 'Total items', value: products.length, icon: Package, color: 'text-brand-primary', bg: 'bg-brand-primary/10' },
          { label: 'Low Stock Items', value: lowStockProducts.length, icon: AlertTriangle, color: 'text-amber-500', bg: 'bg-amber-500/10' },
          { label: 'Out of Stock', value: products.filter(p => p.stock === 0).length, icon: X, color: 'text-rose-500', bg: 'bg-rose-500/10' },
        ].map((stat, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-4">
             <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center", stat.bg, stat.color)}>
                <stat.icon className="w-6 h-6" />
             </div>
             <div>
                <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none mb-1">{stat.label}</p>
                <h3 className="text-2xl font-black text-slate-950 dark:text-white tracking-tighter leading-none">{stat.value}</h3>
             </div>
          </div>
        ))}
      </div>

      {tier === 'starter' && (
        <div className="bg-brand-secondary/5 dark:bg-brand-secondary/10 border border-brand-secondary/20 rounded-3xl p-6 flex flex-col md:flex-row items-center gap-6 animate-in fade-in slide-in-from-top-4">
          <div className="bg-brand-secondary/10 p-4 rounded-2xl text-brand-secondary">
            <Package className="w-8 h-8" />
          </div>
          <div className="flex-1 text-center md:text-left">
            <h3 className="text-lg font-black text-brand-secondary tracking-tighter uppercase italic">View Only Access</h3>
            <p className="text-slate-500 dark:text-slate-400 font-black text-[11px] uppercase tracking-widest mt-1">Upgrade your plan to enable inventory management and product registration.</p>
          </div>
          <Link to="/upgrade" className="text-brand-secondary font-black text-[10px] uppercase tracking-widest border-2 border-brand-secondary/30 px-6 py-2 rounded-xl hover:bg-brand-secondary/10 transition-all">Upgrade Plan</Link>
        </div>
      )}

      {lowStockProducts.length > 0 && (
        <div className="bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/20 rounded-3xl p-6 flex flex-col md:flex-row items-center gap-6 animate-in fade-in slide-in-from-top-4">
          <div className="bg-amber-500/10 p-4 rounded-2xl text-amber-500">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div className="flex-1 text-center md:text-left">
            <h3 className="text-lg font-black text-amber-600 tracking-tighter uppercase italic">Low Stock Warning</h3>
            <p className="text-slate-500 dark:text-slate-400 font-black text-[11px] uppercase tracking-widest mt-1">Alert: {lowStockProducts.length} items are nearing zero-stock threshold.</p>
          </div>
          <button className="text-amber-600 font-black text-[10px] uppercase tracking-widest hover:underline px-4">Review Inventory</button>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-8 py-6 border-b border-slate-50 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input 
                type="text"
                placeholder="Search by name or SKU..."
                className="w-full pl-10 pr-4 h-11 bg-slate-50 dark:bg-slate-950 rounded-xl border border-transparent focus:border-brand-primary outline-none text-sm font-black dark:text-white"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
          
          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-50 dark:border-slate-800 mt-2">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  "px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all",
                  categoryFilter === cat 
                    ? "bg-brand-primary text-slate-950 shadow-lg shadow-brand-primary/20" 
                    : "bg-slate-50 dark:bg-slate-800 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50/50 dark:bg-slate-950/20">
              <tr>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Product Info</th>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-center">Unit Price</th>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-center">In Stock</th>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Category</th>
                <th className="px-8 py-4 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
              {filteredProducts.map(product => (
                <tr key={product.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group">
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex-shrink-0 overflow-hidden border border-slate-200 dark:border-slate-700">
                        <img 
                          src={product.imageUrl || `https://api.dicebear.com/7.x/shapes/svg?seed=${product.name}`} 
                          className="w-full h-full object-cover" 
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div>
                        <div className="font-black text-slate-900 dark:text-white group-hover:text-brand-primary transition-colors flex items-center gap-2">
                          {product.name}
                          {product.stock <= product.lowStockThreshold && (
                            <span className="w-2 h-2 bg-rose-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(244,63,94,0.5)]" />
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 font-black tracking-widest uppercase italic">{product.sku || 'No SKU'}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-5 text-center">
                    <span className="font-black text-slate-900 dark:text-white">{formatCurrency(product.price)}</span>
                  </td>
                  <td className="px-8 py-5 text-center">
                    <div className="flex flex-col items-center">
                      <span className={cn(
                        "text-sm font-black min-w-[32px] inline-block",
                        product.stock <= (product.lowStockThreshold || 5) ? "text-rose-500" : "text-slate-700 dark:text-slate-300"
                      )}>
                        {product.stock}
                      </span>
                      {product.stock <= (product.lowStockThreshold || 5) && (
                         <div className="text-[8px] font-black text-rose-500 uppercase tracking-widest">Restock</div>
                      )}
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <span className="px-3 py-1 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-lg text-[10px] font-black uppercase tracking-widest">{product.category}</span>
                  </td>
                  <td className="px-8 py-5 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      {tier !== 'starter' && (
                        <>
                          <button 
                            onClick={() => handleOpenModal(product)}
                            className="p-2 text-slate-400 hover:text-brand-primary hover:bg-brand-primary/10 rounded-lg transition-all"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDelete(product.id)}
                            className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredProducts.length === 0 && !loading && (
                <tr>
                  <td colSpan={5} className="px-8 py-20 text-center">
                    <div className="flex flex-col items-center gap-4 text-gray-300">
                      <Package className="w-16 h-16" />
                      <div>
                        <p className="text-lg font-bold text-gray-400">No products found</p>
                        <p className="text-sm">Try adjusting your search filters</p>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
             <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
              <motion.div initial={{ scale: 0.95, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 20 }} className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl relative z-10 overflow-hidden border border-slate-100 dark:border-slate-800">
                <form onSubmit={handleSubmit} className="p-8">
                  <div className="flex items-center justify-between mb-8">
                    <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic">{editingProduct ? 'Update Item' : 'New Catalog Item'}</h2>
                    <button type="button" onClick={() => setIsModalOpen(false)} className="p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl">
                      <X className="w-6 h-6" />
                    </button>
                  </div>

                  <div className="space-y-5">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="col-span-2">
                        <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Product Name</label>
                        <input 
                          required
                          className="w-full h-12 bg-slate-50 dark:bg-slate-950 border border-transparent focus:border-brand-primary rounded-xl px-4 transition-all font-black dark:text-white outline-none"
                          value={formData.name}
                          onChange={e => setFormData({...formData, name: e.target.value})}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 ml-1">SKU / ID</label>
                        <input 
                          className="w-full h-12 bg-slate-50 dark:bg-slate-950 border border-transparent focus:border-brand-primary rounded-xl px-4 transition-all font-black dark:text-white outline-none"
                          value={formData.sku}
                          onChange={e => setFormData({...formData, sku: e.target.value})}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Category</label>
                        <select 
                          className="w-full h-12 bg-slate-50 dark:bg-slate-950 border border-transparent focus:border-brand-primary rounded-xl px-4 transition-all font-black dark:text-white outline-none"
                          value={formData.category}
                          onChange={e => setFormData({...formData, category: e.target.value})}
                        >
                          <option>Beverages</option>
                          <option>Food</option>
                          <option>Retail</option>
                          <option>Bakery</option>
                          <option>General</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Unit Price</label>
                        <input 
                          type="number"
                          required
                          className="w-full h-12 bg-slate-50 dark:bg-slate-950 border border-transparent focus:border-brand-primary rounded-xl px-4 transition-all font-black text-brand-primary outline-none"
                          value={formData.price}
                          onChange={e => setFormData({...formData, price: Number(e.target.value)})}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Cur. Stock</label>
                        <input 
                          type="number"
                          required
                          className="w-full h-12 bg-slate-50 dark:bg-slate-950 border border-transparent focus:border-brand-primary rounded-xl px-4 transition-all font-black dark:text-white outline-none"
                          value={formData.stock}
                          onChange={e => setFormData({...formData, stock: Number(e.target.value)})}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Threshold</label>
                        <input 
                          type="number"
                          className="w-full h-12 bg-slate-50 dark:bg-slate-950 border border-transparent focus:border-brand-primary rounded-xl px-4 transition-all font-black dark:text-white outline-none"
                          value={formData.lowStockThreshold}
                          onChange={e => setFormData({...formData, lowStockThreshold: Number(e.target.value)})}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-10 flex gap-4">
                    <button 
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="flex-1 h-14 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl font-black uppercase tracking-widest text-xs hover:opacity-80 transition-all"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit"
                      className="flex-1 h-14 bg-brand-primary text-slate-950 rounded-2xl font-black uppercase tracking-widest text-xs shadow-lg shadow-brand-primary/20 flex items-center justify-center gap-2 transition-transform active:scale-[0.98] hover:opacity-90"
                    >
                      <Save className="w-4 h-4" />
                      Commit Changes
                    </button>
                  </div>
                </form>
              </motion.div>
          </div>
        )}
      </AnimatePresence>

      <PinModal 
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onVerified={pendingAction.type === 'save' ? processSubmit : processDelete}
        actionTitle={pendingAction.type === 'save' ? (editingProduct ? 'Update Product' : 'Add Product') : 'Delete Product'}
      />
    </div>
  );
}
