import { CalendarDays, MapPin, Users } from 'lucide-react-native';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Amount } from '@/components/ui/Amount';
import { Icon } from '@/components/ui/Icon';
import { palette } from '@/lib/palette';
import type { Event, EventType } from '@/types';
import { formatDate } from '@/utils/ledger';

interface EventCardProps {
  event: Event;
  hostName?: string | null;
  /** إجمالي ما دُفع في هذه المناسبة. */
  totalPaid?: number;
  currency?: string;
  onPress?: () => void;
  /** صفّ داخل `Paper ruled`: أيقونة وسطران، بلا صندوق تاريخ ولا إطار. */
  row?: boolean;
}

const EVENT_LABELS: Record<EventType, string> = {
  wedding: 'فرح',
  engagement: 'خطوبة',
  newborn: 'مولود',
  graduation: 'تخرج',
  funeral: 'عزاء',
  other: 'مناسبة',
};

const EVENT_CHIP_BG: Record<EventType, string> = {
  wedding: 'bg-rose-100',
  engagement: 'bg-purple-100',
  newborn: 'bg-sky-100',
  graduation: 'bg-warn/10',
  funeral: 'bg-slate-200',
  other: 'bg-rule/40',
};

const EVENT_CHIP_TEXT: Record<EventType, string> = {
  wedding: 'text-rose-700',
  engagement: 'text-purple-700',
  newborn: 'text-sky-700',
  graduation: 'text-ink-soft',
  funeral: 'text-slate-700',
  other: 'text-ink',
};

/** اليوم والشهر لصندوق التاريخ. فارغان إن كان التاريخ غير صالح. */
function dateParts(isoDate: string): { day: string; month: string } {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return { day: '—', month: '' };
  return {
    day: new Intl.DateTimeFormat('ar-EG', { day: 'numeric' }).format(date),
    month: new Intl.DateTimeFormat('ar-EG', { month: 'short' }).format(date),
  };
}

/**
 * بطاقة مناسبة: صندوق تاريخ كبير، العنوان بسطر واحد، ثم المكان والمضيف.
 *
 * الصندوق يجعل الفرز الزمني مقروءاً بنظرة، والعنوان والمكان مقطوعان
 * بسطر واحد حتى لا يمدّ نصٌّ طويل البطاقة.
 */
export function EventCard({
  event,
  hostName,
  totalPaid,
  currency = 'EGP',
  onPress,
  row = false,
}: EventCardProps) {
  const isUpcoming = new Date(event.event_date).getTime() > Date.now();
  const { day, month } = dateParts(event.event_date);
  const dateTone = isUpcoming ? 'bg-cover/15' : 'bg-recess';
  const dateText = isUpcoming ? 'text-ink' : 'text-ink-soft';

  if (row) {
    const details = [
      formatDate(event.event_date),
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
        <View className="h-8 w-8 items-center justify-center">
          <Icon as={CalendarDays} size={20} tone="ink-soft" />
        </View>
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
      className="gap-3 mb-2 flex-row-reverse items-center rounded-none border border-rule-strong bg-card p-3">
      <View
        className={`h-[60px] w-[54px] items-center justify-center rounded-[8px] ${dateTone}`}>
        <Text className={`text-xl font-mono ${dateText}`}>{day}</Text>
        <Text className={`text-caption ${dateText}`}>{month}</Text>
      </View>

      <View className="min-w-0 flex-1">
        <View className="gap-2 flex-row-reverse items-center">
          <Text
            numberOfLines={1}
            className="flex-shrink text-right text-base font-sans-semibold text-ink">
            {event.title}
          </Text>
          <View
            className={`rounded-[8px] px-2 py-1 ${EVENT_CHIP_BG[event.event_type]}`}>
            <Text
              className={`text-caption font-sans-semibold ${EVENT_CHIP_TEXT[event.event_type]}`}>
              {EVENT_LABELS[event.event_type]}
            </Text>
          </View>
        </View>

        {event.location ? (
          <View className="gap-1 mt-1 flex-row-reverse items-center">
            <MapPin size={13} color={palette.inkSoft} />
            <Text
              numberOfLines={1}
              className="flex-1 text-right text-xs text-ink-soft">
              {event.location}
            </Text>
          </View>
        ) : null}

        {hostName ? (
          <View className="gap-1 mt-1 flex-row-reverse items-center">
            <Users size={13} color={palette.inkSoft} />
            <Text
              numberOfLines={1}
              className="flex-1 text-right text-xs text-ink-soft">
              {hostName}
            </Text>
          </View>
        ) : null}

        {typeof totalPaid === 'number' && totalPaid > 0 ? (
          <View className="gap-2 mt-1 flex-row-reverse items-center">
            <Text className="text-right text-sm font-sans-semibold text-ink">
              إجمالي النقوط:
            </Text>
            <Amount value={totalPaid} currency={currency} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
