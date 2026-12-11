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
    <div className="flex flex-col items-center justify-center py-10 gap-3.5" role="status" aria-live="polite">
      <div className="h-12 w-12 rounded-2xl bg-[#EFEFF4] border border-[#E6E8EE] flex items-center justify-center shadow-2xs">
        <Loader2 className="h-6 w-6 text-[#2D231E] animate-spin" />
      </div>
      {text && (
        <p className="text-sm font-medium text-[#6E6C64] animate-pulse text-center max-w-xs">
          {text}
        </p>
      )}
    </div>
  );
};

export default LoadingSpinner;
