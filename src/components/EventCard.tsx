import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Amount } from '@/components/ui/Amount';
import { Paper } from '@/components/ui/Paper';
import { Stamp } from '@/components/ui/Stamp';
import type { Event, EventType } from '@/types';
import { formatDate, isUpcoming } from '@/utils/ledger';

interface EventCardProps {
  event: Event;
  hostName?: string | null;
  /** إجمالي ما دُفع في هذه المناسبة. */
  totalPaid?: number;
  /** سطر يشرح ما في الرقم، تحت المبلغ في البطاقة. */
  totalCaption?: string;
  currency?: string;
  onPress?: () => void;
  /** صفّ داخل `Paper ruled`: أيقونة وسطران، بلا صندوق تاريخ ولا إطار. */
  row?: boolean;
  /** يرسم التاريخ في شيب `cover`: لأقرب مناسبة واحدة فقط، تمرّره شاشة المناسبات. */
  accentDate?: boolean;
}

const EVENT_LABELS: Record<EventType, string> = {
  wedding: 'فرح',
  engagement: 'خطوبة',
  newborn: 'مولود',
  graduation: 'تخرج',
  funeral: 'عزاء',
  other: 'مناسبة',
};

/** تاريخ المناسبة في شيب `cover`: العلامة الوحيدة في الشاشة التي تمرّره. */
function DateChip({ date }: { date: string }) {
  return (
    <View className="shrink-0 rounded-field border border-cover-deep bg-cover px-2">
      <Text className="text-caption font-sans-semibold text-cover-fg">
        {formatDate(date)}
      </Text>
    </View>
  );
}

/**
 * بطاقة مناسبة: الاسم، وشيب النوع مع سطر التاريخ والمكان، وعلى الشمال المبلغ وختم الحالة.
 *
 * الاسم والسطر مقطوعان بسطر واحد، فارتفاع البطاقات واحد مهما طال النصّ.
 */
export function EventCard({
  event,
  hostName,
  totalPaid,
  totalCaption,
  currency = 'EGP',
  onPress,
  row = false,
  accentDate = false,
}: EventCardProps) {
  const upcoming = isUpcoming(event.event_date);

  if (row) {
    const details = [
      accentDate ? null : formatDate(event.event_date),
      EVENT_LABELS[event.event_type],
      event.location,
      hostName,
    ]
      .filter(Boolean)
      .join(' · ');

    return (
      <Pressable
        onPress={onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={`${event.title}، ${EVENT_LABELS[event.event_type]}، ${formatDate(event.event_date)}`}
        className="gap-3 flex-row items-center p-3">
        {accentDate ? <DateChip date={event.event_date} /> : null}
        <View className="min-w-0 flex-1">
          <Text
            numberOfLines={1}
            className="text-right text-body font-sans-semibold text-ink">
            {event.title}
          </Text>
          <Text numberOfLines={1} className="text-right text-caption text-ink-soft">
            {details}
          </Text>
        </View>
        {typeof totalPaid === 'number' && totalPaid > 0 ? (
          <Amount value={totalPaid} currency={currency} />
        ) : null}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${event.title}، ${EVENT_LABELS[event.event_type]}، ${formatDate(event.event_date)}`}
      className="mb-2">
      <Paper>
        <View className="min-h-[72px] flex-row items-center gap-3 p-3">
          <View className="min-w-0 flex-1">
            <Text
              numberOfLines={1}
              className="text-right text-subtitle font-sans-semibold text-ink">
              {event.title}
            </Text>
            <View className="flex-row items-center gap-2">
              <View className="shrink-0 rounded-field border border-rule-strong bg-recess px-2">
                <Text className="text-caption text-ink-soft">
                  {EVENT_LABELS[event.event_type]}
                </Text>
              </View>
              {accentDate ? <DateChip date={event.event_date} /> : null}
              <Text
                numberOfLines={1}
                className="min-w-0 flex-1 text-right text-caption text-ink-faint">
                {[accentDate ? null : formatDate(event.event_date), event.location]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          </View>

          <View className="shrink-0 items-end gap-1">
            {typeof totalPaid === 'number' && totalPaid > 0 ? (
              <Amount value={totalPaid} currency={currency} />
            ) : null}
            {totalCaption && typeof totalPaid === 'number' && totalPaid > 0 ? (
              <Text numberOfLines={1} className="text-caption text-ink-faint">
                {totalCaption}
              </Text>
            ) : null}
            <Stamp label={upcoming ? 'قادمة' : 'سابقة'} />
          </View>
        </View>
      </Paper>
    </Pressable>
  );
}
