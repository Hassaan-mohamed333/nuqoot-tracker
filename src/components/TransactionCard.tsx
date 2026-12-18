import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Pencil,
  Trash2,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Amount } from '@/components/ui/Amount';
import { Icon } from '@/components/ui/Icon';
import { palette } from '@/lib/palette';
import type { Transaction } from '@/types';
import { formatDate } from '@/utils/ledger';

interface TransactionCardProps {
  transaction: Transaction;
  /** اسم جهة الاتصال، يُعرض في الشاشات العامة فقط. */
  contactName?: string;
  /** عنوان المناسبة المرتبطة إن وُجدت. */
  eventTitle?: string | null;
  /** يُظهر زرّ التعديل. غيابه يعني بطاقة للعرض فقط. */
  onEdit?: () => void;
  /** يُظهر زرّ الحذف. التأكيد مسؤولية المستدعي لا البطاقة. */
  onDelete?: () => void;
  /** صفّ داخل `Paper ruled`: بلا إطار ولا خلفية خاصّة به. */
  row?: boolean;
}

/**
 * بطاقة حركة واحدة.
 * IN (نقوط استلمتها) بالأحمر لأنها تُنشئ واجباً عليّ،
 * OUT (نقوط دفعتها) بالأخضر لأنها تُنشئ حقاً لي.
 */
export function TransactionCard({
  transaction,
  contactName,
  eventTitle,
  onEdit,
  onDelete,
  row = false,
}: TransactionCardProps) {
  const isIncoming = transaction.direction === 'IN';
  const DirectionIcon = isIncoming ? ArrowDownLeft : ArrowUpRight;
  const chipBg = isIncoming ? 'bg-debit/10' : 'bg-cover/15';
  // دلالي لا جمالي: الوارد يزيد ما عليّ (أحمر)، والصادر يزيد ما لي (أخضر).
  const iconColor = isIncoming ? palette.debit : palette.credit;

  return (
    <View
      className={row ? 'p-3' : 'mb-2 rounded-none border border-rule-strong bg-card p-3'}>
    <View className={`gap-3 items-center ${row ? 'flex-row' : 'flex-row-reverse'}`}>
      {row ? (
        <View className="h-8 w-8 items-center justify-center">
          <Icon as={DirectionIcon} size={20} tone={isIncoming ? 'debit' : 'credit'} />
        </View>
      ) : (
        <View className={`h-10 w-10 items-center justify-center rounded-full ${chipBg}`}>
          <DirectionIcon size={20} color={iconColor} />
        </View>
      )}

      <View className="min-w-0 flex-1">
        {/* سطر واحد بقطع: اسمٌ من أربع كلمات كان يمدّ البطاقة إلى أربعة
            أسطر ويدفع ما تحته خارج الشاشة. */}
        <Text
          numberOfLines={1}
          className="text-right text-body font-sans-semibold text-ink">
          {contactName ?? (isIncoming ? 'نقوط واردة' : 'نقوط صادرة')}
        </Text>
        <Text numberOfLines={1} className="text-right text-caption text-ink-soft">
          {formatDate(transaction.occurred_at)}
          {transaction.note ? ` · ${transaction.note}` : ''}
          {row && eventTitle ? ` · ${eventTitle}` : ''}
        </Text>
        {!row && eventTitle ? (
          <View className="gap-1 mt-1 flex-row-reverse items-center">
            <CalendarDays size={12} color={palette.inkSoft} />
            <Text numberOfLines={1} className="text-right text-xs text-ink-soft">
              {eventTitle}
            </Text>
          </View>
        ) : null}
      </View>

      <View className="items-start">
        <Amount
          value={isIncoming ? -transaction.amount : transaction.amount}
          currency={transaction.currency}
          tone={isIncoming ? 'debit' : 'ink'}
          showSign
        />
        <Text className="text-[11px] text-ink-faint">
          {isIncoming ? 'استلمت' : 'دفعت'}
        </Text>
      </View>

    </View>

      {onEdit || onDelete ? (
        <View
          className={`gap-2 mt-1 items-center justify-end ${row ? 'flex-row' : 'flex-row-reverse'}`}>
          {onEdit ? (
            <Pressable
              onPress={onEdit}
              accessibilityRole="button"
              accessibilityLabel="تعديل الحركة"
              hitSlop={8}
              className="gap-2 h-8 flex-row-reverse items-center rounded-[8px] bg-recess px-3">
              <Pencil size={14} color={palette.inkSoft} />
              <Text className="text-caption font-sans-semibold text-ink-soft">تعديل</Text>
            </Pressable>
          ) : null}
          {onDelete ? (
            <Pressable
              onPress={onDelete}
              accessibilityRole="button"
              accessibilityLabel="حذف الحركة"
              hitSlop={8}
              className="gap-2 h-8 flex-row-reverse items-center rounded-[8px] bg-debit/10 px-3">
              <Trash2 size={14} color={palette.debit} />
              <Text className="text-caption font-sans-semibold text-debit">أرشفة</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
