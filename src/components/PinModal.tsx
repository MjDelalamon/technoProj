import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lock, X, CheckCircle2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { useAuth } from '../App';

interface PinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: () => void;
  actionTitle: string;
}

export default function PinModal({ isOpen, onClose, onVerified, actionTitle }: PinModalProps) {
  const { profile } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleVerify = () => {
    if (pin === profile?.pin) {
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setPin('');
        onVerified();
      }, 1000);
    } else {
      setError(true);
      setTimeout(() => setError(false), 1000);
      setPin('');
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 1 }} 
          exit={{ opacity: 0 }} 
          className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" 
          onClick={onClose} 
        />
        <motion.div 
          initial={{ scale: 0.9, opacity: 0, y: 20 }} 
          animate={{ scale: 1, opacity: 1, y: 0 }} 
          exit={{ scale: 0.9, opacity: 0, y: 20 }} 
          className="bg-white w-full max-w-sm rounded-[40px] shadow-3xl relative z-10 p-10 text-center"
        >
          <div className="flex justify-center mb-6">
            <div className={cn(
              "w-20 h-20 rounded-3xl flex items-center justify-center transition-all duration-500",
              success ? "bg-green-100 text-green-600 rotate-0" : 
              error ? "bg-red-100 text-red-600 animate-shake" : 
              "bg-indigo-50 text-indigo-600"
            )}>
              {success ? <CheckCircle2 className="w-10 h-10" /> : <Lock className="w-10 h-10" />}
            </div>
          </div>

          <h2 className="text-2xl font-black text-slate-900 mb-2">PIN Required</h2>
          <p className="text-slate-500 font-bold mb-8 text-sm px-4 leading-relaxed">
            Please enter your PIN to authorize: <br/>
            <span className="text-indigo-600 uppercase tracking-widest text-[10px] font-black">{actionTitle}</span>
          </p>

          <div className="space-y-6">
            <div className="flex justify-center gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div 
                  key={i}
                  className={cn(
                    "w-3 h-3 rounded-full transition-all duration-200",
                    pin.length > i ? "bg-indigo-600 scale-125" : "bg-slate-100"
                  )}
                />
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 'empty', 0, 'delete'].map((btn, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={success}
                  onClick={() => {
                    if (btn === 'delete') setPin(p => p.slice(0, -1));
                    else if (btn !== 'empty') setPin(p => (p.length < 4 ? p + btn : p));
                  }}
                  className={cn(
                    "h-16 rounded-2xl font-black text-xl flex items-center justify-center transition-all",
                    btn === 'empty' ? "invisible" : "bg-slate-50 hover:bg-slate-100 active:scale-95 text-slate-900"
                  )}
                >
                  {btn === 'delete' ? <X className="w-6 h-6" /> : btn}
                </button>
              ))}
            </div>

            <button
              onClick={handleVerify}
              disabled={pin.length < 4 || success}
              className={cn(
                "w-full h-16 rounded-3xl font-black text-lg transition-all shadow-xl active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3",
                success ? "bg-green-600 text-white shadow-green-500/20" : "bg-indigo-600 text-white shadow-indigo-500/20"
              )}
            >
              {success ? "Authorized" : "Verify PIN"}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
