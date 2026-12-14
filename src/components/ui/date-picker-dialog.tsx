
"use client"

import * as React from "react"
import { format, parse } from "date-fns"
import { Calendar as CalendarIcon } from "lucide-react"
import { cn } from "@/lib/utils"

type DatePickerDialogProps = {
  value?: Date;
  onValueChange: (date?: Date) => void;
  trigger?: React.ReactNode;
  fromDate?: Date;
  disabled?: boolean;
  className?: string;
  showTime?: boolean;
};

/**
 * مكون مطور لاختيار التاريخ يعتمد على الإدخال الأصلي للمتصفح (Native HTML5)
 * تم تحسينه ليفتح نافذة الاختيار عند الضغط في أي مكان داخل الحقل.
 */
export function DatePickerDialog({ 
  value, 
  onValueChange, 
  fromDate, 
  disabled,
  className,
  showTime = false
}: DatePickerDialogProps) {
  
  const inputRef = React.useRef<HTMLInputElement>(null);

  // تحويل كائن التاريخ إلى صيغة نصية يفهمها حقل الإدخال (مع مراعاة التوقيت المحلي)
  const formattedValue = React.useMemo(() => {
    if (!value || isNaN(value.getTime())) return "";
    return format(value, showTime ? "yyyy-MM-dd'T'HH:mm" : "yyyy-MM-dd");
  }, [value, showTime]);

  // الصيغة المرئية للمستخدم: يوم / شهر / سنة
  const displayValue = React.useMemo(() => {
    if (!value || isNaN(value.getTime())) return "";
    return format(value, showTime ? "dd/MM/yyyy HH:mm" : "dd/MM/yyyy");
  }, [value, showTime]);

  const minDate = React.useMemo(() => {
    if (!fromDate || isNaN(fromDate.getTime())) return undefined;
    return format(fromDate, showTime ? "yyyy-MM-dd'T'HH:mm" : "yyyy-MM-dd");
  }, [fromDate, showTime]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!val) {
      onValueChange(undefined);
      return;
    }
    
    // إصلاح هام: تحويل النص القادم من المتصفح (YYYY-MM-DD) إلى كائن تاريخ بالتوقيت المحلي
    // لتجنب مشاكل الـ Timezone التي تجعل التاريخ ينقص يوماً واحداً
    if (!showTime) {
        const [year, month, day] = val.split('-').map(Number);
        const localDate = new Date(year, month - 1, day);
        onValueChange(localDate);
    } else {
        onValueChange(new Date(val));
    }
  };

  const handleContainerClick = () => {
    if (disabled || !inputRef.current) return;
    try {
      inputRef.current.showPicker?.();
    } catch {
      inputRef.current.focus();
    }
  };

  return (
    <div
      onClick={handleContainerClick}
      className={cn(
        "relative w-full group",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        className
      )}
    >
      <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground group-focus-within:text-primary transition-colors z-10">
        <CalendarIcon className="h-4 w-4" />
      </div>
      <div
        dir="ltr"
        className={cn(
          "flex h-10 w-full items-center justify-end rounded-md border border-input bg-background pr-10 pl-3 py-2 text-sm font-mono ring-offset-background select-none",
          !displayValue && "text-muted-foreground font-sans",
          "group-focus-within:ring-2 group-focus-within:ring-ring group-focus-within:ring-offset-2"
        )}
      >
        {displayValue || "يوم / شهر / سنة"}
      </div>
      <input
        ref={inputRef}
        type={showTime ? "datetime-local" : "date"}
        value={formattedValue}
        min={minDate}
        onChange={handleChange}
        disabled={disabled}
        className={cn(
          "absolute inset-0 h-full w-full opacity-0 cursor-pointer",
          "[&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:cursor-pointer",
          disabled && "cursor-not-allowed"
        )}
      />
    </div>
  )
}
