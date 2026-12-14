'use client';

import React, { useState, useMemo } from 'react';
import { PageHeader } from '@/components/page-header';
import { AppLayout, AuthGuard } from '@/components/app-layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Filter, AlertTriangle, UserCheck, Eye, ShieldAlert, Undo2 } from 'lucide-react';
import { useRtdbList } from '@/hooks/use-rtdb';
import type { Order, Branch } from '@/lib/definitions';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { DatePickerDialog } from '@/components/ui/date-picker-dialog';
import { Label } from '@/components/ui/label';
import { startOfDay, endOfDay, format } from 'date-fns';
import { OrderDetailsDialog } from '@/components/order-details-dialog';
import { cn } from '@/lib/utils';

function formatDate(dateString?: string) {
  if (!dateString) return '-';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '-';
  return format(d, 'dd/MM/yyyy');
}

function getReturnEmployee(order: Order): string {
  if (order.returnedToEmployeeName) return order.returnedToEmployeeName;
  if (order.notes) {
    const match = order.notes.match(/\[استلام مرتجع\][^\n]*?بواسطة\s+([^\n:]+)/);
    if (match?.[1]) return match[1].trim();
  }
  return '-';
}

function getReturnDateDisplay(order: Order): string {
  if (order.returnedAt) return formatDate(order.returnedAt);
  if (order.notes) {
    const match = order.notes.match(/\[استلام مرتجع\]\s*\[([^\]]+)\]/);
    if (match?.[1]) return match[1].trim();
  }
  if (order.status === 'Returned' && order.updatedAt) {
    return formatDate(order.updatedAt);
  }
  return '-';
}

function getReturnDateObj(order: Order): Date | null {
  if (order.returnedAt) {
    const d = new Date(order.returnedAt);
    if (!isNaN(d.getTime())) return d;
  }
  if (order.notes) {
    const match = order.notes.match(/\[استلام مرتجع\]\s*\[(\d{2})\/(\d{2})\/(\d{4})/);
    if (match) {
      const d = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
      if (!isNaN(d.getTime())) return d;
    }
  }
  if (order.status === 'Returned' && order.updatedAt) {
    const d = new Date(order.updatedAt);
    if (!isNaN(d.getTime())) return d;
  }
  return null;
}

function ReturnedWithoutDeliveryPageContent() {
  const [fromDate, setFromDate] = useState<Date | undefined>(undefined);
  const [toDate, setToDate] = useState<Date | undefined>(undefined);
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'unpaid' | 'paid'>('all');
  const [timingFilter, setTimingFilter] = useState<'all' | 'before_delivery' | 'after_delivery' | 'on_delivery'>('all');

  const { data: orders, isLoading: isLoadingOrders } = useRtdbList<Order>('daily-entries');
  const { data: branches, isLoading: isLoadingBranches } = useRtdbList<Branch>('branches');

  const isLoading = isLoadingOrders || isLoadingBranches;

  const flaggedOrders = useMemo(() => {
    if (isLoading) return [];

    const start = fromDate ? startOfDay(fromDate) : null;
    const end = toDate ? endOfDay(toDate) : null;

    return orders
      .filter((order) => {
        if (order.status === 'Cancelled') return false;

        const hasReturn =
          order.status === 'Returned' ||
          order.returnStatus === 'fully_returned' ||
          order.returnStatus === 'partially_returned' ||
          !!order.returnedAt;

        const wasDelivered =
          !!order.deliveredAt ||
          !!order.deliveryEmployeeId ||
          order.status === 'Delivered to Customer';

        if (!hasReturn || wasDelivered) return false;
        if (selectedBranch !== 'all' && order.branchId !== selectedBranch) return false;

        // فلتر حالة التحصيل (مبلغ غير محصل)
        const remaining = Number(order.remainingAmount) || 0;
        if (paymentFilter === 'unpaid' && remaining <= 0) return false;
        if (paymentFilter === 'paid' && remaining > 0) return false;

        // فلتر توقيت الإرجاع مقارنة بتاريخ التسليم المفترض
        if (timingFilter !== 'all') {
          const retDate = getReturnDateObj(order);
          const delivDate = order.deliveryDate ? new Date(order.deliveryDate) : null;
          if (!retDate || !delivDate || isNaN(delivDate.getTime())) return false;

          const retDay = startOfDay(retDate).getTime();
          const delivDay = startOfDay(delivDate).getTime();

          if (timingFilter === 'before_delivery' && !(retDay < delivDay)) return false;
          if (timingFilter === 'after_delivery' && !(retDay > delivDay)) return false;
          if (timingFilter === 'on_delivery' && retDay !== delivDay) return false;
        }

        const refDate = new Date(order.returnedAt || order.orderDate);
        const dateMatch = (!start || refDate >= start) && (!end || refDate <= end);
        return dateMatch;
      })
      .sort((a, b) => {
        const dateA = new Date(a.returnedAt || a.orderDate).getTime();
        const dateB = new Date(b.returnedAt || b.orderDate).getTime();
        return dateB - dateA;
      });
  }, [orders, isLoading, fromDate, toDate, selectedBranch, paymentFilter, timingFilter]);

  const stats = useMemo(() => {
    const totalAmount = flaggedOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const totalRemaining = flaggedOrders.reduce((sum, o) => sum + (Number(o.remainingAmount) || 0), 0);
    return { count: flaggedOrders.length, totalAmount, totalRemaining };
  }, [flaggedOrders]);

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <PageHeader title="تقرير مرتجعات بدون تسليم" showBackButton />

      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Filter className="h-5 w-5" />
              <CardTitle className="text-lg">فلترة البيانات</CardTitle>
            </div>
            <CardDescription className="mt-1">
              عرض الطلبات التي تم تسجيل مرتجع لها دون وجود سجل تسليم للعميل.
            </CardDescription>
          </div>
          {(fromDate || toDate || selectedBranch !== 'all' || paymentFilter !== 'all' || timingFilter !== 'all') && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFromDate(undefined);
                setToDate(undefined);
                setSelectedBranch('all');
                setPaymentFilter('all');
                setTimingFilter('all');
              }}
              className="text-xs"
            >
              إعادة تعيين
            </Button>
          )}
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="flex flex-col gap-2">
            <Label>الفرع</Label>
            <Select value={selectedBranch} onValueChange={setSelectedBranch} disabled={isLoadingBranches}>
              <SelectTrigger>
                <SelectValue placeholder="كل الفروع" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الفروع</SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label>حالة التحصيل</Label>
            <Select value={paymentFilter} onValueChange={(v: any) => setPaymentFilter(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">الكل</SelectItem>
                <SelectItem value="unpaid">فواتير عليها مبلغ غير محصل</SelectItem>
                <SelectItem value="paid">فواتير مسددة بالكامل</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label>توقيت الإرجاع للتسليم</Label>
            <Select value={timingFilter} onValueChange={(v: any) => setTimingFilter(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">الكل</SelectItem>
                <SelectItem value="before_delivery">تم إرجاعها قبل تاريخ التسليم</SelectItem>
                <SelectItem value="after_delivery">تم إرجاعها بعد تاريخ التسليم</SelectItem>
                <SelectItem value="on_delivery">تم إرجاعها في نفس يوم التسليم</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label>من تاريخ المرتجع (اختياري)</Label>
            <DatePickerDialog value={fromDate} onValueChange={setFromDate} />
          </div>
          <div className="flex flex-col gap-2">
            <Label>إلى تاريخ المرتجع (اختياري)</Label>
            <DatePickerDialog value={toDate} onValueChange={setToDate} fromDate={fromDate} />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="bg-amber-500/5 border-amber-500/20 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              عدد الطلبات المرصودة
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-amber-600">
              {isLoading ? <Skeleton className="h-8 w-20" /> : `${stats.count} طلب`}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-muted/40 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Undo2 className="h-4 w-4 text-[#CD5C5C]" />
              إجمالي قيمة العقود
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-[#CD5C5C]">
              {isLoading ? <Skeleton className="h-8 w-28" /> : `${Math.round(stats.totalAmount).toLocaleString()} ج.م`}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-muted/40 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#CD5C5C]" />
              المبالغ المتبقية غير المحصلة
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-[#CD5C5C]">
              {isLoading ? <Skeleton className="h-8 w-28" /> : `${Math.round(stats.totalRemaining).toLocaleString()} ج.م`}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Mobile Cards */}
      <div className="grid gap-3 md:hidden">
        {!isLoading && flaggedOrders.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              لا توجد طلبات تم إرجاعها بدون تسليم.
            </CardContent>
          </Card>
        )}
        {flaggedOrders.map((order) => (
          <Card key={order.id} className="border-amber-500/30">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="font-mono text-base text-primary">{order.orderCode}</CardTitle>
                <Badge
                  variant="outline"
                  className={cn(
                    'text-[10px]',
                    order.returnStatus === 'partially_returned'
                      ? 'bg-amber-100 text-amber-800 border-amber-300'
                      : 'bg-rose-100 text-rose-800 border-rose-300'
                  )}
                >
                  {order.returnStatus === 'partially_returned' ? 'إرجاع جزئي' : 'إرجاع كلي'}
                </Badge>
              </div>
              <CardDescription className="font-medium text-foreground">{order.customerName}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">الفرع:</span>
                <span>{order.branchName || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">تاريخ الطلب:</span>
                <span className="font-mono">{formatDate(order.orderDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">تاريخ التسليم المفترض:</span>
                <span className="font-mono">{formatDate(order.deliveryDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">تاريخ الإرجاع الفعلي:</span>
                <span className="font-mono">{getReturnDateDisplay(order)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">الموظف القائم بالإرجاع:</span>
                <span>{getReturnEmployee(order)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t">
                <span className="text-muted-foreground">المتبقي:</span>
                <span className={cn('font-mono font-bold', (order.remainingAmount || 0) > 0 ? 'text-[#CD5C5C]' : 'text-green-600')}>
                  {Math.round(order.remainingAmount || 0).toLocaleString()} ج.م
                </span>
              </div>
            </CardContent>
            <CardFooter className="pt-0">
              <OrderDetailsDialog orderId={order.id} order={order}>
                <Button variant="outline" size="sm" className="w-full gap-1.5">
                  <Eye className="h-4 w-4" /> عرض الطلب
                </Button>
              </OrderDetailsDialog>
            </CardFooter>
          </Card>
        ))}
      </div>

      {/* Desktop Table */}
      <Card className="hidden md:block">
        <CardHeader>
          <CardTitle>سجل الطلبات المرتجعة بدون تسليم</CardTitle>
          <CardDescription>
            طلبات إيجار سُجل لها استلام مرتجع رغم عدم وجود حركة تسليم مسجلة (بدون تاريخ تسليم أو موظف تسليم).
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:p-6 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-center">كود الطلب</TableHead>
                <TableHead className="text-right">العميل</TableHead>
                <TableHead className="text-center">الفرع</TableHead>
                <TableHead className="text-center">تاريخ الطلب</TableHead>
                <TableHead className="text-center">تاريخ التسليم المفترض</TableHead>
                <TableHead className="text-center">تاريخ الإرجاع الفعلي</TableHead>
                <TableHead className="text-center">الموظف القائم بالإرجاع</TableHead>
                <TableHead className="text-center">نوع الإرجاع</TableHead>
                <TableHead className="text-center">المتبقي</TableHead>
                <TableHead className="text-center">عرض</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(5)].map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={10}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : flaggedOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="h-24 text-center text-muted-foreground">
                    لا توجد طلبات تم إرجاعها بدون تسليم.
                  </TableCell>
                </TableRow>
              ) : (
                flaggedOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="text-center font-mono font-bold text-primary">{order.orderCode}</TableCell>
                    <TableCell className="text-right font-medium">{order.customerName}</TableCell>
                    <TableCell className="text-center text-xs">{order.branchName || '-'}</TableCell>
                    <TableCell className="text-center text-xs font-mono">{formatDate(order.orderDate)}</TableCell>
                    <TableCell className="text-center text-xs font-mono">{formatDate(order.deliveryDate)}</TableCell>
                    <TableCell className="text-center text-xs font-mono">{getReturnDateDisplay(order)}</TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <UserCheck className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs">{getReturnEmployee(order)}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      {order.returnStatus === 'partially_returned' ? (
                        <Badge className="bg-amber-100 text-amber-800 border-amber-300">إرجاع جزئي</Badge>
                      ) : (
                        <Badge variant="outline" className="bg-rose-100 text-rose-800 border-rose-300">إرجاع كلي</Badge>
                      )}
                    </TableCell>
                    <TableCell className={cn('text-center font-mono font-bold', (order.remainingAmount || 0) > 0 ? 'text-[#CD5C5C]' : 'text-green-600')}>
                      {Math.round(order.remainingAmount || 0).toLocaleString()} ج.م
                    </TableCell>
                    <TableCell className="text-center">
                      <OrderDetailsDialog orderId={order.id} order={order}>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </OrderDetailsDialog>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ReturnedWithoutDeliveryPage() {
  return (
    <AppLayout>
      <AuthGuard>
        <ReturnedWithoutDeliveryPageContent />
      </AuthGuard>
    </AppLayout>
  );
}
