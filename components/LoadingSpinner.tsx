// components/LoadingSpinner.tsx
import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  label?: string;
  message?: string;
}

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ label, message }) => {
  const text = label || message;
  return (
    <div className="flex flex-col items-center justify-center py-8 gap-3" role="status" aria-live="polite">
      <div className="relative flex items-center justify-center">
        <div className="h-12 w-12 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center">
          <Loader2 className="h-6 w-6 text-emerald-600 animate-spin" />
        </div>
      </div>
      {text && (
        <p className="text-sm font-medium text-slate-600 animate-pulse text-center">{text}</p>
      )}
    </div>
  );
};

export default LoadingSpinner;
