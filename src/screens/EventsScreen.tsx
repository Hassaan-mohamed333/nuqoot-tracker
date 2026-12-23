import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Plus, Users } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EventCard } from '@/components/EventCard';
import { Button, Icon, IconButton } from '@/components/ui';
import type { RootStackParamList } from '@/navigation/types';
import { useTabBarInset } from '@/lib/tabBar';
import { useLedger } from '@/store/LedgerProvider';
import type { Event } from '@/types';
import { eventSpendBreakdown, isUpcoming } from '@/utils/ledger';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type Tab = 'upcoming' | 'past';

/** قائمة المناسبات مقسّمة إلى قادمة وسابقة، مع إجمالي النقوط لكل مناسبة. */
export function EventsScreen() {
  const navigation = useNavigation<Navigation>();
  const { events, transactions, contacts, sharedTotalsByEvent, loading, refresh } =
    useLedger();
  const tabBarInset = useTabBarInset();
  const [tab, setTab] = useState<Tab>('upcoming');

  const contactNames = useMemo(
    () => new Map(contacts.map((contact) => [contact.id, contact.full_name])),
    [contacts],
  );

  const visibleEvents = useMemo(() => {
    const now = Date.now();
    const upcoming = (event: Event) => isUpcoming(event.event_date, now);

    return events
      .filter((event) => (tab === 'upcoming' ? upcoming(event) : !upcoming(event)))
      .sort((a, b) =>
        tab === 'upcoming'
          ? a.event_date.localeCompare(b.event_date)
          : b.event_date.localeCompare(a.event_date),
      );
  }, [events, tab]);

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <View className="px-4 pt-2">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="text-right font-display text-display text-ink">
            المناسبات
          </Text>
          <View className="flex-row items-center gap-2">
            <IconButton
              onPress={() => navigation.navigate('AddEvent')}
              accessibilityLabel="إضافة مناسبة">
              <Icon as={Plus} size={20} />
            </IconButton>
            <IconButton
              onPress={() => navigation.navigate('JoinEvent')}
              accessibilityLabel="الانضمام إلى مناسبة بكود">
              <Icon as={Users} size={20} />
            </IconButton>
          </View>
        </View>

        <View className="mt-3 flex-row gap-4">
          {(
            [
              { key: 'upcoming', label: 'قادمة' },
              { key: 'past', label: 'سابقة' },
            ] as const
          ).map((item) => {
            const isActive = tab === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setTab(item.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                className={`min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border px-4 ${
                  isActive
                    ? 'border-cover-deep bg-cover/20'
                    : 'border-transparent'
                }`}>
                <Text
                  className={`text-label font-sans-semibold ${
                    isActive ? 'text-ink' : 'text-ink-faint'
                  }`}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlatList
        className="mt-3 flex-1"
        contentContainerClassName="px-4"
        contentContainerStyle={{ paddingBottom: tabBarInset }}
        data={visibleEvents}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={() => void refresh()}
        renderItem={({ item, index }) => (
          <EventCard
            event={item}
            accentDate={tab === 'upcoming' && index === 0}
            hostName={
              item.host_contact_id
                ? contactNames.get(item.host_contact_id)
                : null
            }
            totalPaid={
              eventSpendBreakdown(
                item.id,
                sharedTotalsByEvent[item.id] ?? 0,
                transactions,
              ).total
            }
            totalCaption="مصاريف جماعية + نقوطك"
            onPress={() =>
              navigation.navigate('EventLedger', { eventId: item.id })
            }
          />
        )}
        ListEmptyComponent={
          <View className="mt-10 items-center">
            <Text className="text-center text-sm font-sans-semibold text-ink-faint">
              {tab === 'upcoming'
                ? 'لا توجد مناسبات قادمة.'
                : 'لا توجد مناسبات سابقة.'}
            </Text>
            <Button
              title="مناسبة جديدة"
              variant="ghost"
              size="sm"
              block={false}
              className="mt-4 self-center"
              onPress={() => navigation.navigate('AddEvent')}
            />
          </View>
        }
      />
    </SafeAreaView>
  );
}
