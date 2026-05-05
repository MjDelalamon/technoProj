import { useState, useEffect, FormEvent } from 'react';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  doc, 
  updateDoc, 
  deleteDoc,
  onSnapshot,
  orderBy,
  limit,
  addDoc,
  setDoc,
  getDoc,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  Users, 
  ShieldCheck, 
  Zap, 
  Activity, 
  ChevronRight, 
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Plus,
  X,
  Lock,
  Trash2,
  AlertCircle,
  TrendingUp
} from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../App';
import { UserProfile } from '../types';

export default function Admin() {
  const { profile } = useAuth();
  const [clients, setClients] = useState<UserProfile[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedClient, setSelectedClient] = useState<UserProfile | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newClient, setNewClient] = useState({
    name: '',
    email: '',
    pin: '',
    tier: 'starter' as const
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [globalStats, setGlobalStats] = useState({
    totalRevenue: 0,
    totalTransactions: 0,
    totalProducts: 0
  });

  useEffect(() => {
    if (profile?.role !== 'admin') return;

    const fetchGlobalStats = async () => {
       const [txSnap, prodSnap] = await Promise.all([
          getDocs(collection(db, 'transactions')),
          getDocs(collection(db, 'products'))
       ]);
       
       setGlobalStats({
          totalRevenue: txSnap.docs.reduce((acc, d) => acc + (d.data().total || 0), 0),
          totalTransactions: txSnap.size,
          totalProducts: prodSnap.size
       });
    };

    fetchGlobalStats();
    // ... existing subscriptions
    const qClients = query(
      collection(db, 'users'), 
      where('role', '==', 'owner'),
      orderBy('createdAt', 'desc')
    );
    
    const unsubClients = onSnapshot(qClients, (snapshot) => {
      setClients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as UserProfile)));
    });

    // Upgrade Requests subscription
    const qRequests = query(
      collection(db, 'upgrade_requests'),
      where('status', '==', 'pending'),
      orderBy('createdAt', 'desc')
    );

    const unsubRequests = onSnapshot(qRequests, (snapshot) => {
      setRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    setLoading(false);
    return () => {
      unsubClients();
      unsubRequests();
    };
  }, [profile]);

  const [broadcastMessage, setBroadcastMessage] = useState('');

  const sendBroadcast = async () => {
    if (!broadcastMessage.trim()) return;
    try {
      await addDoc(collection(db, 'system_broadcasts'), {
        message: broadcastMessage,
        adminName: profile?.name,
        createdAt: serverTimestamp()
      });
      setBroadcastMessage('');
      alert("Broadcast sent successfully!");
    } catch (err) {
      alert("Failed to send broadcast");
    }
  };

  const approveRequest = async (request: any) => {
    try {
      // 1. Update user tier
      await updateDoc(doc(db, 'users', request.clientId), {
        subscriptionTier: request.requestedTier,
        updatedAt: serverTimestamp()
      });
      // 2. Mark request as approved
      await updateDoc(doc(db, 'upgrade_requests', request.id), {
        status: 'approved',
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      alert("Approval failed");
    }
  };

  const rejectRequest = async (requestId: string) => {
    try {
      await updateDoc(doc(db, 'upgrade_requests', requestId), {
        status: 'rejected',
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      alert("Rejection failed");
    }
  };

  const updateTier = async (clientId: string, tier: 'starter' | 'standard' | 'premium') => {
    try {
      await updateDoc(doc(db, 'users', clientId), {
        subscriptionTier: tier,
        updatedAt: serverTimestamp()
      });
      if (selectedClient && selectedClient.id === clientId) {
        setSelectedClient({ ...selectedClient, subscriptionTier: tier });
      }
    } catch (err) {
      alert("Failed to update tier");
    }
  };

  const filteredClients = clients.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    c.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddClient = async (e: FormEvent) => {
    e.preventDefault();
    if (newClient.pin.length < 4) {
      alert("PIN must be 4 digits");
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Check if PIN is already taken
      const pinCheck = await getDoc(doc(db, 'pins', newClient.pin));
      if (pinCheck.exists()) {
        alert("This PIN is already assigned to another user. Please choose a different one.");
        setIsSubmitting(false);
        return;
      }

      // 2. Create the user document
      const userId = 'client-' + Math.random().toString(36).substr(2, 9);
      const userData = {
        name: newClient.name,
        email: newClient.email,
        pin: newClient.pin,
        role: 'owner' as const,
        subscriptionTier: newClient.tier,
        businessId: userId, // New clients are their own business owners
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      await setDoc(doc(db, 'users', userId), userData);

      // 3. Create the PIN mapping
      await setDoc(doc(db, 'pins', newClient.pin), {
        userId,
        role: 'owner'
      });

      setIsAddModalOpen(false);
      setNewClient({ name: '', email: '', pin: '', tier: 'starter' });
      alert("New client business added successfully!");
    } catch (err) {
      alert("Failed to add client. Check connection.");
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetSystem = async () => {
    const confirmed = window.confirm("ATTENTION: This will PERMANENTLY DELETE all transactions, products, customers, and non-admin users. This action CANNOT be undone. Are you absolutely sure?");
    if (!confirmed) return;

    const secondConfirmation = window.prompt("Type 'RESET' to confirm system-wide data purge:");
    if (secondConfirmation !== 'RESET') return;

    setIsSubmitting(true);
    try {
      const collectionsToClear = ['transactions', 'products', 'customers', 'upgrade_requests', 'system_broadcasts'];
      
      for (const colName of collectionsToClear) {
        const snap = await getDocs(collection(db, colName));
        for (const d of snap.docs) {
          await deleteDoc(doc(db, colName, d.id));
        }
      }

      // Special handling for users and pins to NOT delete the admin
      const usersSnap = await getDocs(collection(db, 'users'));
      for (const d of usersSnap.docs) {
        if (d.data().role !== 'admin') {
          await deleteDoc(doc(db, 'users', d.id));
        }
      }

      const pinsSnap = await getDocs(collection(db, 'pins'));
      for (const d of pinsSnap.docs) {
        if (d.data().role !== 'admin') {
          await deleteDoc(doc(db, 'pins', d.id));
        }
      }

      alert("System has been successfully reset. All business data has been purged.");
      window.location.reload();
    } catch (err) {
      alert("Failed to reset system totally. Check permissions.");
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (profile?.role !== 'admin') {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-8 bg-white rounded-[40px] border border-gray-100 shadow-sm">
        <ShieldCheck className="w-16 h-16 text-red-100 mb-6" />
        <h2 className="text-3xl font-black text-gray-900 mb-2">Unauthorized Access</h2>
        <p className="text-gray-500 font-medium max-w-sm mx-auto">
          This panel is restricted to system administrators.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-10 animate-in fade-in duration-500 transition-colors duration-300">
      <header className="flex flex-col md:flex-row gap-6 items-center justify-between">
        <div className="flex items-center gap-6">
           <div className="w-20 h-20 bg-brand-primary rounded-3xl flex items-center justify-center text-slate-950 shadow-xl italic font-black text-4xl">A</div>
           <div>
              <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight uppercase italic underline decoration-brand-primary decoration-4 underline-offset-8">System Admin</h1>
              <p className="text-lg text-slate-500 dark:text-slate-400 font-medium tracking-tight">Platform Control & Business Management</p>
           </div>
        </div>
        <button 
          onClick={() => setIsAddModalOpen(true)}
          className="h-16 px-8 bg-brand-primary text-slate-950 rounded-2xl font-black flex items-center justify-center gap-3 hover:opacity-90 transition-all shadow-xl shadow-brand-primary/20 active:scale-95 text-xs uppercase tracking-widest"
        >
          <Plus className="w-5 h-5" />
          Register Business
        </button>
      </header>

      {/* Global Platform Analytics */}
      <section className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {[
          { label: 'Platform Revenue', value: formatCurrency(globalStats.totalRevenue), icon: TrendingUp, color: 'text-brand-primary', bg: 'bg-brand-primary/10' },
          { label: 'Total Transactions', value: globalStats.totalTransactions, icon: Activity, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
          { label: 'Total Inventory', value: globalStats.totalProducts, icon: ShieldCheck, color: 'text-brand-secondary', bg: 'bg-brand-secondary/10' },
          { label: 'Active Businesses', value: clients.length, icon: Users, color: 'text-brand-primary', bg: 'bg-brand-primary/10' },
        ].map((stat, i) => (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            key={i} 
            className="bg-white dark:bg-slate-900 p-8 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col justify-between"
          >
            <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-4 leading-none", stat.bg, stat.color)}>
              <stat.icon className="w-6 h-6" />
            </div>
            <div>
               <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">{stat.label}</p>
               <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter leading-none">{stat.value}</h3>
            </div>
          </motion.div>
        ))}
      </section>

      {/* Broadcast Section */}
      <section className="bg-slate-950 dark:bg-slate-900 rounded-[40px] p-10 text-white shadow-2xl relative overflow-hidden group border border-slate-800">
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 bg-brand-primary/10 text-brand-primary px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest mb-6">
               <Zap className="w-3 h-3 fill-brand-primary" />
               System Announcement
            </div>
            <h2 className="text-4xl font-black mb-4 tracking-tighter leading-none italic uppercase">Broadcast Message</h2>
            <p className="text-slate-400 font-medium leading-relaxed text-sm max-w-sm">
              Push real-time updates and emergency notifications to all connected business dashboards instantly.
            </p>
          </div>
          <div className="bg-white/5 backdrop-blur-sm p-8 rounded-[32px] border border-white/10 space-y-4">
            <textarea 
              placeholder="Type announcement message..."
              className="w-full h-32 bg-white/5 border border-white/10 rounded-2xl p-4 text-white font-black text-xs outline-none focus:ring-2 focus:ring-brand-primary resize-none transition-all uppercase tracking-tight"
              value={broadcastMessage}
              onChange={(e) => setBroadcastMessage(e.target.value)}
            />
            <button 
              onClick={sendBroadcast}
              className="w-full h-16 bg-brand-primary text-slate-950 rounded-2xl font-black uppercase tracking-widest text-xs hover:opacity-90 transition-all shadow-xl active:scale-[0.98]"
            >
              Send Announcement
            </button>
          </div>
        </div>
        <div className="absolute -right-20 -top-20 w-80 h-80 bg-brand-primary/10 blur-[100px] rounded-full group-hover:bg-brand-primary/20 transition-all duration-700" />
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-4">
           <div className="w-12 h-12 bg-brand-primary/10 text-brand-primary rounded-2xl flex items-center justify-center">
              <Users className="w-6 h-6" />
           </div>
           <div>
              <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Active Licenses</p>
              <h3 className="text-2xl font-black text-slate-950 dark:text-white tracking-tighter leading-none">{clients.length}</h3>
           </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-4">
           <div className="w-12 h-12 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center">
              <Zap className="w-6 h-6" />
           </div>
           <div>
              <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Premium Tiers</p>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter leading-none">
                {clients.filter(c => c.subscriptionTier === 'premium').length}
              </h3>
           </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-4">
           <div className="w-12 h-12 bg-emerald-500/10 text-emerald-500 rounded-2xl flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
           </div>
           <div>
              <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Platform Status</p>
              <h3 className="text-2xl font-black text-emerald-500 tracking-tighter leading-none italic uppercase">Active</h3>
           </div>
        </div>
      </div>
      
      {/* Upgrade Requests Section */}
      {requests.length > 0 && (
        <section className="space-y-6">
           <div className="flex items-center gap-3">
              <Zap className="w-6 h-6 text-brand-primary fill-brand-primary" />
              <h2 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic">Upgrade Requests</h2>
              <span className="bg-brand-primary text-slate-950 px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase">{requests.length} Pending</span>
           </div>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {requests.map(req => (
                <div key={req.id} className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-xl shadow-brand-primary/5 flex flex-col gap-6">
                   <div className="flex justify-between items-start">
                      <div>
                         <h4 className="font-black text-slate-900 dark:text-white text-lg uppercase tracking-tighter italic">{req.clientName}</h4>
                         <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none mt-1">{req.currentTier} <span className="text-brand-primary">➔</span> {req.requestedTier}</p>
                      </div>
                      <div className="text-right">
                         <p className="text-[10px] font-black text-slate-300 dark:text-slate-700 uppercase tracking-widest">{req.createdAt?.toDate ? req.createdAt.toDate().toLocaleTimeString() : 'Recent'}</p>
                      </div>
                   </div>
                   <div className="flex gap-4">
                      <button 
                        onClick={() => approveRequest(req)}
                        className="flex-1 h-12 bg-slate-950 dark:bg-brand-primary text-white dark:text-slate-950 rounded-xl font-black text-[10px] uppercase tracking-widest hover:opacity-90 transition-all border border-transparent dark:border-brand-primary"
                      >
                        Authorize
                      </button>
                      <button 
                        onClick={() => rejectRequest(req.id)}
                        className="h-12 px-6 bg-rose-500/10 text-rose-500 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-rose-500/20 transition-all border border-rose-500/20"
                      >
                        Deny
                      </button>
                   </div>
                </div>
              ))}
           </div>
        </section>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-slate-50 dark:border-slate-800 flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input 
              type="text"
              placeholder="Search businesses by name or email..."
              className="w-full pl-12 pr-4 h-14 bg-slate-50 dark:bg-slate-950 rounded-2xl border-none outline-none focus:ring-2 focus:ring-brand-primary text-slate-950 dark:text-white font-black uppercase tracking-tight text-xs"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="divide-y divide-slate-50 dark:divide-slate-800">
           {filteredClients.map(client => (
             <button 
               key={client.id}
               onClick={() => setSelectedClient(client)}
               className="w-full p-8 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all flex items-center gap-6 group"
             >
                <div className="w-14 h-14 rounded-2xl bg-brand-primary/10 text-brand-primary flex items-center justify-center font-black text-xl flex-shrink-0 group-hover:bg-brand-primary group-hover:text-slate-950 transition-all duration-500 italic">
                  {client.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <h4 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tighter truncate italic">{client.name}</h4>
                    <span className={cn(
                       "text-[10px] font-black px-2 py-1 rounded-lg uppercase tracking-widest",
                       client.subscriptionTier === 'premium' ? "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-500 border border-amber-200 dark:border-amber-500/20" :
                       client.subscriptionTier === 'standard' ? "bg-cyan-100 text-cyan-700 dark:bg-cyan-500/10 dark:text-cyan-500 border border-cyan-200 dark:border-cyan-500/20" :
                       "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                    )}>
                      {client.subscriptionTier}
                    </span>
                  </div>
                  <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 mt-1 truncate uppercase tracking-widest">{client.email || 'NO_IDENTIFIER_MAPPED'}</p>
                </div>
                <div className="text-right hidden md:block">
                  <p className="text-[10px] font-black text-slate-300 dark:text-slate-700 uppercase tracking-widest mb-1 leading-none">Register Date</p>
                  <p className="text-sm font-black text-slate-900 dark:text-white tracking-tighter leading-none mt-1">
                    {client.createdAt?.toDate ? client.createdAt.toDate().toLocaleDateString() : 'N/A'}
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-brand-primary transition-all ml-4" />
             </button>
           ))}
           {filteredClients.length === 0 && !loading && (
             <div className="py-20 text-center text-gray-300">
                <Users className="w-16 h-16 mx-auto mb-4 opacity-10" />
                <p className="text-lg font-bold">No clients found matching search</p>
             </div>
           )}
        </div>
      </div>

      {/* Danger Zone */}
      <section className="bg-rose-500/5 dark:bg-rose-500/10 rounded-[40px] p-10 border border-rose-500/20 shadow-xl shadow-rose-500/5 transition-all">
        <div className="flex flex-col md:flex-row gap-10 items-center justify-between">
          <div className="max-w-md">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-rose-500/20 rounded-lg text-rose-500">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-black text-rose-500 tracking-tighter uppercase italic">Factory Reset</h2>
            </div>
            <p className="text-slate-500 dark:text-slate-400 font-bold leading-relaxed text-sm">
              Critical action: This will permanently delete all business data, products, and transaction history.
            </p>
          </div>
          <button 
            onClick={handleResetSystem}
            disabled={isSubmitting}
            className="h-16 px-10 bg-rose-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-rose-700 transition-all shadow-xl shadow-rose-500/20 active:scale-95 disabled:opacity-50 flex items-center gap-3"
          >
            <Trash2 className="w-5 h-5" />
            {isSubmitting ? "Resetting..." : "Factory Reset"}
          </button>
        </div>
      </section>

      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[40px] shadow-3xl overflow-hidden border border-slate-100 dark:border-slate-800"
            >
              <div className="p-10">
                <div className="flex justify-between items-center mb-8">
                  <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic">Register Business</h2>
                  <button onClick={() => setIsAddModalOpen(false)} className="p-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-400">
                    <X className="w-6 h-6" />
                  </button>
                </div>
                
                <form onSubmit={handleAddClient} className="space-y-6">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 ml-1">Business Name</label>
                    <input 
                      required
                      placeholder="e.g. Maria's Bakery"
                      className="w-full h-14 bg-slate-50 dark:bg-slate-950 border-none rounded-2xl px-6 focus:ring-2 focus:ring-brand-primary text-slate-900 dark:text-white font-black"
                      value={newClient.name}
                      onChange={e => setNewClient({...newClient, name: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 ml-1">Owner Email</label>
                    <input 
                      required
                      type="email"
                      placeholder="owner@example.com"
                      className="w-full h-14 bg-slate-50 dark:bg-slate-950 border-none rounded-2xl px-6 focus:ring-2 focus:ring-brand-primary text-slate-900 dark:text-white font-black"
                      value={newClient.email}
                      onChange={e => setNewClient({...newClient, email: e.target.value})}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 ml-1">Access PIN</label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                        <input 
                          required
                          maxLength={4}
                          placeholder="0000"
                          className="w-full h-14 bg-slate-50 dark:bg-slate-950 border-none rounded-2xl pl-12 pr-6 focus:ring-2 focus:ring-brand-primary font-mono font-black tracking-widest text-slate-900 dark:text-white"
                          value={newClient.pin}
                          onChange={e => setNewClient({...newClient, pin: e.target.value.replace(/\D/g, '')})}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 ml-1">Initial Tier</label>
                      <select 
                        className="w-full h-14 bg-slate-50 dark:bg-slate-950 border-none rounded-2xl px-6 focus:ring-2 focus:ring-brand-primary text-slate-900 dark:text-white font-black uppercase tracking-widest text-[10px]"
                        value={newClient.tier}
                        onChange={e => setNewClient({...newClient, tier: e.target.value as any})}
                      >
                        <option value="starter" className="bg-white dark:bg-slate-900">Starter</option>
                        <option value="standard" className="bg-white dark:bg-slate-900">Standard</option>
                        <option value="premium" className="bg-white dark:bg-slate-900">Premium</option>
                      </select>
                    </div>
                  </div>
                  
                  <button 
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-16 bg-slate-950 dark:bg-brand-primary text-white dark:text-slate-950 rounded-3xl font-black text-xs uppercase tracking-widest hover:opacity-90 shadow-xl shadow-brand-primary/20 transition-all active:scale-95 flex items-center justify-center gap-3 mt-4 disabled:opacity-50"
                  >
                    {isSubmitting ? "Registering..." : "Confirm Registration"}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}

        {selectedClient && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-[40px] shadow-2xl overflow-hidden p-10 border border-slate-100 dark:border-slate-800"
            >
              <div className="flex justify-between items-start mb-8">
                <div className="flex gap-6">
                  <div className="w-20 h-20 bg-brand-secondary/10 text-brand-secondary rounded-3xl flex items-center justify-center font-black text-3xl italic">
                    {selectedClient.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-3xl font-black text-slate-900 dark:text-white tracking-tighter uppercase italic">{selectedClient.name}</h3>
                    <p className="text-slate-400 font-black text-xs uppercase tracking-widest mt-1 truncate">{selectedClient.email || 'Business Profile'}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedClient(null)} className="p-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-400">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-8">
                 <div className="bg-slate-50 dark:bg-slate-950 p-8 rounded-[32px] border border-slate-100 dark:border-slate-800">
                    <h4 className="text-[10px] font-black text-slate-400 dark:text-slate-600 uppercase tracking-widest mb-6 block text-center">Subscription Management</h4>
                    <div className="grid grid-cols-3 gap-6">
                      {[
                        { id: 'starter', color: 'bg-slate-100 text-slate-900', label: 'Starter' },
                        { id: 'standard', color: 'bg-cyan-500 text-slate-950', label: 'Standard' },
                        { id: 'premium', color: 'bg-brand-primary text-slate-950', label: 'Premium' }
                      ].map(plan => (
                        <button 
                          key={plan.id}
                          onClick={() => updateTier(selectedClient.id, plan.id as any)}
                          className={cn(
                            "flex flex-col items-center gap-3 p-4 rounded-2xl transition-all border-2",
                            selectedClient.subscriptionTier === plan.id 
                            ? "border-brand-primary ring-4 ring-brand-primary/5 bg-white dark:bg-slate-900" 
                            : "border-transparent hover:border-slate-200 dark:hover:border-slate-800 opacity-40 hover:opacity-100"
                          )}
                        >
                          <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", plan.color)}>
                            <ShieldCheck className="w-6 h-6" />
                          </div>
                          <span className="font-black text-[9px] uppercase tracking-widest">{plan.label}</span>
                        </button>
                      ))}
                    </div>
                 </div>

                 <div className="grid grid-cols-2 gap-6">
                    <button className="h-16 rounded-2xl bg-emerald-500/10 text-emerald-500 font-black uppercase tracking-widest text-[10px] hover:bg-emerald-500/20 transition-all border border-emerald-500/20 flex items-center justify-center gap-2">
                       <CheckCircle2 className="w-4 h-4" />
                       Activate
                    </button>
                    <button className="h-16 rounded-2xl bg-rose-500/10 text-rose-500 font-black uppercase tracking-widest text-[10px] hover:bg-rose-500/20 transition-all border border-rose-500/20 flex items-center justify-center gap-2">
                       <XCircle className="w-4 h-4" />
                       Suspend
                    </button>
                 </div>

                 <button 
                  onClick={() => setSelectedClient(null)}
                  className="w-full h-16 bg-slate-950 dark:bg-brand-primary text-white dark:text-slate-950 rounded-2xl font-black uppercase tracking-widest text-xs hover:opacity-90 transition-all shadow-xl"
                 >
                   Save Business Profile
                 </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
