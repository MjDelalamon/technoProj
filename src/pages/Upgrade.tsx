import { useState } from 'react';
import { 
  collection, 
  addDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { 
  ShieldCheck, 
  Zap, 
  Star, 
  CheckCircle2, 
  Truck, 
  ArrowRight,
  TrendingUp,
  Clock
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../App';
import { cn } from '../lib/utils';

export default function Upgrade() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [requested, setRequested] = useState(false);

  const plans = [
    {
      id: 'starter',
      name: 'Starter',
      price: 'Free',
      description: 'Perfect for new micro-businesses',
      features: [
        'Cash transactions only',
        'Basic sales recording',
        'Standard receipt view',
        'Limited daily transactions'
      ],
      color: 'bg-gray-100',
      icon: Truck
    },
    {
      id: 'standard',
      name: 'Standard',
      price: '₱499/mo',
      description: 'Grow your business with digital payments',
      features: [
        'Cash & GCash payments',
        'Basic sales reports',
        'Stock level monitoring',
        'Manual loyalty system',
        'Higher daily limits'
      ],
      color: 'bg-indigo-100 text-indigo-600',
      icon: TrendingUp,
      recommended: true
    },
    {
      id: 'premium',
      name: 'Premium',
      price: '₱999/mo',
      description: 'The ultimate POS for high-growth shops',
      features: [
        'Multi-payment support',
        'Advanced Inventory Management',
        'Full Customer Loyalty System',
        'Real-time Business Analytics',
        'Unlimited Transactions',
        'Priority Support'
      ],
      color: 'bg-violet-100 text-violet-600',
      icon: Star
    }
  ];

  const handleRequest = async (planId: string) => {
    if (!profile) return;
    if (profile.subscriptionTier === planId) return;

    setLoading(true);
    try {
      await addDoc(collection(db, 'upgrade_requests'), {
        clientId: profile.id,
        clientName: profile.name,
        requestedTier: planId,
        currentTier: profile.subscriptionTier,
        status: 'pending',
        createdAt: serverTimestamp()
      });
      setRequested(true);
    } catch (err) {
      alert("Failed to send request. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-12 max-w-6xl mx-auto py-8 transition-colors duration-300">
      <header className="text-center space-y-4">
        <h1 className="text-5xl font-black text-slate-900 dark:text-white tracking-tight uppercase italic underline decoration-brand-primary decoration-4 underline-offset-8">Upgrade Plan</h1>
        <p className="text-lg text-slate-500 dark:text-slate-400 font-medium tracking-tight mt-4 italic">Select a subscription that fits your growing business needs.</p>
      </header>

      {requested ? (
        <div className="bg-white dark:bg-slate-900 rounded-[40px] p-20 text-center border border-slate-100 dark:border-slate-800 shadow-xl max-w-2xl mx-auto">
          <div className="w-24 h-24 bg-brand-primary/10 text-brand-primary rounded-full flex items-center justify-center mx-auto mb-8">
            <Clock className="w-12 h-12" />
          </div>
          <h2 className="text-3xl font-black text-slate-900 dark:text-white mb-4 uppercase tracking-tighter italic">Request Active</h2>
          <p className="text-slate-500 dark:text-slate-400 font-medium text-lg leading-relaxed mb-8">
            Your upgrade request is being reviewed by our team. We'll update your access shortly.
          </p>
          <button 
            onClick={() => setRequested(false)}
            className="px-10 h-16 bg-brand-primary text-slate-950 rounded-2xl font-black uppercase tracking-widest text-xs hover:opacity-90 transition-all shadow-xl shadow-brand-primary/20"
          >
            Review Plans
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 px-4">
          {plans.map(plan => (
            <motion.div 
              key={plan.id}
              whileHover={{ y: -10 }}
              className={cn(
                "bg-white dark:bg-slate-900 rounded-[40px] p-10 border border-slate-100 dark:border-slate-800 flex flex-col relative",
                plan.recommended ? "ring-2 ring-brand-primary shadow-2xl" : "shadow-sm",
                profile?.subscriptionTier === plan.id && "opacity-60"
              )}
            >
              {plan.recommended && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-brand-primary text-slate-950 px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg shadow-brand-primary/20">Highly Recommended</div>
              )}
              
              <div className="mb-8">
                <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center mb-6", 
                  plan.id === 'standard' ? 'bg-brand-secondary/10 text-brand-secondary' : 
                  plan.id === 'premium' ? 'bg-brand-primary/10 text-brand-primary' : 
                  'bg-slate-100 dark:bg-slate-800 text-slate-400'
                )}>
                  <plan.icon className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white mb-1 uppercase tracking-tighter italic">{plan.name}</h3>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-black text-slate-900 dark:text-white">{plan.price}</span>
                  {plan.id !== 'starter' && <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">/ Month</span>}
                </div>
                <p className="text-slate-500 dark:text-slate-400 font-medium text-xs mt-4 italic leading-relaxed">{plan.description}</p>
              </div>

              <div className="flex-1 space-y-4 mb-10">
                {plan.features.map((feature, i) => (
                  <div key={i} className="flex gap-3 text-[11px]">
                    <CheckCircle2 className="w-4 h-4 text-brand-primary flex-shrink-0" />
                    <span className="text-slate-600 dark:text-slate-400 font-bold uppercase tracking-tight">{feature}</span>
                  </div>
                ))}
              </div>

              <button 
                onClick={() => handleRequest(plan.id)}
                disabled={loading || profile?.subscriptionTier === plan.id}
                className={cn(
                  "w-full h-16 rounded-2xl font-black uppercase tracking-widest text-xs transition-all flex items-center justify-center gap-2",
                  profile?.subscriptionTier === plan.id 
                    ? "bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed" 
                    : "bg-slate-950 dark:bg-brand-primary text-white dark:text-slate-950 hover:opacity-90 shadow-xl"
                )}
              >
                {profile?.subscriptionTier === plan.id 
                  ? "Current Plan" 
                  : loading ? "Sending Request..." : "Activate Now"}
                {profile?.subscriptionTier !== plan.id && <ArrowRight className="w-5 h-5" />}
              </button>
            </motion.div>
          ))}
        </div>
      )}

      <div className="bg-slate-950 dark:bg-slate-900 rounded-[40px] p-12 text-white flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden border border-slate-800">
         <div className="relative z-10">
            <h3 className="text-3xl font-black mb-2 uppercase tracking-tighter italic">Enterprise Solutions</h3>
            <p className="text-slate-400 font-medium italic tracking-tight">Custom solutions for large franchises and multi-outlet operations.</p>
         </div>
         <button className="relative z-10 border-2 border-brand-primary text-brand-primary px-10 h-16 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-brand-primary hover:text-slate-950 transition-all shadow-xl shadow-brand-primary/10 whitespace-nowrap">
            Contact Sales
         </button>
         <ShieldCheck className="absolute -right-12 -bottom-12 w-64 h-64 text-brand-primary opacity-5 -rotate-12" />
      </div>
    </div>
  );
}
