
'use client';

import { PageHeader } from '@/components/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Product, Order, Branch } from '@/lib/definitions';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Repeat, Filter } from 'lucide-react';
import Link from 'next/link';
import { useRtdbList } from '@/hooks/use-rtdb';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { AppLayout } from '@/components/app-layout';
import { useState, useMemo } from 'react';
import { DatePickerDialog } from '@/components/ui/date-picker-dialog';
import { subDays, startOfDay, endOfDay } from 'date-fns';
import { Label } from '@/components/ui/label';

type ProductCount = {
  productId: string;
  name: string;
  size: string;
  productCode: string;
  count: number;
};

const getTopRentedProducts = (products: Product[], orders: Order[], fromDate?: Date, toDate?: Date, branchId?: string): ProductCount[] => {
  const rentalCounts = new Map<string, number>();

  const start = fromDate ? startOfDay(fromDate) : null;
  const end = toDate ? endOfDay(toDate) : null;

  const filteredOrders = orders.filter(order => {
    if (order.status === 'Cancelled') return false;
    if (branchId && branchId !== 'all' && order.branchId !== branchId) return false;
    const orderDate = new Date(order.orderDate);
    const isRental = order.transactionType === 'Rental';
    const dateMatch = (!start || orderDate >= start) && (!end || orderDate <= end);
    return isRental && dateMatch;
  });

  filteredOrders.forEach(order => {
    order.items.forEach(item => {
      rentalCounts.set(item.productId, (rentalCounts.get(item.productId) || 0) + item.quantity);
    });
  });

  return Array.from(rentalCounts.entries())
    .map(([productId, count]) => {
      const product = products.find(p => p.id === productId);
      return {
        productId,
        name: product?.name || 'منتج محذوف',
        size: product?.size || '-',
        productCode: product?.productCode || '-',
        count,
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
};

function TopRentedProductsPageContent() {
    const [fromDate, setFromDate] = useState<Date | undefined>(subDays(new Date(), 30));
    const [toDate, setToDate] = useState<Date | undefined>(new Date());
    const [selectedBranch, setSelectedBranch] = useState<string>('all');
    
    const { data: products, isLoading: loadingProducts } = useRtdbList<Product>('products');
    const { data: orders, isLoading: loadingOrders } = useRtdbList<Order>('daily-entries');
    const { data: branches, isLoading: loadingBranches } = useRtdbList<Branch>('branches');
    const isLoading = loadingProducts || loadingOrders || loadingBranches;

    const topProducts = useMemo(() => {
        if (isLoading) return [];
        return getTopRentedProducts(products, orders, fromDate, toDate, selectedBranch);
    }, [products, orders, isLoading, fromDate, toDate, selectedBranch]);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="تقرير الأصناف الأكثر إيجارًا" showBackButton />

      <Card>
        <CardHeader>
            <div className="flex items-center gap-2">
                <Filter className="h-5 w-5"/>
                <CardTitle>فلترة البيانات</CardTitle>
            </div>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-2">
                <Label>الفرع</Label>
                <Select value={selectedBranch} onValueChange={setSelectedBranch} disabled={loadingBranches}>
                    <SelectTrigger><SelectValue placeholder="كل الفروع" /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">كل الفروع</SelectItem>
                        {branches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                    </SelectContent>
                </Select>
            </div>
            <div className="flex flex-col gap-2">
                <Label>من تاريخ</Label>
                 <DatePickerDialog
                    value={fromDate}
                    onValueChange={setFromDate}
                 />
            </div>
             <div className="flex flex-col gap-2">
                <Label>إلى تاريخ</Label>
                 <DatePickerDialog
                    value={toDate}
                    onValueChange={setToDate}
                    fromDate={fromDate}
                 />
            </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Repeat className="h-5 w-5 text-primary" />
            <CardTitle>الأصناف الأكثر إيجارًا</CardTitle>
          </div>
          <CardDescription>
            قائمة بالمنتجات مرتبة تنازليًا حسب عدد مرات الإيجار في الفترة المحددة.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Mobile Cards */}
          <div className="grid gap-3 md:hidden">
            {isLoading && [...Array(5)].map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-lg" />)}
            {!isLoading && topProducts.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">لم يتم تسجيل أي إيجارات في هذه الفترة.</p>
            )}
            {!isLoading && topProducts.map((product) => (
              <Card key={product.productId}>
                <CardContent className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/products/${product.productId}`} className="font-medium text-sm hover:underline block truncate">
                      {product.name} - {product.size}
                    </Link>
                    <span className="text-xs font-mono text-muted-foreground">{product.productCode}</span>
                  </div>
                  <Badge className="font-mono font-bold text-sm shrink-0">{product.count}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
           <Table>
            <TableHeader>
              <TableRow>
                <TableHead>المنتج</TableHead>
                <TableHead className="text-center">كود المنتج</TableHead>
                <TableHead className="text-center">عدد مرات الإيجار</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && [...Array(5)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-5 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-24 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16 mx-auto" /></TableCell>
                </TableRow>
              ))}
              {!isLoading && topProducts.map((product) => (
                <TableRow key={product.productId}>
                  <TableCell>
                    <Link href={`/products/${product.productId}`} className="font-medium hover:underline">
                        {product.name} - {product.size}
                    </Link>
                  </TableCell>
                  <TableCell className="text-center font-mono">{product.productCode}</TableCell>
                  <TableCell className="text-center font-mono font-bold text-lg text-primary">{product.count}</TableCell>
                </TableRow>
              ))}
               {!isLoading && topProducts.length === 0 && (
                <TableRow>
                    <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
                        لم يتم تسجيل أي إيجارات في هذه الفترة.
                    </TableCell>
                </TableRow>
               )}
            </TableBody>
          </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}


export default function TopRentedProductsPage() {
    return (
        <AppLayout>
            <TopRentedProductsPageContent />
        </AppLayout>
    )
}
