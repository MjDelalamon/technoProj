import { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  orderBy, 
  limit, 
  Timestamp,
  onSnapshot
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Transaction, Product } from '../types';
import { 
  TrendingUp, 
  ShoppingBag, 
  Users, 
  AlertCircle, 
  ArrowUpRight,
  Clock,
  Store,
  ArrowRight,
  Plus,
  Package,
  UserPlus,
  Zap,
  ShieldCheck
} from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../App';

export default function Dashboard() {
  const { profile } = useAuth();
  const [stats, setStats] = useState({
    todaySales: 0,
    totalOrders: 0,
    activeCustomers: 0,
    lowStockCount: 0
  });
  const [lowStockProducts, setLowStockProducts] = useState<Product[]>([]);
  const [topCustomers, setTopCustomers] = useState<any[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [broadcasts, setBroadcasts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);

  const isAdminOrOwner = profile?.role === 'admin' || profile?.role === 'owner';

  // Mock data for chart for now, would ideally be aggregated from DB
  const chartData = [
    { name: 'Mon', value: 4000 },
    { name: 'Tue', value: 3000 },
    { name: 'Wed', value: 2000 },
    { name: 'Thu', value: 2780 },
    { name: 'Fri', value: 1890 },
    { name: 'Sat', value: 2390 },
    { name: 'Sun', value: 3490 },
  ];

  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!profile?.businessId) return;
      setLoading(true);
      try {
        const now = new Date();
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        
        // 1. Transactions for today
        const transQuery = query(
          collection(db, 'transactions'),
          where('businessId', '==', profile.businessId),
          where('createdAt', '>=', Timestamp.fromDate(startOfDay))
        );
        const transSnap = await getDocs(transQuery);
        const todaySales = transSnap.docs.reduce((sum, doc) => sum + doc.data().total, 0);
        
        // 2. Total orders (sample from last 30 days or total)
        const totalOrders = transSnap.size;

        // 3. Customers
        const custSnap = await getDocs(query(
          collection(db, 'customers'),
          where('businessId', '==', profile.businessId)
        ));
        const activeCustomers = custSnap.size;

        // 4. Low stock
        const prodSnap = await getDocs(query(
          collection(db, 'products'),
          where('businessId', '==', profile.businessId)
        ));
        const allProducts = prodSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
        const lowStock = allProducts.filter(p => p.stock <= (p.lowStockThreshold || 5));
        
        setStats({
          todaySales,
          totalOrders,
          activeCustomers,
          lowStockCount: lowStock.length
        });
        setLowStockProducts(lowStock);

        // 5. Top Customers (Loyalty)
        try {
          const topCustSnap = await getDocs(query(
            collection(db, 'customers'),
            where('businessId', '==', profile.businessId),
            orderBy('loyaltyPoints', 'desc'),
            limit(5)
          ));
          setTopCustomers(topCustSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (e) {
          console.warn("Loyalty index not ready yet");
        }
        
        // 6. Recent Transactions
        const recentQuery = query(
          collection(db, 'transactions'),
          where('businessId', '==', profile.businessId),
          orderBy('createdAt', 'desc'),
          limit(5)
        );
        const recentSnap = await getDocs(recentQuery);
        setRecentTransactions(recentSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction)));

      } catch (err) {
        console.error(err);
        // This might fail if indexes aren't ready, so we catch silently or handle
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();

    // System Broadcasts
    const qBroadcasts = query(
      collection(db, 'system_broadcasts'),
      orderBy('createdAt', 'desc'),
      limit(1)
    );
    const unsubBroadcasts = onSnapshot(qBroadcasts, (snap) => {
      setBroadcasts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => unsubBroadcasts();
  }, [profile?.businessId]);

  const statCards = [
    { label: "Today's Sales", value: formatCurrency(stats.todaySales), icon: TrendingUp, color: "text-brand-primary", bg: "bg-brand-primary/10", sensitive: true },
    { label: "Daily Transactions", value: stats.totalOrders, icon: ShoppingBag, color: "text-violet-600", bg: "bg-violet-50 dark:bg-violet-900/20", sensitive: false },
    { label: "Total Customers", value: stats.activeCustomers, icon: Users, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20", sensitive: false },
    { label: "Low Stock Items", value: stats.lowStockCount, icon: AlertCircle, color: "text-rose-600", bg: "bg-rose-50 dark:bg-rose-900/20", sensitive: false },
  ];

  return (
    <div className="space-y-10 animate-in fade-in duration-700 relative pb-20 transition-colors duration-300">
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="flex items-center gap-6">
           <div className="w-20 h-20 bg-brand-primary rounded-3xl flex items-center justify-center text-white shadow-2xl shadow-brand-primary/20">
             <Store className="w-10 h-10" />
           </div>
           <div>
              <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight uppercase italic underline decoration-brand-primary decoration-4 underline-offset-8 mb-2">Dashboard</h1>
              <p className="text-lg text-slate-500 dark:text-slate-400 font-medium tracking-tight">{profile?.name || 'Management Overview'} — ID: <span className="text-brand-primary uppercase italic">{profile?.businessId?.slice(0, 8)}</span></p>
           </div>
        </div>
        <Link 
          to="/pos" 
          className="h-16 px-8 bg-slate-950 dark:bg-brand-primary text-white dark:text-slate-950 rounded-2xl font-black flex items-center justify-center gap-3 hover:bg-black dark:hover:opacity-80 transition-all shadow-xl shadow-slate-950/10 active:scale-95 text-xs uppercase tracking-widest"
        >
          New Transaction
          <ArrowUpRight className="w-5 h-5" />
        </Link>
      </header>

      {broadcasts.length > 0 && (
        <motion.section 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-amber-50 dark:bg-amber-900/10 border-2 border-amber-100 dark:border-amber-900/20 rounded-[32px] p-8 flex items-start gap-6 relative overflow-hidden"
        >
           <div className="w-12 h-12 bg-amber-200 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 rounded-2xl flex items-center justify-center flex-shrink-0 animate-pulse">
              <ShoppingBag className="w-6 h-6" />
           </div>
           <div className="flex-1 relative z-10">
              <h4 className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-[0.2em] mb-1">Platform Announcement</h4>
              <p className="text-amber-900 dark:text-amber-100 font-bold leading-relaxed">{broadcasts[0].message}</p>
              <p className="text-[10px] font-bold text-amber-400 mt-2 italic">Posted by System Admin</p>
           </div>
           <div className="absolute -right-8 -bottom-8 w-32 h-32 text-amber-100/50 dark:text-amber-900/10 -rotate-12 pointer-events-none">
             <TrendingUp className="w-full h-full" />
           </div>
        </motion.section>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card, i) => (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            key={card.label}
            className="bg-white dark:bg-slate-900 p-8 rounded-[32px] border border-gray-100 dark:border-slate-800 shadow-sm relative overflow-hidden group"
          >
            <div className={cn("inline-flex p-4 rounded-2xl mb-6 transition-transform group-hover:scale-110 duration-300", card.bg, card.color, "dark:bg-slate-800")}>
              <card.icon className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest">{card.label}</p>
              <h3 className={cn(
                "text-3xl font-black text-gray-900 dark:text-white",
                card.sensitive && !isAdminOrOwner && "blur-md select-none"
              )}>
                {card.sensitive && !isAdminOrOwner ? "₱XX,XXX" : card.value}
              </h3>
              {card.sensitive && !isAdminOrOwner && (
                <p className="text-[10px] font-bold text-gray-300 dark:text-slate-600 uppercase mt-1">Admin Access Only</p>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Sales Chart */}
        <div className={cn(
          "lg:col-span-2 bg-white dark:bg-slate-900 rounded-[40px] p-8 border border-gray-100 dark:border-slate-800 shadow-sm relative overflow-hidden",
          !isAdminOrOwner && "min-h-[400px]"
        )}>
          {!isAdminOrOwner && (
            <div className="absolute inset-0 bg-white/60 dark:bg-slate-900/60 backdrop-blur-md z-10 flex flex-col items-center justify-center p-12 text-center">
              <TrendingUp className="w-12 h-12 text-gray-200 dark:text-slate-800 mb-4" />
              <h3 className="text-xl font-black text-gray-900 dark:text-white mb-2">Analytics Restricted</h3>
              <p className="text-gray-500 dark:text-slate-400 font-medium max-w-xs transition-all">Detailed sales trends are only available to Owners and Admins.</p>
            </div>
          )}
          <div className="flex items-center justify-between mb-8">
            <div className="space-y-1">
              <h3 className="text-xl font-black text-gray-900 dark:text-white">Sales Trend</h3>
              <p className="text-sm text-gray-400 dark:text-slate-500 font-medium">Weekly performance overview</p>
            </div>
            <div className="flex gap-2">
              {['7D', '1M', '1Y'].map(t => (
                <button key={t} className={cn("px-4 py-2 rounded-xl text-xs font-bold transition-all", t === '7D' ? "bg-slate-950 dark:bg-brand-primary text-white dark:text-slate-950" : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700")}>{t}</button>
              ))}
            </div>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.3} />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
                  dx={-10}
                />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', padding: '12px', backgroundColor: '#1e293b', color: '#fff' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="value" 
                  stroke="#6366f1" 
                  strokeWidth={4} 
                  fillOpacity={1} 
                  fill="url(#colorValue)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-900 rounded-[40px] p-8 border border-gray-100 dark:border-slate-800 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-black text-gray-900 dark:text-white">Recent Sales</h3>
            {isAdminOrOwner && (
              <Link to="/reports" className="text-blue-600 dark:text-blue-400 hover:underline p-1 flex items-center gap-1 font-bold">
                 All
                 <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
          <div className="flex-1 space-y-6">
            {recentTransactions.map((tx, idx) => (
              <div key={tx.id} className="flex items-center gap-4 group cursor-pointer animate-in fade-in slide-in-from-right-4" style={{ animationDelay: `${idx * 100}ms` }}>
                <div className="w-12 h-12 bg-gray-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center text-gray-400 dark:text-slate-500 group-hover:bg-blue-50 dark:group-hover:bg-blue-900/30 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-gray-900 dark:text-white line-clamp-1">{tx.items.map(i => i.name).join(', ')}</h4>
                  <div className="flex items-center gap-2 text-[10px] text-gray-400 dark:text-slate-500 font-bold uppercase tracking-wider">
                    <span>{tx.createdAt?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <span className="w-1 h-1 bg-gray-300 dark:bg-slate-700 rounded-full"></span>
                    <span>{tx.paymentMethod}</span>
                    <span className="w-1 h-1 bg-gray-300 dark:bg-slate-700 rounded-full"></span>
                    <span className="text-blue-500 dark:text-blue-400 italic">By {tx.cashierName || 'Staff'}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className={cn(
                    "font-black text-gray-900 dark:text-white",
                    !isAdminOrOwner && "blur-[4px] select-none text-xs"
                  )}>
                    {isAdminOrOwner ? formatCurrency(tx.total) : "₱XX.XX"}
                  </div>
                  {isAdminOrOwner && <div className="text-[10px] text-green-500 dark:text-green-400 font-bold">+{tx.pointsEarned} pts</div>}
                </div>
              </div>
            ))}
            {recentTransactions.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-gray-300 dark:text-slate-700 italic py-10">
                <ShoppingBag className="w-12 h-12 mb-4 opacity-20" />
                No sales yet today
              </div>
            )}
          </div>
        </div>

        {/* Low Stock Radar */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-900 rounded-[40px] p-8 border border-gray-100 dark:border-slate-800 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-black text-gray-900 dark:text-white">Stock Radar</h3>
            <Link to="/inventory" className="text-red-500 hover:underline p-1 flex items-center gap-1 font-bold">
               Manage
               <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="flex-1 space-y-5">
            {lowStockProducts.slice(0, 5).map((prod, idx) => (
              <div key={prod.id} className="flex items-center gap-4 group animate-in fade-in slide-in-from-right-4" style={{ animationDelay: `${idx * 100}ms` }}>
                <div className="w-12 h-12 bg-red-50 dark:bg-red-900/20 rounded-2xl flex items-center justify-center text-red-500 dark:text-red-400 font-bold text-xs">
                  {prod.stock}
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-gray-900 dark:text-white text-sm line-clamp-1">{prod.name}</h4>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-black uppercase tracking-widest">{prod.category}</span>
                    <span className="w-1 h-1 bg-slate-200 dark:bg-slate-800 rounded-full"></span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-black uppercase tracking-widest">Min: {prod.lowStockThreshold}</span>
                  </div>
                </div>
              </div>
            ))}
            {lowStockProducts.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-gray-300 dark:text-slate-700 italic py-10">
                <ShieldCheck className="w-12 h-12 mb-4 text-green-100 dark:text-green-900/30" />
                No alerts
              </div>
            )}
          </div>
        </div>

        {/* Loyalty Leaders */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-[40px] p-8 border border-slate-100 dark:border-slate-800 shadow-sm relative overflow-hidden">
            <h3 className="text-2xl font-black text-slate-950 dark:text-white tracking-tight uppercase italic mb-8">System Status</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-4">
                   <div className="w-10 h-10 bg-brand-primary/10 text-brand-primary rounded-xl flex items-center justify-center"><ShieldCheck className="w-5 h-5" /></div>
                   <div>
                     <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">App Version</p>
                     <p className="text-sm font-black text-slate-900 dark:text-white">v1.2.0 Stable</p>
                   </div>
                </div>
                <div className="text-right">
                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</p>
                   <p className="text-sm font-black text-emerald-500 uppercase tracking-tighter italic">Online</p>
                </div>
              </div>
            </div>
          </div>
      </div>

      {/* Quick Action Speed Dial */}
      <div className="fixed bottom-8 right-8 z-50 flex flex-col items-end gap-4">
        <AnimatePresence>
          {isOpen && (
            <motion.div 
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.9 }}
              className="flex flex-col items-end gap-3 mb-2"
            >
              {[
                { to: '/pos', label: 'New Sale', icon: ShoppingBag, color: 'bg-brand-primary' },
                { to: '/inventory', label: 'Add Product', icon: Package, color: 'bg-brand-secondary' },
                { to: '/customers', label: 'Add Member', icon: UserPlus, color: 'bg-emerald-600' }
              ].map((action, i) => (
                <Link 
                  key={i}
                  to={action.to}
                  className="flex items-center gap-3 group"
                >
                  <span className="bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                    {action.label}
                  </span>
                  <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-xl transition-transform hover:scale-110", action.color)}>
                    <action.icon className="w-6 h-6" />
                  </div>
                </Link>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "w-20 h-20 rounded-3xl flex items-center justify-center shadow-2xl transition-all duration-500",
            isOpen ? "bg-slate-950 dark:bg-slate-800 rotate-45 text-white" : "bg-brand-primary text-slate-950"
          )}
        >
          <Plus className={cn("w-10 h-10 transition-transform", isOpen ? "scale-75" : "")} />
        </button>
      </div>
    </div>
  );
}
