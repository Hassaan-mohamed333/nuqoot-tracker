import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Archive, Plus, Search, UserPlus, X } from 'lucide-react-native';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  SectionList,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AlphabetIndex } from '@/components/AlphabetIndex';
import { ContactRow } from '@/components/ContactRow';
import { PressableScale } from '@/components/motion';
import { Button, IconButton, Paper } from '@/components/ui';
import { palette } from '@/lib/palette';
import type { RootStackParamList } from '@/navigation/types';
import { useLedger } from '@/store/LedgerProvider';
import type { ContactWithSummary } from '@/types';
import { buildContactSections, INDEX_ALPHABET } from '@/utils/ledger';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

/**
 * مرشّح القائمة.
 *
 * `credit` و`debit` يقسمان النشطة حسب اتجاه الصافي، و`archived` عرض منفصل
 * تماماً لأن المؤرشفة ليست جزءاً من الدفتر الجاري.
 */
type ContactFilter = 'all' | 'credit' | 'debit' | 'archived';

/** قائمة جهات الاتصال: بحث، مرشّحات رصيد، وفهرس أبجدي. */
export function ContactsListScreen() {
  const navigation = useNavigation<Navigation>();
  const { contactsWithSummary, archivedContacts, loading, refresh } = useLedger();
  const [filter, setFilter] = useState<ContactFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedLetter, setSelectedLetter] = useState<string | null>(null);
  const listRef = useRef<SectionList<ContactWithSummary[]>>(null);

  const showArchived = filter === 'archived';

  // الصافي موجب = دفعتُ أكثر مما استلمت، أي لي عندهم.
  const creditCount = useMemo(
    () => contactsWithSummary.filter((row) => row.summary.net > 0).length,
    [contactsWithSummary],
  );
  const debitCount = useMemo(
    () => contactsWithSummary.filter((row) => row.summary.net < 0).length,
    [contactsWithSummary],
  );

  const source = useMemo(() => {
    if (filter === 'archived') return archivedContacts;
    if (filter === 'credit')
      return contactsWithSummary.filter((row) => row.summary.net > 0);
    if (filter === 'debit')
      return contactsWithSummary.filter((row) => row.summary.net < 0);
    return contactsWithSummary;
  }, [filter, contactsWithSummary, archivedContacts]);

  const filtered = useMemo(() => {
    const term = query.trim();
    if (!term) return source;
    return source.filter(
      (contact) =>
        contact.full_name.includes(term) ||
        (contact.phone ?? '').includes(term) ||
        (contact.relation ?? '').includes(term),
    );
  }, [source, query]);

  // عنصر واحد لكل حرف: صفوف الحرف كلها داخل ورقة مسطّرة واحدة.
  const sections = useMemo(
    () =>
      buildContactSections(filtered).map(({ letter, data }) => ({
        letter,
        data: [data],
      })),
    [filtered],
  );

  const activeLetters = useMemo(
    () => sections.map((section) => section.letter),
    [sections],
  );

  const jumpToLetter = useCallback(
    (letter: string) => {
      const index = sections.findIndex((section) => section.letter === letter);
      if (index < 0) return;
      setSelectedLetter(letter);
      listRef.current?.scrollToLocation({
        sectionIndex: index,
        itemIndex: 0,
        viewPosition: 0,
        animated: true,
      });
    },
    [sections],
  );

  const chips: ReadonlyArray<{
    key: ContactFilter;
    label: string;
    count: number;
  }> = [
    { key: 'all', label: 'الكل', count: contactsWithSummary.length },
    { key: 'credit', label: 'لك', count: creditCount },
    { key: 'debit', label: 'عليك', count: debitCount },
    { key: 'archived', label: 'المؤرشفة', count: archivedContacts.length },
  ];

  return (
    <SafeAreaView className="flex-1 bg-paper" edges={['top']}>
      <View className="flex-row items-center justify-between px-4 pt-2">
        <Text className="text-right font-display text-display text-ink">الجهات</Text>
        <IconButton
          onPress={() => navigation.navigate('AddContact')}
          accessibilityLabel="إضافة جهة اتصال">
          <Plus size={20} color={palette.ink} />
        </IconButton>
      </View>

      <View className="mx-4 mt-3 flex-row-reverse items-center rounded-[8px] border border-rule-strong bg-card px-4">
        <Search size={16} color={palette.inkSoft} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="ابحث بالاسم أو الهاتف"
          placeholderTextColor={palette.inkFaint}
          returnKeyType="search"
          className="mx-2 flex-1 py-3 text-right text-body text-ink"
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => setQuery('')}
            accessibilityRole="button"
            accessibilityLabel="مسح البحث"
            hitSlop={10}>
            <X size={16} color={palette.inkSoft} />
          </Pressable>
        ) : null}
      </View>

      {/* أفقي قابل للتمرير: أربع شرائح لا تتّسع لها الشاشات الضيّقة. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mt-3 max-h-11 grow-0"
        contentContainerClassName="flex-row gap-2 px-4">
        {chips.map((chip) => {
          const isActive = filter === chip.key;
          return (
            <PressableScale
              key={chip.key}
              onPress={() => setFilter(chip.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`${chip.label}، ${chip.count}`}
              activeScale={0.94}
              className={`h-11 flex-row items-center gap-2 rounded-none border-b-2 px-3 ${
                isActive ? 'border-cover' : 'border-transparent'
              }`}>
              <Text
                className={`text-xs font-sans-semibold ${
                  isActive ? 'text-ink' : 'text-ink-soft'
                }`}>
                {chip.label}
              </Text>
              <Text className="text-caption font-sans-semibold text-ink-faint">
                {chip.count}
              </Text>
            </PressableScale>
          );
        })}
      </ScrollView>

      <View className="mt-3 flex-1 flex-row">
        <AlphabetIndex
          letters={INDEX_ALPHABET}
          activeLetters={activeLetters}
          selectedLetter={selectedLetter}
          onSelectLetter={jumpToLetter}
        />

        <SectionList
          ref={listRef}
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 140 }}
          sections={sections}
          keyExtractor={(rows) => rows[0].id}
          refreshing={loading}
          onRefresh={() => void refresh()}
          stickySectionHeadersEnabled
          keyboardShouldPersistTaps="handled"
          onScrollToIndexFailed={() => undefined}
          renderSectionHeader={({ section }) => (
            // خلفية مصمتة: العناوين لاصقة، فبدونها يمرّ المحتوى تحتها ظاهراً.
            <View className="border-b border-rule-strong bg-paper py-2">
              <Text className="text-right font-display text-label text-ink-soft">
                {section.letter}
              </Text>
            </View>
          )}
          renderItem={({ item }) => (
            <Paper ruled className="my-2">
              {item.map((contact) => (
                <ContactRow
                  key={contact.id}
                  contact={contact}
                  onPress={() =>
                    navigation.navigate('ContactProfile', { contactId: contact.id })
                  }
                />
              ))}
            </Paper>
          )}
          ListEmptyComponent={
            query.trim() ? (
              <Text className="mt-8 text-center text-body text-ink-soft">
                لا توجد نتائج مطابقة.
              </Text>
            ) : showArchived ? (
              <EmptyState
                icon={<Archive size={26} color={palette.inkSoft} />}
                tone="muted"
                title="لا توجد جهات مؤرشفة"
                hint="تظهر هنا الحسابات التي سوّيتها وأرشفتها."
              />
            ) : filter === 'credit' ? (
              <EmptyState
                icon={<UserPlus size={26} color={palette.credit} />}
                tone="success"
                title="لا أحد يدين لك حالياً"
                hint="كل من دفعتَ لهم ردّوا ما عليهم."
              />
            ) : filter === 'debit' ? (
              <EmptyState
                icon={<UserPlus size={26} color={palette.debit} />}
                tone="danger"
                title="لا شيء عليك لأحد"
                hint="لا توجد واجبات مستحقّة عليك الآن."
              />
            ) : (
              <EmptyState
                icon={<UserPlus size={26} color={palette.ink} />}
                tone="primary"
                title="ابدأ بإضافة أول جهة اتصال"
                hint="بعدها يمكنك تسجيل النقوط والواجبات الخاصة بها."
                action={
                  <Button
                    title="إضافة جهة اتصال"
                    size="sm"
                    block={false}
                    className="mt-4"
                    onPress={() => navigation.navigate('AddContact')}
                  />
                }
              />
            )
          }
        />
      </View>

    </SafeAreaView>
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  hint: string;
  tone: 'primary' | 'success' | 'danger' | 'muted';
  action?: React.ReactNode;
}

const TONE_RING: Record<EmptyStateProps['tone'], string> = {
  primary: 'bg-cover/15',
  success: 'bg-credit/15',
  danger: 'bg-debit/15',
  muted: 'bg-rule/60',
};

/** حالة فارغة موحّدة: نغمتها تتبع المرشّح المختار. */
function EmptyState({ icon, title, hint, tone, action }: EmptyStateProps) {
  return (
    <View className="mt-10 items-center">
      <View
        className={`h-14 w-14 items-center justify-center rounded-full ${TONE_RING[tone]}`}>
        {icon}
      </View>
      <Text className="mt-3 text-center text-body font-sans-semibold text-ink">
        {title}
      </Text>
      <Text className="mt-1 text-center text-caption text-ink-soft">
        {hint}
      </Text>
      {action}
    </View>
  );
}
