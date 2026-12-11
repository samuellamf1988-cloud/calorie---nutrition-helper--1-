// components/NumberSpinnerInput.tsx
import React, { useCallback, useState, useEffect } from 'react';
import { Minus, Plus } from 'lucide-react';

interface NumberSpinnerInputProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  ariaLabel?: string;
  className?: string;
}

const NumberSpinnerInput: React.FC<NumberSpinnerInputProps> = ({
  id,
  label,
  value,
  onChange,
  min = 0,
  max = Infinity,
  step = 1,
  unit,
  ariaLabel,
  className = '',
}) => {
  const isDecimal = step < 1;
  const formatNum = useCallback(
    (num: number) => (isDecimal ? Number(num.toFixed(1)).toString() : Math.round(num).toString()),
    [isDecimal],
  );

  const [displayValue, setDisplayValue] = useState<string>(formatNum(value));

  useEffect(() => {
    const parsed = parseFloat(displayValue);
    if (isNaN(parsed) || Math.abs(parsed - value) > 0.001) {
      setDisplayValue(formatNum(value));
    }
  }, [value, formatNum]);

  const commitValue = useCallback(
    (raw: string) => {
      const parsed = isDecimal ? parseFloat(raw) : parseInt(raw, 10);
      const safe = isNaN(parsed) ? min : Math.max(min, Math.min(max, parsed));
      const normalized = isDecimal ? Math.round(safe * 10) / 10 : Math.round(safe);
      onChange(normalized);
      setDisplayValue(formatNum(normalized));
    },
    [isDecimal, min, max, onChange, formatNum],
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const next = e.target.value;
      setDisplayValue(next);
      const parsed = isDecimal ? parseFloat(next) : parseInt(next, 10);
      if (!isNaN(parsed) && parsed >= min && parsed <= max) {
        const normalized = isDecimal ? Math.round(parsed * 10) / 10 : Math.round(parsed);
        onChange(normalized);
      }
    },
    [isDecimal, min, max, onChange],
  );

  const handleBlur = useCallback(() => {
    commitValue(displayValue);
  }, [commitValue, displayValue]);

  const handleIncrement = useCallback(() => {
    const next = Math.min(max, Number((value + step).toFixed(2)));
    onChange(next);
    setDisplayValue(formatNum(next));
  }, [value, max, step, onChange, formatNum]);

  const handleDecrement = useCallback(() => {
    const next = Math.max(min, Number((value - step).toFixed(2)));
    onChange(next);
    setDisplayValue(formatNum(next));
  }, [value, min, step, onChange, formatNum]);

  return (
    <div className={`flex flex-col ${className}`}>
      <label htmlFor={id} className="block text-[#4B504B] text-xs font-bold uppercase tracking-wider mb-1.5">
        {label}
      </label>
      <div className="flex items-center bg-[#F7F8FA] border border-[#E6E8EE] rounded-2xl overflow-hidden focus-within:bg-[#FDFBF7] focus-within:border-[#E06D44] focus-within:ring-2 focus-within:ring-[#17342A]/12 transition">
        <button
          type="button"
          onClick={handleDecrement}
          disabled={value <= min}
          className="px-3 py-2.5 text-[#595B55] hover:bg-[#EAE3D5] disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
          aria-label={`Decrease ${label}`}
        >
          <Minus className="h-4 w-4" />
        </button>
        <div className="flex-1 flex items-center justify-center gap-1 px-2">
          <input
            type="text"
            inputMode={isDecimal ? 'decimal' : 'numeric'}
            id={id}
            className="w-full text-center py-2 text-[#2D231E] font-editorial font-bold text-lg bg-transparent focus:outline-none"
            value={displayValue}
            onChange={handleInputChange}
            onBlur={handleBlur}
            required
            aria-label={ariaLabel || label}
          />
          {unit && <span className="text-xs font-semibold text-[#8D897F] pr-1">{unit}</span>}
        </div>
        <button
          type="button"
          onClick={handleIncrement}
          disabled={value >= max}
          className="px-3 py-2.5 text-[#595B55] hover:bg-[#EAE3D5] disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer"
          aria-label={`Increase ${label}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default NumberSpinnerInput;
