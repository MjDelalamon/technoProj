import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  onSnapshot, 
  addDoc, 
  doc, 
  updateDoc, 
  serverTimestamp,
  orderBy,
  where,
  limit,
  getDocs
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Customer, Transaction } from '../types';
import { 
  Users, 
  Plus, 
  Search, 
  Star, 
  Phone, 
  Mail, 
  Calendar,
  X,
  Award,
  ChevronRight
} from 'lucide-react';
import { cn, formatCurrency } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../App';
import { Link } from 'react-router-dom';
import PinModal from '../components/PinModal';
import { logActivity } from '../lib/audit';

export default function Customers() {
  const { profile } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', phone: '', email: '' });
  const [loading, setLoading] = useState(true);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);

  useEffect(() => {
    if (!profile?.businessId) return;
    const q = query(
      collection(db, 'customers'), 
      where('businessId', '==', profile.businessId),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setCustomers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Customer)));
      setLoading(false);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'customers'));

    return () => unsubscribe();
  }, [profile?.businessId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsPinModalOpen(true);
  };

  const processAddCustomer = async () => {
    try {
      if (!profile?.businessId || !profile?.id) return;
      await addDoc(collection(db, 'customers'), {
        ...formData,
        businessId: profile.businessId,
        loyaltyPoints: 0,
        createdAt: serverTimestamp()
      });
      await logActivity(profile.businessId, profile.id, profile.name, 'REGISTER_MEMBER', `Registered new member: ${formData.name}`);
      setIsModalOpen(false);
      setIsPinModalOpen(false);
      setFormData({ name: '', phone: '', email: '' });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'customers');
    }
  };

  const [selectedCustomerForDetails, setSelectedCustomerForDetails] = useState<Customer | null>(null);
  const [customerTransactions, setCustomerTransactions] = useState<Transaction[]>([]);

  useEffect(() => {
    if (selectedCustomerForDetails) {
      fetchCustomerTransactions();
    }
  }, [selectedCustomerForDetails]);

  const fetchCustomerTransactions = async () => {
    if (!selectedCustomerForDetails || !profile?.businessId) return;
    const q = query(
      collection(db, 'transactions'),
      where('businessId', '==', profile.businessId),
      where('customerId', '==', selectedCustomerForDetails.id),
      orderBy('createdAt', 'desc'),
      limit(5)
    );
    const snap = await getDocs(q);
    setCustomerTransactions(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction)));
  };

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    c.phone.includes(searchQuery)
  );

  const tier = profile?.subscriptionTier || 'starter';

  return (
    <div className="space-y-8 max-w-5xl mx-auto transition-colors duration-300">
      <header className="flex flex-col md:flex-row gap-6 items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight uppercase italic underline decoration-brand-primary decoration-4 underline-offset-8">Customer Management</h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium tracking-tight">Track loyalty points and member engagement</p>
        </div>
        {(profile?.role === 'admin' || profile?.role === 'owner') && tier !== 'starter' && (
          <button 
            onClick={() => setIsModalOpen(true)}
            className="bg-brand-primary text-slate-950 px-8 py-4 rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-brand-primary/20 transition-all flex items-center gap-2 active:scale-95 text-xs hover:opacity-90"
          >
            <Plus className="w-5 h-5" />
            Add Member
          </button>
        )}
      </header>

      {tier === 'starter' && (
        <div className="bg-gray-50 border-2 border-dashed border-gray-200 rounded-[40px] p-12 text-center">
            < Award className="w-16 h-16 mx-auto text-gray-200 mb-6" />
            <h3 className="text-2xl font-black text-gray-900 mb-2">Loyalty Program Locked</h3>
            <p className="text-gray-500 font-medium max-w-md mx-auto mb-8">
              The Starter package does not include customer loyalty features. Upgrade to Standard or Premium to start building your member database.
            </p>
            <Link to="/upgrade" className="bg-gray-900 text-white px-8 py-3 rounded-xl font-bold text-sm uppercase tracking-widest hover:bg-black transition-all">View Pricing</Link>
        </div>
      )}

      {tier !== 'starter' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Stats */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 flex items-center gap-4 shadow-sm">
              <div className="bg-brand-primary/10 text-brand-primary p-4 rounded-2xl">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none mb-1">Total Members</p>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white leading-none tracking-tighter">{customers.length}</h3>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 flex items-center gap-4 shadow-sm">
              <div className="bg-amber-500/10 text-amber-500 p-4 rounded-2xl">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest leading-none mb-1">Average Points</p>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white leading-none tracking-tighter">
                  {customers.length ? Math.floor(customers.reduce((a, b) => a + b.loyaltyPoints, 0) / customers.length) : 0}
                </h3>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-50 dark:border-slate-800 flex items-center gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                <input 
                  type="text"
                  placeholder="Query member directory..."
                  className="w-full pl-12 pr-4 h-14 bg-slate-50 dark:bg-slate-950 rounded-2xl border-none outline-none focus:ring-2 focus:ring-brand-primary text-slate-900 dark:text-white font-black uppercase tracking-tight text-xs"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="divide-y divide-slate-50 dark:divide-slate-800">
              {filteredCustomers.map(customer => (
                <button 
                  key={customer.id} 
                  onClick={() => setSelectedCustomerForDetails(customer)}
                  className="w-full p-6 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-all flex flex-col sm:flex-row sm:items-center gap-6 group text-left"
                >
                  <div className="w-14 h-14 rounded-2xl bg-brand-primary/10 text-brand-primary flex items-center justify-center font-black text-xl flex-shrink-0 group-hover:bg-brand-primary group-hover:text-slate-950 transition-colors duration-500 italic">
                    {customer.name.charAt(0).toUpperCase()}
                  </div>
                  
                  <div className="flex-1 space-y-1">
                    <h4 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2 uppercase tracking-tighter italic">
                      {customer.name}
                      {customer.loyaltyPoints > 500 && <Star className="w-4 h-4 text-brand-primary fill-brand-primary" />}
                    </h4>
                    <div className="flex flex-wrap gap-4 text-[10px] text-slate-500 dark:text-slate-400 font-black uppercase tracking-widest italic">
                      <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> {customer.phone}</span>
                      {customer.email && <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> {customer.email}</span>}
                      <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Joined {customer.createdAt?.toDate().toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-center sm:text-right px-6 border-l border-slate-100 dark:border-slate-800">
                      <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter leading-none mb-1">{customer.loyaltyPoints}</div>
                      <div className="text-[10px] font-black text-brand-primary uppercase tracking-widest leading-none">Loyalty Points</div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-brand-primary transition-colors" />
                  </div>
                </button>
              ))}
              {filteredCustomers.length === 0 && (
                 <div className="py-20 text-center text-gray-300">
                    <Users className="w-16 h-16 mx-auto mb-4 opacity-10" />
                    <p className="text-lg font-bold">No customers found</p>
                 </div>
              )}
            </div>
          </div>
        </>
      )}

      <AnimatePresence>
        {selectedCustomerForDetails && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-[40px] overflow-hidden shadow-2xl flex flex-col md:flex-row h-full max-h-[600px] border border-slate-100 dark:border-slate-800"
            >
              <div className="w-full md:w-64 bg-slate-950 p-8 text-white flex flex-col justify-between relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-brand-primary/5 rounded-full -mr-16 -mt-16 blur-xl" />
                <div className="relative z-10">
                  <div className="w-20 h-20 rounded-3xl bg-brand-primary text-slate-950 flex items-center justify-center text-3xl font-black mb-6 italic">
                    {selectedCustomerForDetails.name.charAt(0)}
                  </div>
                  <h3 className="text-2xl font-black uppercase tracking-tighter mb-2 italic">{selectedCustomerForDetails.name}</h3>
                  <p className="text-brand-primary font-black text-xs uppercase tracking-widest italic opacity-80">{selectedCustomerForDetails.phone}</p>
                </div>
                
                <div className="bg-white/5 p-6 rounded-3xl mt-8 border border-white/10">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white/40 mb-1">Point Balance</div>
                  <div className="text-3xl font-black text-brand-primary tracking-tighter leading-none">{selectedCustomerForDetails.loyaltyPoints}</div>
                  <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mt-2">Verified Member</div>
                </div>
              </div>

              <div className="flex-1 p-8 flex flex-col bg-white dark:bg-slate-900">
                <div className="flex justify-between items-center mb-8">
                  <h4 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic">Customer Transactions</h4>
                  <button onClick={() => setSelectedCustomerForDetails(null)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors">
                    <X className="w-6 h-6 text-slate-400" />
                  </button>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto pr-2 custom-scrollbar">
                  {customerTransactions.map(tx => (
                    <div key={tx.id} className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-2 bg-slate-50/50 dark:bg-slate-950/20">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase">TX #{tx.id.slice(-6).toUpperCase()}</span>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">{tx.createdAt?.toDate().toLocaleDateString()}</span>
                      </div>
                      <div className="text-xs font-black text-slate-700 dark:text-slate-300 italic">
                        {tx.items.map(i => i.name).join(', ')}
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex flex-col">
                          <span className="text-[9px] font-black text-brand-primary uppercase tracking-widest">{tx.paymentMethod}</span>
                          <span className="text-[9px] text-slate-400 font-bold uppercase italic tracking-tighter">Verified by {tx.cashierName || 'Staff'}</span>
                        </div>
                        <span className="text-sm font-black text-slate-900 dark:text-white">{formatCurrency(tx.total)}</span>
                      </div>
                    </div>
                  ))}
                  {customerTransactions.length === 0 && (
                    <div className="text-center py-12 text-slate-300 dark:text-slate-700 italic font-black uppercase tracking-widest text-[10px]">No ledger data</div>
                  )}
                </div>

                <button 
                  onClick={() => setSelectedCustomerForDetails(null)}
                  className="w-full h-14 bg-slate-950 dark:bg-brand-primary text-white dark:text-slate-950 rounded-2xl font-black uppercase tracking-widest text-xs mt-8 hover:opacity-90 transition-all shadow-xl"
                >
                  Return to List
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
            <motion.div 
               initial={{ scale: 0.9, opacity: 0, y: 20 }} 
               animate={{ scale: 1, opacity: 1, y: 0 }} 
               exit={{ scale: 0.9, opacity: 0, y: 20 }} 
               className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[40px] shadow-3xl relative z-10 p-10 border border-slate-100 dark:border-slate-800"
            >
              <div className="flex items-center justify-between mb-10">
                <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic">Member Registration</h2>
                <button onClick={() => setIsModalOpen(false)} className="bg-slate-100 dark:bg-slate-800 p-2 rounded-xl text-slate-400">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 ml-1">Member Full Name</label>
                  <input 
                    required
                    className="w-full h-14 bg-slate-50 dark:bg-slate-950 border-none rounded-2xl px-6 focus:ring-2 focus:ring-brand-primary text-slate-900 dark:text-white font-black"
                    value={formData.name}
                    onChange={e => setFormData({...formData, name: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 ml-1">Contact Phone</label>
                  <input 
                    required
                    type="tel"
                    className="w-full h-14 bg-slate-50 dark:bg-slate-950 border-none rounded-2xl px-6 focus:ring-2 focus:ring-brand-primary text-slate-900 dark:text-white font-black"
                    value={formData.phone}
                    onChange={e => setFormData({...formData, phone: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 ml-1">Email Address (Optional)</label>
                  <input 
                    type="email"
                    className="w-full h-14 bg-slate-50 dark:bg-slate-950 border-none rounded-2xl px-6 focus:ring-2 focus:ring-brand-primary text-slate-900 dark:text-white font-black"
                    value={formData.email}
                    onChange={e => setFormData({...formData, email: e.target.value})}
                  />
                </div>

                <button 
                   type="submit"
                   className="w-full h-16 bg-slate-950 dark:bg-brand-primary text-white dark:text-slate-950 rounded-3xl font-black text-xs uppercase tracking-widest hover:opacity-90 shadow-xl shadow-slate-950/20 active:scale-95 mt-4"
                >
                  Save Member
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <PinModal 
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onVerified={processAddCustomer}
        actionTitle="Add New Member"
      />
    </div>
  );
}
