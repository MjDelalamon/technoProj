import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where,
  onSnapshot, 
  doc, 
  updateDoc, 
  getDocs,
  serverTimestamp,
  orderBy,
  limit
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { UserProfile } from '../types';
import { 
  Shield, 
  Key,
  Lock,
  Calendar,
  Package,
  Users,
  TrendingUp,
  Edit2,
  Save,
  X,
  Sun,
  Moon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../App';
import { useTheme } from '../contexts/ThemeContext';
import { formatCurrency, cn } from '../lib/utils';
import PinModal from '../components/PinModal';
import { logActivity } from '../lib/audit';

export default function Settings() {
  const { profile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const isAdminOrOwner = profile?.role === 'admin' || profile?.role === 'owner';
  const [logs, setLogs] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalCustomers: 0,
    totalRevenue: 0
  });

  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [businessName, setBusinessName] = useState(profile?.name || '');
  const [businessEmail, setBusinessEmail] = useState(profile?.email || '');

  useEffect(() => {
    if (!profile?.businessId) return;
    
    // Fetch Logs
    const qLogs = query(
      collection(db, 'activity_logs'),
      where('businessId', '==', profile.businessId),
      orderBy('timestamp', 'desc'),
      limit(10)
    );
    const unsubLogs = onSnapshot(qLogs, (snap) => {
      setLogs(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    // Fetch Usage Stats
    const fetchUsage = async () => {
      const pSnap = await getDocs(query(collection(db, 'products'), where('businessId', '==', profile.businessId)));
      const cSnap = await getDocs(query(collection(db, 'customers'), where('businessId', '==', profile.businessId)));
      const tSnap = await getDocs(query(collection(db, 'transactions'), where('businessId', '==', profile.businessId)));
      
      const revenue = tSnap.docs.reduce((acc, doc) => acc + (doc.data().total || 0), 0);
      
      setStats({
        totalProducts: pSnap.size,
        totalCustomers: cSnap.size,
        totalRevenue: revenue
      });
    };

    fetchUsage();
    return () => unsubLogs();
  }, [profile?.businessId]);

  if (!isAdminOrOwner) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8 bg-white rounded-[40px] border border-gray-100 shadow-sm">
        <div className="bg-gray-50 p-8 rounded-full mb-6">
          <Shield className="w-16 h-16 text-gray-200" />
        </div>
        <h2 className="text-3xl font-black text-gray-900 mb-2">Access Restricted</h2>
        <p className="text-gray-500 font-medium max-w-sm mx-auto mb-8">
          System settings and personnel management are only accessible to Owners and Admins.
        </p>
      </div>
    );
  }

  const handleProfileUpdate = () => {
    setIsPinModalOpen(true);
  };

  const processProfileUpdate = async () => {
    try {
      if (!profile?.id || !profile?.businessId) return;
      await updateDoc(doc(db, 'users', profile.id), {
        name: businessName,
        email: businessEmail,
        updatedAt: serverTimestamp()
      });
      await logActivity(profile.businessId, profile.id, profile.name, 'UPDATE_BUSINESS_PROFILE', `Updated business info to: ${businessName}`);
      setIsEditingProfile(false);
      setIsPinModalOpen(false);
      alert("Business profile updated successfully!");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'users');
    }
  };

  return (
    <div className="space-y-8 max-w-4xl transition-colors duration-300">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight uppercase italic underline decoration-brand-primary decoration-8 underline-offset-12">Settings</h1>
          <p className="text-slate-500 dark:text-slate-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-8 bg-slate-100 dark:bg-slate-800 inline-block px-4 py-1 rounded-full">System Configuration</p>
        </div>
      </header>

      {/* Display Settings */}
      <div className="bg-white dark:bg-slate-900 rounded-[48px] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden p-10 group hover:shadow-2xl hover:shadow-brand-primary/5 transition-all">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-8">
            <div className="w-20 h-20 bg-brand-primary rounded-[28px] flex items-center justify-center text-white shadow-xl shadow-brand-primary/20 group-hover:rotate-12 transition-transform duration-500">
              {theme === 'light' ? <Sun className="w-10 h-10" /> : <Moon className="w-10 h-10" />}
            </div>
            <div>
              <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter uppercase italic">Luminescence</h2>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-black uppercase tracking-[0.2em] leading-relaxed mt-1">
                Toggle Atmosphere: Currently {theme}
              </p>
            </div>
          </div>
          <button 
            onClick={toggleTheme}
            className={cn(
              "relative inline-flex h-12 w-24 items-center rounded-full transition-all duration-500 focus:outline-none focus:ring-4 focus:ring-brand-primary/20",
              theme === 'dark' ? "bg-brand-primary" : "bg-slate-200 dark:bg-slate-800"
            )}
          >
            <div
              className={cn(
                "inline-block h-10 w-10 transform rounded-full bg-white shadow-2xl transition-all duration-500 flex items-center justify-center",
                theme === 'dark' ? "translate-x-[52px]" : "translate-x-1"
              )}
            >
               {theme === 'light' ? <Sun className="w-5 h-5 text-amber-500" /> : <Moon className="w-5 h-5 text-indigo-600" />}
            </div>
          </button>
        </div>
      </div>

      {/* Business Usage Insights */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: 'Total Products', value: stats.totalProducts, icon: Package, color: 'text-brand-secondary', bg: 'bg-brand-secondary/10' },
          { label: 'Total Customers', value: stats.totalCustomers, icon: Users, color: 'text-brand-primary', bg: 'bg-brand-primary/10' },
          { label: 'Total Revenue', value: formatCurrency(stats.totalRevenue), icon: TrendingUp, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
        ].map((stat, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 p-8 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-6">
            <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center", stat.bg, stat.color)}>
              <stat.icon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1 leading-none">{stat.label}</p>
              <p className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter italic leading-none">{stat.value}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Business Profile Editor */}
      <div className="bg-white dark:bg-slate-900 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic">Business Profile</h2>
          {!isEditingProfile ? (
            <button 
              onClick={() => setIsEditingProfile(true)}
              className="flex items-center gap-2 text-brand-primary font-black text-[10px] uppercase tracking-widest hover:opacity-80 transition-opacity"
            >
              <Edit2 className="w-3 h-3" /> Update Profile
            </button>
          ) : (
            <div className="flex gap-4">
              <button 
                onClick={() => setIsEditingProfile(false)}
                className="flex items-center gap-2 text-slate-400 font-black text-[10px] uppercase tracking-widest hover:text-slate-600"
              >
                <X className="w-3 h-3" /> Cancel
              </button>
              <button 
                onClick={handleProfileUpdate}
                className="flex items-center gap-2 text-brand-primary font-black text-[10px] uppercase tracking-widest hover:opacity-80"
              >
                <Save className="w-3 h-3" /> Save Changes
              </button>
            </div>
          )}
        </div>
        <div className="p-10 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-2">
            <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Business Name</label>
            <input 
              readOnly={!isEditingProfile}
              className={cn(
                "w-full h-14 rounded-2xl px-6 font-black transition-all text-xs tracking-widest uppercase",
                isEditingProfile 
                  ? "bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 focus:border-brand-primary outline-none" 
                  : "bg-transparent border-none text-slate-900 dark:text-white text-lg italic tracking-tighter"
              )}
              value={businessName}
              onChange={e => setBusinessName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Contact Email</label>
            <input 
              readOnly={!isEditingProfile}
              type="email"
              className={cn(
                "w-full h-14 rounded-2xl px-6 font-black transition-all text-xs tracking-widest uppercase",
                isEditingProfile 
                  ? "bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 focus:border-brand-primary outline-none" 
                  : "bg-transparent border-none text-slate-900 dark:text-white text-lg italic tracking-tighter"
              )}
              value={businessEmail}
              onChange={e => setBusinessEmail(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Security Info */}
      <div className="bg-slate-950 dark:bg-slate-900 rounded-[40px] border border-slate-800 shadow-sm overflow-hidden p-10 relative">
        <div className="absolute top-0 right-0 w-32 h-32 bg-brand-primary/5 rounded-full -mr-16 -mt-16 blur-2xl" />
        <div className="flex items-center gap-6 relative z-10">
          <div className="w-16 h-16 bg-brand-primary/10 rounded-2xl flex items-center justify-center text-brand-primary">
            <Lock className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-xl font-black text-white tracking-tighter uppercase italic">Security Protocol</h2>
            <p className="text-slate-400 font-black text-[10px] uppercase tracking-widest mt-1 leading-relaxed max-w-md">
              High-level operations such as inventory adjustments or data exports require PIN verification.
            </p>
          </div>
        </div>
      </div>

      {/* Activity Log */}
      <div className="bg-white dark:bg-slate-900 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter italic">Activity Logs</h2>
          <span className="text-[9px] font-black text-brand-primary uppercase tracking-widest bg-brand-primary/10 px-3 py-1 rounded-full">Recent History (10)</span>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {logs.map(log => (
            <div key={log.id} className="p-6 flex items-start gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-950/20 transition-colors">
              <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-400 flex-shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex justify-between items-start mb-1">
                  <h4 className="font-black text-slate-900 dark:text-white text-[11px] uppercase tracking-widest">{log.action.replace(/_/g, ' ')}</h4>
                  <span className="text-[9px] font-black text-slate-400 dark:text-slate-600 uppercase tracking-tighter">
                    {log.timestamp?.toDate().toLocaleString()}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold italic">{log.details}</p>
                <div className="mt-2 text-[10px] font-black text-brand-primary uppercase tracking-tighter">Verified by {log.userName}</div>
              </div>
            </div>
          ))}
          {logs.length === 0 && (
            <div className="p-20 text-center text-slate-300 dark:text-slate-700 italic font-black uppercase tracking-widest text-xs">No records found</div>
          )}
        </div>
      </div>
      <PinModal 
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onVerified={processProfileUpdate}
        actionTitle="Update Business Profile"
      />
    </div>
  );
}
