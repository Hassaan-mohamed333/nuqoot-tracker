import React from 'react';
import { Text, View } from 'react-native';

import { PressableScale } from '@/components/motion';
import { Amount } from '@/components/ui/Amount';
import { Avatar } from '@/components/ui/Avatar';
import { Stamp } from '@/components/ui/Stamp';
import type { ContactWithSummary } from '@/types';
import { formatDate } from '@/utils/ledger';

interface ContactRowProps {
  contact: ContactWithSummary;
  onPress: () => void;
}

/** صفّ جهة اتصال داخل ورقة الحرف (`Paper ruled`)، فلا حدّ له ولا خلفية. */
export function ContactRow({ contact, onPress }: ContactRowProps) {
  const count = contact.summary.transactionCount;
  const archived = Boolean(contact.is_archived);
  const { net, currency, status } = contact.summary;
  const archivedOn =
    archived && contact.archived_at
      ? `أُرشف في ${formatDate(contact.archived_at)}`
      : null;

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${contact.full_name}، ${
        contact.phone ?? 'بلا رقم'
      }، ${archived ? 'مؤرشف' : `${count} حركة`}${
        archivedOn ? `، ${archivedOn}` : ''
      }`}
      activeScale={0.985}
      className="flex-row items-center gap-3 p-3">
      <Avatar
        size={32}
        profileName={contact.full_name}
        accessibilityLabel={contact.full_name}
        className="bg-recess"
      />

      <View className="min-w-0 flex-1">
        <Text
          numberOfLines={1}
          className={`text-right text-body font-sans-semibold ${
            archived ? 'text-ink-soft' : 'text-ink'
          }`}>
          {contact.full_name}
        </Text>
        <Text numberOfLines={1} className="text-right text-caption text-ink-soft">
          {contact.relation || contact.phone || 'بدون رقم'}
        </Text>
        {archivedOn ? (
          <Text numberOfLines={1} className="text-right text-caption text-ink-soft">
            {archivedOn}
          </Text>
        ) : null}
      </View>

      {archived ? (
        <Stamp label="مؤرشف" tone="ink-soft" />
      ) : (
        <Amount
          value={net}
          currency={currency}
          size="sm"
          tone={status === 'settled' ? 'ink' : status}
        />
      )}
    </PressableScale>
  );
}
