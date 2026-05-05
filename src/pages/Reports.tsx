import { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  orderBy, 
  getDocs, 
  Timestamp,
  where
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Transaction } from '../types';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { 
  Download, 
  Filter, 
  Calendar, 
  FileText, 
  TrendingUp,
  CreditCard,
  Wallet,
  ShoppingBag,
  X
} from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

const COLORS = ['#a3e635', '#0ea5e9', '#cbd5e1', '#475569', '#f43f5e'];

import { useAuth } from '../App';

export default function Reports() {
  const { profile } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<'30 days' | '7 days' | 'Today'>('30 days');

  const tier = profile?.subscriptionTier || 'starter';
  const isAdminOrOwner = profile?.role === 'admin' || profile?.role === 'owner';

  useEffect(() => {
    if (profile?.businessId) {
      fetchTransactions();
    }
  }, [dateRange, profile?.businessId]);

  const [selectedTxForReceipt, setSelectedTxForReceipt] = useState<Transaction | null>(null);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  const fetchTransactions = async () => {
    if (!profile?.businessId) return;
    setLoading(true);
    try {
      let q = query(
        collection(db, 'transactions'), 
        where('businessId', '==', profile.businessId),
        orderBy('createdAt', 'desc')
      );
      
      const snapshot = await getDocs(q);
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction));
      setTransactions(items);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'transactions');
    } finally {
      setLoading(false);
    }
  };

  const totalSales = transactions.reduce((s, t) => s + t.total, 0);
  const totalOrders = transactions.length;
  
  // Aggregate Top Products
  const productSalesMap: { [key: string]: { name: string, quantity: number, total: number } } = {};
  transactions.forEach(tx => {
    tx.items.forEach(item => {
      if (!productSalesMap[item.name]) {
        productSalesMap[item.name] = { name: item.name, quantity: 0, total: 0 };
      }
      productSalesMap[item.name].quantity += item.quantity;
      productSalesMap[item.name].total += item.price * item.quantity;
    });
  });

  const topProducts = Object.values(productSalesMap)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  const paymentMethodData = [
    { name: 'Cash', value: transactions.filter(t => t.paymentMethod === 'cash').reduce((s,t) => s + t.total, 0) },
    { name: 'GCash', value: transactions.filter(t => t.paymentMethod === 'gcash').reduce((s,t) => s + t.total, 0) },
  ];

  const exportToCSV = () => {
    if (transactions.length === 0) return alert("No transactions to export.");
    
    // Check PIN
    if (pinInput !== profile?.pin) {
      setPinError(true);
      return;
    }

    // Headers
    const headers = ["Order ID", "Date", "Time", "Items", "Total Amount", "Method", "Staff"];
    
    // Rows
    const rows = transactions.map(tx => {
      const dateObj = tx.createdAt?.toDate();
      const date = dateObj ? dateObj.toLocaleDateString() : 'N/A';
      const time = dateObj ? dateObj.toLocaleTimeString() : 'N/A';
      const items = tx.items.map(i => `${i.quantity}x ${i.name}`).join('; ');
      
      return [
        tx.id.slice(-8).toUpperCase(),
        date,
        time,
        `"${items}"`, // Quote items to avoid CSV break from semicolon/comma
        tx.total,
        tx.paymentMethod.toUpperCase(),
        tx.cashierName
      ].join(',');
    });
    
    const csvString = [headers.join(','), ...rows].join("\n");
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `sales_report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    // Reset PIN state
    setShowPinModal(false);
    setPinInput('');
    setPinError(false);
  };

  if (!isAdminOrOwner) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8 bg-white dark:bg-slate-900 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm transition-colors">
        <div className="bg-slate-50 dark:bg-slate-800 p-8 rounded-full mb-6 text-slate-200 dark:text-slate-700">
          <TrendingUp className="w-16 h-16" />
        </div>
        <h2 className="text-3xl font-black text-slate-900 dark:text-white mb-2 uppercase tracking-tighter italic">Access Restricted</h2>
        <p className="text-slate-500 dark:text-slate-400 font-medium max-w-sm mx-auto mb-8">
          Detailed financial reports and business analytics are reserved for administrative accounts.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-10 transition-colors duration-300">
      <header className="flex flex-col md:flex-row gap-6 items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight uppercase italic underline decoration-brand-primary decoration-4 underline-offset-8">Reports</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium tracking-tight">
            {tier === 'premium' ? "Comprehensive real-time analytics and trends" : tier === 'standard' ? "Basic sales performance metrics" : "Daily transaction logs"}
          </p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => setShowPinModal(true)}
            className="px-6 py-3 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white rounded-2xl font-black flex items-center gap-2 transition-all text-sm border border-slate-200 dark:border-slate-800 shadow-sm active:scale-95 uppercase tracking-widest"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
            {/* Key Metrics - Visible for Standard & Premium */}
            <div className={cn(
              "bg-white dark:bg-slate-900 p-8 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm space-y-6 relative",
              tier === 'starter' && "opacity-40"
            )}>
              {tier === 'starter' && (
                 <div className="absolute inset-0 flex items-center justify-center bg-white/60 dark:bg-slate-900/60 backdrop-blur-[1px] font-black text-slate-900 dark:text-white uppercase tracking-widest text-[10px] z-10">Upgrade Needed 🔒</div>
              )}
              <h3 className="text-lg font-black text-slate-900 dark:text-white border-b border-slate-50 dark:border-slate-800 pb-4 uppercase tracking-tighter italic">Key Metrics</h3>
              <div className="space-y-6">
                <div className="flex items-center gap-4 text-brand-primary">
                  <div className="w-12 h-12 bg-brand-primary/10 rounded-2xl flex items-center justify-center">
                    <TrendingUp className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Gross Revenue</p>
                    <h4 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter leading-none">{formatCurrency(totalSales)}</h4>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-brand-secondary">
                  <div className="w-12 h-12 bg-brand-secondary/10 rounded-2xl flex items-center justify-center">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Orders Handled</p>
                    <h4 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter leading-none">{totalOrders}</h4>
                  </div>
                </div>
              </div>
            </div>

            {/* Charts - Visible only for Premium */}
            <div className={cn(
              "bg-white dark:bg-slate-900 p-8 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm relative",
              tier !== 'premium' && "opacity-40"
            )}>
              {tier !== 'premium' && (
                 <div className="absolute inset-0 flex items-center justify-center bg-white/60 dark:bg-slate-900/60 backdrop-blur-[1px] font-black text-slate-900 dark:text-white uppercase tracking-widest text-[10px] z-10 text-center px-4">Premium Required 🔒</div>
              )}
              <h3 className="text-lg font-black text-slate-900 dark:text-white mb-6 uppercase tracking-tighter italic">Payments</h3>
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={paymentMethodData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                      stroke="none"
                    >
                      {paymentMethodData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip 
                      contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '12px', fontSize: '10px', color: '#fff' }}
                      itemStyle={{ color: '#fff' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-6 mt-4">
                {paymentMethodData.map((d, i) => (
                   <div key={d.name} className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i] }} />
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{d.name}</span>
                   </div>
                ))}
              </div>
            </div>

            {/* Top Products - Only for Premium */}
            <div className={cn(
              "bg-white dark:bg-slate-900 p-8 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm relative",
              tier !== 'premium' && "opacity-40"
            )}>
              {tier !== 'premium' && (
                 <div className="absolute inset-0 flex items-center justify-center bg-white/60 dark:bg-slate-900/60 backdrop-blur-[1px] font-black text-slate-900 dark:text-white uppercase tracking-widest text-[10px] z-10 text-center px-4">Premium Analytics 🔒</div>
              )}
              <h3 className="text-lg font-black text-slate-900 dark:text-white mb-6 uppercase tracking-tighter italic text-brand-primary">Top Performers</h3>
              <div className="space-y-5">
                {topProducts.map((p, i) => (
                  <div key={i} className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center text-slate-400 font-black text-[12px]">
                      #{i + 1}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-black text-slate-900 dark:text-white text-sm line-clamp-1">{p.name}</h4>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest italic">{p.quantity} sold</p>
                    </div>
                    <div className="text-right">
                      <div className="font-black text-brand-primary text-sm">{formatCurrency(p.total)}</div>
                    </div>
                  </div>
                ))}
                {topProducts.length === 0 && (
                  <p className="text-center text-slate-300 italic py-10 font-bold uppercase tracking-widest text-xs">No records</p>
                )}
              </div>
            </div>
        </div>

        <div className="md:col-span-2 flex flex-col gap-6">
          <div className="bg-white dark:bg-slate-900 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden">
            <div className="px-8 py-6 border-b border-slate-50 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/20">
               <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic underline decoration-brand-primary decoration-2 underline-offset-4">Transaction History</h3>
               <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-full uppercase tracking-widest shadow-sm">
                  <div className="w-1.5 h-1.5 rounded-full bg-brand-primary animate-pulse" />
                  Live Feed
               </div>
            </div>
            <div className="flex-1 overflow-y-auto max-h-[600px]">
              <table className="w-full text-left">
                <thead className="bg-slate-50/50 dark:bg-slate-950/30 sticky top-0 z-10 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">TX Info</th>
                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Order Summary</th>
                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-right">Revenue</th>
                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest text-right"> Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                  {transactions.map(tx => (
                    <tr key={tx.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors group">
                      <td className="px-8 py-4">
                        <div className="font-mono text-[10px] font-black text-slate-400 dark:text-slate-500">#{tx.id.slice(-6).toUpperCase()}</div>
                        <div className="text-[10px] font-black text-slate-900 dark:text-white uppercase tracking-tighter mt-1">{tx.createdAt?.toDate().toLocaleString()}</div>
                      </td>
                      <td className="px-8 py-4">
                        <div className="text-xs font-black text-slate-600 dark:text-slate-400 line-clamp-1 italic">{tx.items.map(i => i.name).join(', ')}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[9px] px-2 py-0.5 bg-brand-primary/10 text-brand-primary font-black rounded uppercase tracking-widest">{tx.paymentMethod}</span>
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{tx.cashierName}</span>
                        </div>
                      </td>
                      <td className="px-8 py-4 text-right">
                        <span className="font-black text-slate-900 dark:text-white">{formatCurrency(tx.total)}</span>
                      </td>
                      <td className="px-8 py-4 text-right">
                        <button 
                          onClick={() => setSelectedTxForReceipt(tx)}
                          className="p-2 hover:bg-brand-primary/10 text-slate-400 hover:text-brand-primary rounded-xl transition-all opacity-0 group-hover:opacity-100"
                        >
                          <FileText className="w-5 h-5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {transactions.length === 0 && !loading && (
                    <tr>
                      <td colSpan={4} className="py-20 text-center text-slate-300 dark:text-slate-700 italic font-black uppercase tracking-widest text-xs">No records found</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {selectedTxForReceipt && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-[40px] overflow-hidden shadow-2xl relative border border-slate-100 dark:border-slate-800"
            >
              <div className="p-8 pb-4 text-center border-b border-dashed border-slate-100 dark:border-slate-800">
                <div className="w-16 h-16 bg-brand-primary rounded-2xl flex items-center justify-center mx-auto mb-4 text-white font-black text-3xl italic shadow-lg shadow-brand-primary/20">I</div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">IntegriPOS Receipt</h3>
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 mt-1 uppercase tracking-widest">Transaction #{selectedTxForReceipt.id.slice(-8).toUpperCase()}</p>
              </div>
              
              <div className="p-8 space-y-4">
                <div className="divide-y divide-slate-50 dark:divide-slate-800">
                  {selectedTxForReceipt.items.map((item: any, i: number) => (
                    <div key={i} className="py-2 flex justify-between items-center text-xs">
                      <div className="font-bold text-slate-700 dark:text-slate-300">
                        {item.quantity}x {item.name}
                      </div>
                      <div className="font-black text-slate-900 dark:text-white">{formatCurrency(item.price * item.quantity)}</div>
                    </div>
                  ))}
                </div>
                
                <div className="pt-4 border-t-2 border-slate-900 dark:border-brand-primary space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-black text-slate-400 uppercase tracking-widest text-[10px]">Net Total</span>
                    <span className="font-black text-slate-900 dark:text-white">{formatCurrency(selectedTxForReceipt.total)}</span>
                  </div>
                  <div className="flex justify-between text-lg">
                    <span className="font-black text-slate-900 dark:text-white uppercase tracking-tighter text-sm italic">Grand Total</span>
                    <span className="font-black text-brand-primary">{formatCurrency(selectedTxForReceipt.total)}</span>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl space-y-1">
                   <div className="flex justify-between text-[10px] font-bold">
                      <span className="text-slate-400 dark:text-slate-500">Method</span>
                      <span className="text-slate-900 dark:text-white uppercase">{selectedTxForReceipt.paymentMethod}</span>
                   </div>
                   {selectedTxForReceipt.pointsEarned > 0 && (
                     <div className="flex justify-between text-[10px] font-bold">
                        <span className="text-slate-400 dark:text-slate-500">Rewards</span>
                        <span className="text-brand-primary">+{selectedTxForReceipt.pointsEarned} pts</span>
                     </div>
                   )}
                </div>
              </div>

              <div className="p-8 pt-0">
                <button 
                  onClick={() => setSelectedTxForReceipt(null)}
                  className="w-full h-14 bg-slate-950 dark:bg-brand-primary text-white dark:text-slate-950 rounded-2xl font-black uppercase tracking-widest text-xs hover:opacity-90 transition-all shadow-xl"
                >
                  Confirm View
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showPinModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-[40px] p-8 shadow-2xl border border-slate-100 dark:border-slate-800"
            >
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-brand-primary/10 rounded-full flex items-center justify-center mx-auto mb-4 text-brand-primary">
                   <TrendingUp className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic">Security Verification</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Verification required for data export.</p>
              </div>

              <div className="space-y-6">
                <div className="flex justify-center gap-4 mb-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div 
                      key={i}
                      className={cn(
                        "w-3 h-3 rounded-full transition-all duration-300",
                        pinInput.length > i 
                          ? "bg-brand-primary scale-125 shadow-[0_0_10px_rgba(163,230,53,0.6)]" 
                          : "bg-slate-200 dark:bg-slate-800"
                      )}
                    />
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 'empty', 0, 'delete'].map((btn, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (btn === 'delete') setPinInput(p => p.slice(0, -1));
                        else if (btn !== 'empty' && pinInput.length < 4) setPinInput(p => p + btn);
                        setPinError(false);
                      }}
                      className={cn(
                        "h-14 rounded-xl font-black text-lg flex items-center justify-center transition-all",
                        btn === 'empty' ? "invisible" : "bg-slate-50 dark:bg-slate-800/50 hover:bg-brand-primary hover:text-slate-950 active:scale-95 text-slate-900 dark:text-white"
                      )}
                    >
                      {btn === 'delete' ? <X className="w-5 h-5 pointer-events-none" /> : btn}
                    </button>
                  ))}
                </div>
                
                {pinError && (
                  <p className="text-center text-[10px] font-black text-rose-500 uppercase tracking-widest animate-shake">Invalid PIN</p>
                )}

                <div className="grid grid-cols-2 gap-4 pt-2">
                   <button 
                    onClick={() => {
                      setShowPinModal(false);
                      setPinInput('');
                      setPinError(false);
                    }}
                    className="h-14 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:opacity-80 transition-all border-b-4 border-slate-200 dark:border-slate-800"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={exportToCSV}
                    disabled={pinInput.length < 4}
                    className="h-14 bg-brand-primary text-slate-950 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:opacity-90 transition-all shadow-lg shadow-brand-primary/20 border-b-4 border-lime-600 disabled:opacity-30"
                  >
                    Confirm
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
