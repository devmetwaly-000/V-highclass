import { format } from 'date-fns';

/**
 * تنسيق سطر سجل حركة على الطلب بالتاريخ والوقت واسم الموظف لإضافته في ملاحظات الطلب
 */
export function appendOrderLog(
  existingNotes: string | null | undefined,
  actionTitle: string,
  userName: string | undefined,
  details: string
): string {
  const timestamp = format(new Date(), 'dd/MM/yyyy hh:mm a');
  const actor = userName || 'النظام';
  const entry = `[${actionTitle}] [${timestamp}] بواسطة ${actor}: ${details}`;
  const base = (existingNotes || '').trim();
  return base ? `${base}\n${entry}` : entry;
}

export function getStatusActionMeta(
  newStatus: string,
  deliveryEmployeeName?: string
): { title: string; details: string } {
  switch (newStatus) {
    case 'Ready for Pickup':
      return {
        title: 'تجهيز طلب',
        details: 'تم تجهيز الطلب وأصبح جاهزاً للتسليم.',
      };
    case 'Returned from Tailor':
      return {
        title: 'تحويل للخياط',
        details: 'تم تحويل الطلب إلى الخياط للتعديل.',
      };
    case 'Pending':
      return {
        title: 'إرجاع لقيد الانتظار',
        details: 'تمت إعادة الطلب إلى حالة قيد الانتظار.',
      };
    case 'Delivered to Customer':
      return {
        title: 'تسليم طلب',
        details: deliveryEmployeeName
          ? `تم تسليم الطلب للعميل بواسطة موظف التسليم: ${deliveryEmployeeName}.`
          : 'تم تسليم الطلب للعميل.',
      };
    default:
      return {
        title: 'تحديث حالة',
        details: `تم تغيير حالة الطلب إلى (${newStatus}).`,
      };
  }
}
