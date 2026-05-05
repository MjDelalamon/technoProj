import React from 'react';
import { motion } from 'motion/react';
import { 
  ArrowRight, 
  CheckCircle2, 
  Smartphone, 
  ShieldCheck, 
  BarChart3, 
  Users2,
  Package,
  CreditCard,
  Target
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../lib/utils';

const FeatureCard = ({ icon: Icon, title, description }: { icon: any, title: string, description: string }) => (
  <motion.div 
    whileHover={{ y: -5 }}
    className="p-10 bg-white dark:bg-slate-900 rounded-[48px] border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-2xl hover:shadow-brand-primary/10 transition-all flex flex-col items-center text-center group"
  >
    <div className="w-16 h-16 bg-brand-primary/10 rounded-[28px] flex items-center justify-center text-brand-primary mb-8 group-hover:scale-110 transition-transform duration-500">
      <Icon className="w-8 h-8" />
    </div>
    <h3 className="text-xl font-black text-slate-900 dark:text-white mb-4 uppercase tracking-tighter italic">{title}</h3>
    <p className="text-slate-500 dark:text-slate-400 font-medium leading-relaxed text-sm">{description}</p>
  </motion.div>
);

const PlanCard = ({ name, price, features, recommended = false }: { name: string, price: string, features: string[], recommended?: boolean }) => (
  <div className={cn(
    "p-12 rounded-[56px] border-2 transition-all relative overflow-hidden flex flex-col h-full group",
    recommended 
      ? "border-brand-primary bg-white dark:bg-slate-900 shadow-2xl shadow-brand-primary/20" 
      : "border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 hover:border-brand-primary/50"
  )}>
    {recommended && (
      <div className="absolute top-0 right-0 bg-brand-primary text-white text-[10px] font-black px-6 py-2 rounded-bl-[20px] uppercase tracking-[0.2em] italic">Standard Entry</div>
    )}
    <h3 className="text-4xl font-black text-slate-900 dark:text-white mb-2 uppercase italic tracking-tighter">{name}</h3>
    <div className="flex items-baseline gap-1 mb-10">
      <span className={cn("text-4xl font-black", recommended ? "text-brand-primary" : "text-slate-900 dark:text-white")}>{price}</span>
      <span className="text-slate-400 font-bold text-xs uppercase tracking-widest ml-2">/ Implementation</span>
    </div>
    <ul className="space-y-6 mb-12 flex-1">
      {features.map((f, i) => (
        <li key={i} className="flex items-start gap-4 text-xs font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest leading-tight">
          <div className={cn("w-5 h-5 shrink-0 rounded-full flex items-center justify-center", recommended ? "bg-brand-primary/20 text-brand-primary" : "bg-slate-100 dark:bg-slate-800 text-slate-400")}>
            <CheckCircle2 className="w-3 h-3" />
          </div>
          {f}
        </li>
      ))}
    </ul>
    <Link 
      to="/login"
      className={cn(
        "w-full py-6 rounded-[28px] font-black text-sm uppercase tracking-[0.2em] transition-all shadow-sm active:scale-95 text-center",
        recommended 
          ? "bg-brand-primary text-white shadow-xl shadow-brand-primary/30 hover:opacity-90" 
          : "bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-2 border-slate-100 dark:border-slate-700 hover:border-brand-primary"
      )}
    >
      Get Started with {name}
    </Link>
  </div>
);

export default function Landing() {
  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 font-sans transition-colors duration-500">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl border-b border-slate-50 dark:border-slate-900 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-brand-primary rounded-xl flex items-center justify-center">
              <span className="text-white font-black text-xl italic">I</span>
            </div>
            <span className="text-xl font-black text-slate-900 dark:text-white tracking-tighter">IntegriPOS</span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-brand-primary transition-colors uppercase tracking-widest">Features</a>
            <a href="#pricing" className="text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-brand-primary transition-colors uppercase tracking-widest">Pricing</a>
            <Link 
              to="/login" 
              className="bg-slate-950 dark:bg-brand-primary text-white dark:text-slate-950 px-8 py-3 rounded-xl font-black text-xs uppercase tracking-widest hover:opacity-90 transition-all shadow-lg active:scale-95"
            >
              Sign In
            </Link>
          </div>
        </div>
      </nav>

      <main>
        {/* Hero Section */}
        <section className="pt-40 pb-20 px-6">
          <div className="max-w-7xl mx-auto flex flex-col items-center text-center">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 bg-brand-primary/10 rounded-full text-brand-primary text-[10px] font-black uppercase tracking-[0.2em] mb-8"
            >
              <Target className="w-3 h-3" />
              Empowering Philippines SMEs
            </motion.div>
            
            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-7xl md:text-[140px] font-black text-slate-900 dark:text-white leading-[0.8] tracking-tighter mb-10 uppercase italic"
            >
              The POS <br />
              <span className="text-brand-primary underline decoration-[12px] underline-offset-[16px] decoration-brand-secondary/30">REWIRED.</span>
            </motion.h1>

            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="max-w-2xl text-xl text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest leading-relaxed mb-16"
            >
              Next-generation trade management for micro-enterprises. 
              Zero complexity. Maximum velocity.
            </motion.p>

            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto"
            >
              <Link 
                to="/login"
                className="h-16 px-10 bg-brand-primary text-slate-950 rounded-2xl font-black text-lg flex items-center justify-center gap-3 hover:opacity-90 transition-all shadow-2xl shadow-brand-primary/40 active:scale-95"
              >
                Launch Dashboard
                <ArrowRight className="w-6 h-6" />
              </Link>
              <a 
                href="#features"
                className="h-16 px-10 bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-2 border-slate-100 dark:border-slate-800 rounded-2xl font-black text-lg flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
              >
                Explore Features
              </a>
            </motion.div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="py-32 px-6 bg-slate-50/50 dark:bg-slate-900/20">
          <div className="max-w-7xl mx-auto text-center mb-20">
            <h2 className="text-4xl md:text-6xl font-black text-slate-900 dark:text-white tracking-tighter mb-4 uppercase">Built for Real Business</h2>
            <p className="text-slate-500 dark:text-slate-400 font-medium max-w-lg mx-auto">Everything you need to stop manual recording and start growing your enterprise.</p>
          </div>
          <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
            <FeatureCard 
              icon={Smartphone}
              title="Mobile First"
              description="Full POS functionality on your smartphone or tablet. No expensive hardware needed."
            />
            <FeatureCard 
              icon={CreditCard}
              title="Digital Payments"
              description="Integrated support for GCash, Maya, and QR Ph. Accept payments the way your customers pay."
            />
            <FeatureCard 
              icon={BarChart3}
              title="Real-time Analytics"
              description="Get instant reports on sales trends, revenue, and inventory levels from anywhere."
            />
            <FeatureCard 
              icon={Users2}
              title="Loyalty Rewards"
              description="Automate points and discounts to keep your customers coming back for more."
            />
            <FeatureCard 
              icon={Package}
              title="Smart Inventory"
              description="Track stock levels, set low-stock alerts, and manage your catalog with ease."
            />
            <FeatureCard 
              icon={ShieldCheck}
              title="Secure Storage"
              description="Cloud-backed data protection ensures your business records are always safe and accessible."
            />
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="py-32 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-20">
              <h2 className="text-4xl md:text-6xl font-black text-gray-900 tracking-tighter mb-4">AFFORDABLE PLANS</h2>
              <p className="text-gray-500 font-medium">Choose the package that fits your current business size.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <PlanCard 
                name="Starter"
                price="₱50,000"
                features={[
                  "Mobile POS System",
                  "Basic sales recording",
                  "Cash transactions only",
                  "Up to 50 transactions / month",
                  "Suitable for micro businesses"
                ]}
              />
              <PlanCard 
                name="Standard"
                recommended
                price="₱65,000"
                features={[
                  "Expanded POS features",
                  "Limited inventory tracking",
                  "Cash & limited GCash payments",
                  "Manual loyalty/rewards system",
                  "Up to 200 transactions / month",
                  "Standard sales reports"
                ]}
              />
              <PlanCard 
                name="Premium"
                price="₱80,000"
                features={[
                  "Full-feature POS system",
                  "Multi-payment support",
                  "Full Inventory Management",
                  "Automatic Rewards Program",
                  "Unlimited transactions",
                  "Real-time Analytics & Export",
                  "Priority support"
                ]}
              />
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-32 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="bg-slate-950 dark:bg-slate-900 rounded-[64px] p-12 md:p-24 text-center relative overflow-hidden">
               <div className="absolute inset-0 bg-brand-primary opacity-5 blur-[120px] rounded-full scale-150 transform -translate-y-1/2"></div>
               <h2 className="text-4xl md:text-7xl font-black text-white tracking-tighter relative z-10 mb-8 uppercase">
                Ready to <span className="text-brand-primary italic underline decoration-wavy underline-offset-8">Upgrade</span> <br />your business?
               </h2>
               <Link 
                to="/login"
                className="inline-flex h-20 px-12 bg-white text-slate-900 rounded-3xl font-black text-xl items-center justify-center gap-3 hover:bg-slate-50 transition-all relative z-10 shadow-2xl active:scale-95 border-b-4 border-slate-200"
              >
                Get Started Now
                <ArrowRight className="w-8 h-8" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="py-20 px-6 border-t border-slate-50 dark:border-slate-900 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-brand-primary rounded-lg flex items-center justify-center">
              <span className="text-white font-black text-sm italic">I</span>
            </div>
            <span className="text-lg font-black text-slate-900 dark:text-white tracking-tighter">IntegriPOS</span>
          </div>
          <p className="text-sm font-bold text-slate-400">© 2026 NTR Group. All rights reserved.</p>
          <div className="flex gap-6">
            <a href="#" className="text-xs font-black text-slate-400 uppercase tracking-widest hover:text-brand-primary transition-colors">Privacy</a>
            <a href="#" className="text-xs font-black text-slate-400 uppercase tracking-widest hover:text-brand-primary transition-colors">Terms</a>
            <a href="#" className="text-xs font-black text-slate-400 uppercase tracking-widest hover:text-brand-primary transition-colors">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
