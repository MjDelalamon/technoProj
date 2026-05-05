import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  getDocs, 
  addDoc, 
  serverTimestamp, 
  doc, 
  updateDoc, 
  increment,
  where,
  getDoc
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { Product, TransactionItem, Customer } from '../types';
import { 
  Search, 
  Plus, 
  Minus, 
  Trash2, 
  ShoppingCart, 
  CreditCard, 
  Wallet, 
  CheckCircle2,
  X,
  UserPlus,
  Users,
  ArrowRight,
  Printer,
  Download
} from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import { toPng } from 'html-to-image';
import { motion, AnimatePresence } from 'motion/react';

import { useAuth } from '../App';

export default function POS() {
  const { profile } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<(TransactionItem & { stock: number })[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkoutModal, setCheckoutModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'gcash'>('cash');
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastTransaction, setLastTransaction] = useState<any>(null);
  const [monthlyTxCount, setMonthlyTxCount] = useState(0);
  
  // Customers for loyalty
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const tier = profile?.subscriptionTier || 'starter';
  const txLimit = tier === 'starter' ? 50 : tier === 'standard' ? 200 : Infinity;

  useEffect(() => {
    if (profile?.businessId) {
      fetchData();
      fetchUsageStats();
    }
  }, [profile?.businessId]);

  const fetchUsageStats = async () => {
    if (!profile?.businessId) return;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const q = query(
      collection(db, 'transactions'),
      where('businessId', '==', profile.businessId),
      where('createdAt', '>=', startOfMonth)
    );
    const snap = await getDocs(q);
    setMonthlyTxCount(snap.size);
  };

  const fetchData = async () => {
    if (!profile?.businessId) return;
    setLoading(true);
    try {
      const q = query(
        collection(db, 'products'),
        where('businessId', '==', profile.businessId)
      );
      const snapshot = await getDocs(q);
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      setProducts(items);
      
      const cats = ['All', ...new Set(items.map(i => i.category))];
      setCategories(cats);

      // Customer system only for Standard and Premium per plan
      if (tier !== 'starter') {
        const custSnap = await getDocs(query(
          collection(db, 'customers'),
          where('businessId', '==', profile.businessId)
        ));
        setCustomers(custSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Customer)));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'products');
    } finally {
      setLoading(false);
    }
  };

  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;
    if (monthlyTxCount >= txLimit) {
      alert(`Package limit reached (${txLimit} transactions/mo). Please upgrade in Settings.`);
      return;
    }
    
    setCart(prev => {
      const existing = prev.find(item => item.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map(item => 
          item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { 
        productId: product.id, 
        name: product.name, 
        price: product.price, 
        quantity: 1, 
        stock: product.stock 
      }];
    });
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.productId === productId) {
        const newQty = Math.max(0, Math.min(item.quantity + delta, item.stock));
        return { ...item, quantity: newQty };
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const [redeemingPoints, setRedeemingPoints] = useState(false);
  const [discountAmount, setDiscountAmount] = useState(0);

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const finalTotal = Math.max(0, cartTotal - discountAmount);
  
  // Loyalty system: 1 point per ₱100 spent
  const pointsToEarn = tier === 'starter' ? 0 : Math.floor(finalTotal / 100);

  const toggleRedeem = () => {
    if (!selectedCustomer) return;
    if (redeemingPoints) {
      setRedeemingPoints(false);
      setDiscountAmount(0);
    } else {
      // 1 point = 1 peso discount. Cap discount at cart total.
      const discount = Math.min(cartTotal, selectedCustomer.loyaltyPoints);
      setDiscountAmount(discount);
      setRedeemingPoints(true);
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    
    // Check monthly transaction limit
    if (monthlyTxCount >= txLimit) {
      alert(`Monthly transaction limit reached for the ${tier} plan. Please upgrade to continue.`);
      return;
    }
    
    try {
      if (!profile?.businessId) return;
      const transactionData = {
        businessId: profile.businessId,
        items: cart.map(({ stock, ...rest }) => rest), 
        total: finalTotal,
        discount: discountAmount,
        pointsRedeemed: discountAmount,
        paymentMethod,
        customerId: tier !== 'starter' ? (selectedCustomer?.id || null) : null,
        pointsEarned: pointsToEarn,
        cashierId: profile?.id,
        cashierName: profile?.name || 'Staff',
        createdAt: serverTimestamp()
      };

      // 1. Create transaction record
      const docRef = await addDoc(collection(db, 'transactions'), transactionData);

      // 2. Update inventory stock
      if (tier !== 'starter') {
        for (const item of cart) {
          const productRef = doc(db, 'products', item.productId);
          await updateDoc(productRef, {
            stock: increment(-item.quantity),
            updatedAt: serverTimestamp()
          });
        }
      }

      // 3. Update loyalty for Standard and Premium
      if (selectedCustomer) {
        const customerRef = doc(db, 'customers', selectedCustomer.id);
        const earned = transactionData.pointsEarned;
        const redeemed = discountAmount;
        await updateDoc(customerRef, {
          loyaltyPoints: increment(earned - redeemed)
        });
      }

      setLastTransaction({ ...transactionData, id: docRef.id });
      setCart([]);
      setSelectedCustomer(null);
      setRedeemingPoints(false);
      setDiscountAmount(0);
      setCheckoutModal(false);
      setShowReceipt(true);
      fetchData();
      fetchUsageStats();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'transactions');
    }
  };

  const filteredProducts = products.filter(p => {
    const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.sku.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handlePrint = () => {
    if (!lastTransaction) return;

    // Create a hidden iframe for printing to ensure it works in preview
    const iframe = document.createElement('iframe');
    iframe.style.position = 'absolute';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;

    const receiptHtml = `
      <html>
        <head>
          <title>Receipt - ${lastTransaction.id.slice(-8).toUpperCase()}</title>
          <style>
            @page { margin: 0; }
            body { 
              font-family: 'Courier New', Courier, monospace; 
              font-size: 12px; 
              line-height: 1.4;
              color: black;
              padding: 20px;
              width: 80mm;
              margin: 0;
            }
            .text-center { text-align: center; }
            .font-black { font-weight: 900; }
            .font-bold { font-weight: bold; }
            .uppercase { text-transform: uppercase; }
            .border-b { border-bottom: 1px dashed black; }
            .my-2 { margin-top: 8px; margin-bottom: 8px; }
            .mb-4 { margin-bottom: 16px; }
            .flex { display: flex; }
            .justify-between { justify-content: space-between; }
            .flex-1 { flex: 1; }
            .shrink-0 { flex-shrink: 0; }
            .text-sm { font-size: 14px; }
            .mt-4 { margin-top: 16px; }
            .mt-6 { margin-top: 24px; }
            .pt-2 { padding-top: 8px; }
            .pt-1 { padding-top: 4px; }
            .border-t { border-top: 1px dashed black; }
            .border-t-solid { border-top: 1px solid black; }
          </style>
        </head>
        <body>
          <div class="text-center mb-4">
            <h2 class="text-sm font-black uppercase" style="margin: 0 0 4px 0;">${profile?.name || 'INTEGRIPOS'}</h2>
            <p style="font-size: 10px; margin: 0;">${profile?.email || ''}</p>
            <div class="border-b my-2"></div>
            <p style="font-size: 10px; margin: 0;" class="uppercase font-bold">Transaction: #${lastTransaction.id.slice(-8).toUpperCase()}</p>
            <p style="font-size: 10px; margin: 0;">${new Date().toLocaleString()}</p>
          </div>

          <div class="mb-4">
            ${lastTransaction.items.map((item: any) => `
              <div class="flex justify-between" style="padding-bottom: 2px;">
                <span class="flex-1">${item.quantity}x ${item.name}</span>
                <span class="shrink-0">${formatCurrency(item.price * item.quantity)}</span>
              </div>
            `).join('')}
          </div>

          <div class="border-t pt-2" style="font-size: 11px;">
            <div class="flex justify-between">
              <span>Subtotal:</span>
              <span>${formatCurrency(lastTransaction.total + (lastTransaction.discount || 0))}</span>
            </div>
            ${lastTransaction.discount > 0 ? `
              <div class="flex justify-between">
                <span>Discount:</span>
                <span>-${formatCurrency(lastTransaction.discount)}</span>
              </div>
            ` : ''}
            <div class="flex justify-between font-black text-sm border-t-solid pt-1 mt-2">
              <span>TOTAL:</span>
              <span>${formatCurrency(lastTransaction.total)}</span>
            </div>
          </div>

          <div class="mt-4 pt-2 border-t" style="font-size: 10px;">
            <p style="margin: 0;">Payment: ${lastTransaction.paymentMethod.toUpperCase()}</p>
            <p style="margin: 0;">Staff: ${lastTransaction.cashierName}</p>
            ${lastTransaction.pointsEarned > 0 ? `<p style="margin: 0;">Points Earned: ${lastTransaction.pointsEarned}</p>` : ''}
          </div>

          <div class="mt-6 text-center border-t pt-4">
            <p class="font-bold uppercase">Thank you for your business!</p>
            <p style="font-size: 9px; opacity: 0.6; margin-top: 4px;">Powered by IntegriPOS</p>
          </div>
          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() {
                window.parent.postMessage('print-complete', '*');
              };
            };
          </script>
        </body>
      </html>
    `;

    doc.write(receiptHtml);
    doc.close();

    // Listen for completion to clean up
    const handleMessage = (event: MessageEvent) => {
      if (event.data === 'print-complete') {
        document.body.removeChild(iframe);
        window.removeEventListener('message', handleMessage);
      }
    };
    window.addEventListener('message', handleMessage);
  };

  const handleDownloadImage = async () => {
    const element = document.getElementById('digital-receipt');
    if (!element) return;

    try {
      const dataUrl = await toPng(element, {
        backgroundColor: '#ffffff',
        style: {
          transform: 'scale(1)',
        }
      });
      
      const link = document.createElement('a');
      link.download = `receipt-${lastTransaction?.id.slice(-8).toUpperCase() || 'transaction'}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Error downloading receipt:', err);
    }
  };

  return (
    <div className="h-full flex flex-col gap-6 -mt-2 transition-colors duration-300">
      <header className="flex flex-col md:flex-row gap-4 items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight uppercase italic underline decoration-brand-primary decoration-4 underline-offset-8">Point of Sale</h1>
          <div className="flex items-center gap-4 mt-6">
             <span className={cn(
               "text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest",
               tier === 'premium' ? "bg-amber-100 text-amber-600" : tier === 'standard' ? "bg-brand-primary/10 text-brand-primary" : "bg-slate-100 dark:bg-slate-800 text-slate-500"
             )}>{tier} Plan</span>
             <p className="text-[10px] text-slate-400 dark:text-slate-500 font-black uppercase tracking-widest">{monthlyTxCount} / {txLimit} Monthly Transactions</p>
          </div>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input 
              type="text"
              placeholder="Search products or SKU..."
              className="w-full pl-10 pr-4 h-11 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:ring-2 focus:ring-brand-primary focus:border-transparent transition-all outline-none dark:text-white"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-6">
        {/* Products Grid */}
        <div className="flex-1 flex flex-col gap-4 overflow-hidden">
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide py-1">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "px-6 py-2.5 rounded-full text-sm font-black uppercase tracking-widest transition-all duration-200",
                  selectedCategory === cat
                    ? "bg-brand-primary text-slate-950 shadow-md shadow-brand-primary/30"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 pr-2">
            {filteredProducts.map(product => (
              <motion.button
                layout
                key={product.id}
                onClick={() => addToCart(product)}
                disabled={product.stock <= 0 && tier !== 'starter'} // Starter might not track stock strictly
                className={cn(
                  "p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-brand-primary hover:shadow-xl transition-all flex flex-col items-start text-left group relative",
                  product.stock <= 0 && tier !== 'starter' && "opacity-50 grayscale cursor-not-allowed"
                )}
              >
                {tier !== 'starter' && product.stock <= (product.lowStockThreshold || 5) && product.stock > 0 && (
                  <span className="absolute top-2 right-2 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest z-10">Low Stock</span>
                )}
                <div className="w-full aspect-square bg-slate-50 dark:bg-slate-800 rounded-xl mb-4 overflow-hidden">
                   <img 
                    src={product.imageUrl || `https://picsum.photos/seed/${product.id}/400/400`} 
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                    referrerPolicy="no-referrer"
                   />
                </div>
                <div className="flex-1 w-full">
                  <span className="text-[9px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-widest block mb-1">{product.category}</span>
                  <h3 className="font-extrabold text-slate-900 dark:text-white group-hover:text-brand-primary line-clamp-1 transition-colors">{product.name}</h3>
                  <p className="text-brand-primary font-black mt-1 text-lg italic">{formatCurrency(product.price)}</p>
                </div>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Sidebar Cart */}
        <div className="lg:w-96 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden">
          <div className="p-6 border-b border-slate-50 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-900/50">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2 uppercase tracking-tighter italic">
                <ShoppingCart className="w-5 h-5 text-brand-primary" />
                Current Order
              </h2>
              <span className="bg-brand-primary/10 text-brand-primary px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest">
                {cart.reduce((s,i) => s + i.quantity, 0)} Items
              </span>
            </div>

            {/* Customer Selector - Disabled for Starter */}
            <div className={cn("relative", tier === 'starter' && "opacity-30 grayscale cursor-not-allowed")}>
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Loyalty Member</span>
                {tier === 'starter' && <span className="text-[8px] bg-slate-200 dark:bg-slate-700 px-1 rounded uppercase">PRO</span>}
              </div>
              <select 
                disabled={tier === 'starter'}
                className="w-full h-11 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 text-sm font-bold focus:outline-none dark:text-white"
                value={selectedCustomer?.id || ''}
                onChange={(e) => {
                  const c = customers.find(cust => cust.id === e.target.value);
                  setSelectedCustomer(c || null);
                }}
              >
                <option value="">Guest Walk-in</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>{c.name} ({c.loyaltyPoints} pts)</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-300 dark:text-slate-700 gap-3">
                <ShoppingCart className="w-16 h-16 opacity-30" />
                <p className="text-sm font-black uppercase tracking-widest italic">Order is empty</p>
              </div>
            ) : (
              cart.map(item => (
                <div key={item.productId} className="flex gap-4 items-center animate-in fade-in slide-in-from-right-4 duration-300">
                  <div className="flex-1">
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm line-clamp-1">{item.name}</h4>
                    <p className="text-xs text-brand-primary font-black italic">{formatCurrency(item.price)}</p>
                  </div>
                  <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 px-2 py-1 rounded-xl border border-slate-100 dark:border-slate-700">
                    <button onClick={() => updateQuantity(item.productId, -1)} className="p-1 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-500">
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-6 text-center text-sm font-black dark:text-white">{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.productId, 1)} className="p-1 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-500">
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <button onClick={() => updateQuantity(item.productId, -item.quantity)} className="p-2 text-slate-300 hover:text-rose-500 transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="p-6 bg-slate-50 dark:bg-slate-900/50 space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-slate-500 font-bold uppercase tracking-widest">
                <span>Subtotal</span>
                <span>{formatCurrency(cartTotal)}</span>
              </div>
              {tier !== 'starter' && (
                <div className="flex justify-between text-xs text-brand-primary font-black italic">
                  <span className="flex items-center gap-1">Rewards ✨</span>
                  <span>+{pointsToEarn} pts</span>
                </div>
              )}
              <div className="flex justify-between text-3xl font-black text-slate-900 dark:text-white pt-2 border-t border-slate-200 dark:border-slate-800 tracking-tighter">
                <span>Total</span>
                <span className="text-brand-primary">{formatCurrency(cartTotal)}</span>
              </div>
            </div>

            <button 
              disabled={cart.length === 0}
              onClick={() => setCheckoutModal(true)}
              className="w-full h-14 bg-slate-950 dark:bg-brand-primary text-white dark:text-slate-950 rounded-2xl font-black text-lg uppercase tracking-tight flex items-center justify-center gap-3 transition-all shadow-xl shadow-slate-950/20 active:scale-[0.98] hover:opacity-90"
            >
              Checkout Order
              <ArrowRight className="w-6 h-6" />
            </button>
          </div>
        </div>
      </div>

      {/* Checkout Modal */}
      <AnimatePresence>
        {checkoutModal && (
          <div className="fixed inset-0 flex items-center justify-center p-4 z-50">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setCheckoutModal(false)} />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl relative z-10 overflow-hidden border border-slate-100 dark:border-slate-800">
              <div className="p-8">
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic">Payment Selection</h2>
                  <button onClick={() => setCheckoutModal(false)} className="bg-slate-100 dark:bg-slate-800 p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-8">
                  <button 
                    onClick={() => setPaymentMethod('cash')}
                    className={cn(
                      "p-6 rounded-2xl border-2 flex flex-col items-center gap-3 transition-all",
                      paymentMethod === 'cash' ? "border-brand-primary bg-brand-primary/5 ring-4 ring-brand-primary/5" : "border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-200"
                    )}
                  >
                    <div className={cn("p-3 rounded-xl", paymentMethod === 'cash' ? "bg-brand-primary text-slate-950" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400")}>
                      <Wallet className="w-8 h-8" />
                    </div>
                    <span className="font-black text-slate-900 dark:text-white uppercase text-xs tracking-widest">Cash Payment</span>
                  </button>
                  <button 
                    disabled={tier === 'starter'}
                    onClick={() => setPaymentMethod('gcash')}
                    className={cn(
                      "p-6 rounded-2xl border-2 flex flex-col items-center gap-3 transition-all relative overflow-hidden",
                      paymentMethod === 'gcash' ? "border-brand-primary bg-brand-primary/5 ring-4 ring-brand-primary/5" : "border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-200",
                      tier === 'starter' && "opacity-40 grayscale cursor-not-allowed"
                    )}
                  >
                    {tier === 'starter' && <span className="absolute top-2 right-2 bg-slate-900 text-white text-[8px] font-black px-2 py-0.5 rounded uppercase">Locked</span>}
                    <div className={cn("p-3 rounded-xl", paymentMethod === 'gcash' ? "bg-brand-primary text-slate-950" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400")}>
                      <CreditCard className="w-8 h-8" />
                    </div>
                    <span className="font-black text-slate-900 dark:text-white uppercase text-xs tracking-widest">Digital / QR</span>
                  </button>
                </div>

                {selectedCustomer && selectedCustomer.loyaltyPoints > 0 && (
                  <div className="bg-brand-primary/5 p-6 rounded-3xl border border-brand-primary/10 mb-8">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[10px] font-black text-brand-primary uppercase tracking-widest">Available Loyalty</p>
                        <h4 className="text-xl font-black text-slate-900 dark:text-white">{selectedCustomer.loyaltyPoints} Points</h4>
                        <p className="text-[10px] font-bold text-slate-400 italic">1pt = ₱1 discount</p>
                      </div>
                      <button 
                        onClick={toggleRedeem}
                        className={cn(
                          "px-6 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all",
                          redeemingPoints ? "bg-brand-primary text-slate-950 shadow-lg shadow-brand-primary/20" : "bg-white dark:bg-slate-800 text-brand-primary border border-brand-primary/20 hover:bg-brand-primary/10"
                        )}
                      >
                        {redeemingPoints ? "Applied" : "Redeem Now"}
                      </button>
                    </div>
                  </div>
                )}

                <div className="bg-slate-50 dark:bg-slate-950/50 rounded-2xl p-6 space-y-4 mb-8">
                  <div className="flex justify-between items-center text-slate-400 dark:text-slate-500 text-xs font-black uppercase tracking-widest">
                    <span>Subtotal</span>
                    <span>{formatCurrency(cartTotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between items-center text-brand-primary text-xs font-black uppercase tracking-widest">
                      <span>Loyalty Reward</span>
                      <span>-{formatCurrency(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center border-t border-slate-200 dark:border-slate-800 pt-4">
                    <span className="text-slate-500 font-medium italic">Amount to Pay</span>
                    <span className="text-3xl font-black text-slate-900 dark:text-white tracking-tighter">{formatCurrency(finalTotal)}</span>
                  </div>
                </div>

                <button 
                  onClick={handleCheckout}
                  className="w-full h-16 bg-brand-primary text-slate-950 rounded-2xl font-black text-lg uppercase tracking-tight flex items-center justify-center gap-3 transition-all shadow-xl shadow-brand-primary/20"
                >
                  Complete Order
                  <CheckCircle2 className="w-6 h-6" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Digital Receipt Modal */}
      <AnimatePresence>
        {showReceipt && lastTransaction && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-[40px] overflow-hidden shadow-2xl relative border border-slate-100 dark:border-slate-800"
            >
              <div id="digital-receipt" className="bg-white dark:bg-slate-900">
                <div className="p-8 pb-4 text-center border-b border-dashed border-slate-100 dark:border-slate-800">
                  <div className="w-16 h-16 bg-brand-primary rounded-2xl flex items-center justify-center mx-auto mb-4 text-white font-black text-3xl italic shadow-lg shadow-brand-primary/20">I</div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">IntegriPOS Receipt</h3>
                  <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mt-1 uppercase tracking-widest">Transaction #{lastTransaction.id.slice(-8).toUpperCase()}</p>
                </div>
                
                <div className="p-8 space-y-4">
                  <div className="divide-y divide-slate-50 dark:divide-slate-800">
                    {lastTransaction.items.map((item: any, i: number) => (
                      <div key={i} className="py-2 flex justify-between items-center text-xs">
                        <div className="font-bold text-slate-700 dark:text-slate-300 italic">
                          {item.quantity}x {item.name}
                        </div>
                        <div className="font-black text-slate-900 dark:text-white">{formatCurrency(item.price * item.quantity)}</div>
                      </div>
                    ))}
                  </div>
                  
                  <div className="pt-4 border-t-2 border-slate-950 dark:border-brand-primary space-y-2">
                    <div className="flex justify-between text-[10px] font-bold text-slate-400 dark:text-slate-500">
                      <span className="uppercase tracking-widest">Initial Total</span>
                      <span>{formatCurrency(lastTransaction.total + (lastTransaction.discount || 0))}</span>
                    </div>
                    {lastTransaction.discount > 0 && (
                      <div className="flex justify-between text-[10px] font-bold text-brand-primary">
                        <span className="uppercase tracking-widest">Loyalty Used</span>
                        <span>-{formatCurrency(lastTransaction.discount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-lg pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="font-black text-slate-900 dark:text-white uppercase tracking-tighter text-sm">Amount Paid</span>
                      <span className="font-black text-brand-primary">{formatCurrency(lastTransaction.total)}</span>
                    </div>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl space-y-1">
                    <div className="flex justify-between text-[10px] font-bold">
                       <span className="text-slate-400 dark:text-slate-500">Payment Method</span>
                       <span className="text-slate-900 dark:text-white uppercase">{lastTransaction.paymentMethod}</span>
                    </div>
                    {lastTransaction.pointsEarned > 0 && (
                      <div className="flex justify-between text-[10px] font-bold">
                         <span className="text-slate-400 dark:text-slate-500">Points Earned</span>
                         <span className="text-brand-primary">+{lastTransaction.pointsEarned} pts</span>
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] font-black text-slate-300 dark:text-slate-700 text-center pt-2 tracking-[0.2em] uppercase italic underline decoration-brand-primary/30">Thank you for your business!</p>
                </div>
              </div>

              <div className="p-8 pt-0 flex flex-col gap-3">
                <div className="flex gap-3">
                  <button 
                    onClick={handlePrint}
                    className="flex-1 h-12 bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-2 border-slate-950 dark:border-brand-primary rounded-2xl font-black hover:bg-slate-50 dark:hover:bg-slate-700 transition-all flex items-center justify-center gap-2"
                  >
                    <Printer className="w-4 h-4" />
                    Print
                  </button>
                  <button 
                    onClick={handleDownloadImage}
                    className="flex-1 h-12 bg-brand-secondary text-white rounded-2xl font-black hover:opacity-90 transition-all shadow-lg flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Download
                  </button>
                </div>
                <button 
                  onClick={() => setShowReceipt(false)}
                  className="w-full h-14 bg-slate-950 dark:bg-brand-primary text-white dark:text-slate-950 rounded-2xl font-black hover:opacity-90 transition-all shadow-xl"
                >
                  Return to POS
                </button>
              </div>
              <p className="text-[8px] font-bold text-slate-300 dark:text-slate-700 text-center pb-8 tracking-[0.2em] uppercase italic">Sales Invoiced. Thank you!</p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
