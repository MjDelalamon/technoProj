import { useState } from 'react';
import { 
  collection, 
  query, 
  where,
  getDocs,
  limit,
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { ShieldCheck, UserCircle, Delete, ArrowRight, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../App';
import { UserProfile } from '../types';
import { cn } from '../lib/utils';
import { Link } from 'react-router-dom';

export default function Login() {
  const { login } = useAuth();
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleKeyPress = (num: string) => {
    if (pin.length < 4) {
      setPin(prev => prev + num);
      setError(null);
    }
  };

  const handleBackspace = () => {
    setPin(prev => prev.slice(0, -1));
  };

  const handleLogin = async () => {
    if (pin.length < 4) return;
    
    setLoading(true);
    setError(null);
    try {
      // 1. Try to find the PIN mapping
      const pinDoc = await getDoc(doc(db, 'pins', pin));

      if (!pinDoc.exists()) {
        // Special case: Initial setup or recovery
        if (pin === '0000') {
           // Check if there is already an owner in the users collection
           const q = query(collection(db, 'users'), where('role', '==', 'owner'), limit(1));
           const userCheck = await getDocs(q);
           
           if (userCheck.empty) {
             const userId = 'owner-' + Math.random().toString(36).substr(2, 9);
             const initialOwner = {
               name: 'Business Owner',
               pin: '0000',
               role: 'owner' as const,
               subscriptionTier: 'premium' as const,
               businessId: userId,
               createdAt: serverTimestamp()
             };
             
             await setDoc(doc(db, 'users', userId), initialOwner);
             await setDoc(doc(db, 'pins', '0000'), { userId, role: 'owner' });
             
             login({ id: userId, ...initialOwner, createdAt: new Date() } as UserProfile);
             return;
           } else {
             // Owner exists but PIN mapping was missing - Repair it
             const existingOwner = userCheck.docs[0];
             await setDoc(doc(db, 'pins', '0000'), { 
               userId: existingOwner.id, 
               role: 'owner' 
             });
             login({ id: existingOwner.id, ...existingOwner.data() } as UserProfile);
             return;
           }
        }

        // Special case: Admin Setup (PIN 9999)
        if (pin === '9999') {
          const q = query(collection(db, 'users'), where('role', '==', 'admin'), limit(1));
          const adminCheck = await getDocs(q);
          
          if (adminCheck.empty) {
            const userId = 'admin-system';
            const adminData = {
              name: 'System Administrator',
              pin: '9999',
              role: 'admin' as const,
              businessId: 'system-admin',
              subscriptionTier: 'premium' as const,
              createdAt: serverTimestamp()
            };
            
            await setDoc(doc(db, 'users', userId), adminData);
            await setDoc(doc(db, 'pins', '9999'), { userId, role: 'admin' });
            
            login({ id: userId, ...adminData, createdAt: new Date() } as UserProfile);
            return;
          }
        }

        setError('Invalid PIN code.');
        setPin('');
      } else {
        // 2. PIN verified, fetch the real user profile
        const { userId } = pinDoc.data();
        const userDoc = await getDoc(doc(db, 'users', userId));
        
        if (userDoc.exists()) {
          const userData = userDoc.data();
          login({ id: userDoc.id, ...userData } as UserProfile);
        } else {
          setError('Profile not found.');
        }
      }
    } catch (err: any) {
      setError('System Error: ' + (err.message || 'Check connection'));
    } finally {
      setLoading(false);
    }
  };

  // Auto-login when PIN reaches 4 digits if supported
  if (pin.length >= 4 && !loading && !error) {
    // Optional auto-submit logic could go here
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 transition-colors duration-500">
      <div className="w-full max-w-sm">
        <div className="bg-white dark:bg-slate-900 rounded-[40px] shadow-2xl shadow-slate-950/20 p-10 border border-slate-100 dark:border-slate-800 flex flex-col items-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-brand-primary/5 rounded-full -mr-16 -mt-16 blur-2xl" />
          
          <Link 
            to="/" 
            className="absolute top-6 left-6 text-slate-300 dark:text-slate-600 hover:text-brand-primary transition-colors p-2"
            title="Back to Landing"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>

          <div className="w-16 h-16 bg-brand-primary rounded-2xl shadow-lg shadow-brand-primary/20 mb-6 flex items-center justify-center text-white font-black text-3xl italic">
             I
          </div>
          
          <div className="text-center mb-8">
            <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight uppercase italic decoration-brand-primary decoration-4 underline underline-offset-4">IntegriPOS</h1>
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-2">Business Personnel Login</p>
          </div>

          <div className="flex gap-4 mb-10">
            {[...Array(4)].map((_, i) => (
              <div 
                key={i} 
                className={cn(
                  "w-3 h-3 rounded-full transition-all duration-300",
                  i < pin.length 
                    ? "bg-brand-primary scale-125 shadow-[0_0_10px_rgba(163,230,53,0.6)]" 
                    : "bg-slate-200 dark:bg-slate-800"
                )}
              />
            ))}
          </div>

          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }} 
              animate={{ opacity: 1, y: 0 }} 
              className="bg-rose-500/10 text-rose-500 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest mb-6 border border-rose-500/20"
            >
              {error}
            </motion.div>
          )}

          <div className="grid grid-cols-3 gap-4 w-full">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <button
                key={num}
                onClick={() => handleKeyPress(num.toString())}
                className="h-16 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-brand-primary hover:text-slate-950 active:scale-95 text-xl font-black text-slate-900 dark:text-white transition-all border border-transparent hover:border-brand-primary shadow-sm"
              >
                {num}
              </button>
            ))}
            <button 
               onClick={handleBackspace}
               className="h-16 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-rose-500 hover:text-white flex items-center justify-center text-slate-400 transition-all shadow-sm active:scale-95"
            >
              <Delete className="w-6 h-6" />
            </button>
            <button
              onClick={() => handleKeyPress('0')}
              className="h-16 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-brand-primary hover:text-slate-950 text-xl font-black text-slate-900 dark:text-white transition-all shadow-sm active:scale-95"
            >
              0
            </button>
            <button 
              onClick={handleLogin}
              disabled={pin.length < 4 || loading}
              className="h-16 rounded-2xl bg-slate-950 dark:bg-brand-primary disabled:opacity-30 text-white dark:text-slate-950 flex items-center justify-center transition-all shadow-xl active:scale-95"
            >
              {loading ? (
                <div className="w-6 h-6 border-2 border-white/30 border-t-white dark:border-slate-950/30 dark:border-t-slate-950 rounded-full animate-spin" />
              ) : (
                <ArrowRight className="w-6 h-6" />
              )}
            </button>
          </div>

          <div className="mt-10 text-center">
             <p className="text-[9px] font-black text-slate-300 dark:text-slate-700 uppercase tracking-widest italic">
               Secure access for authorized personnel only.
             </p>
          </div>
        </div>
      </div>
    </div>
  );
}
