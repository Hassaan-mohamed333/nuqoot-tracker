import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Plus, X } from 'lucide-react-native';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  SectionList,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AlphabetIndex } from '@/components/AlphabetIndex';
import { ContactRow } from '@/components/ContactRow';
import { PressableScale } from '@/components/motion';
import { Button, Field, Icon, IconButton, Paper } from '@/components/ui';
import type { RootStackParamList } from '@/navigation/types';
import { useTabBarInset } from '@/lib/tabBar';
import { useLedger } from '@/store/LedgerProvider';
import type { ContactWithSummary } from '@/types';
import { shouldShowAlphabetIndex } from '@/utils/alphabetIndex';
import { buildContactSections, INDEX_ALPHABET } from '@/utils/ledger';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

/**
 * مرشّح القائمة.
 *
 * `credit` و`debit` يقسمان النشطة حسب اتجاه الصافي، و`archived` عرض منفصل
 * تماماً لأن المؤرشفة ليست جزءاً من الدفتر الجاري.
 */
type ContactFilter = 'all' | 'credit' | 'debit' | 'archived';

const ARCHIVED_NOT_COUNTED = 'المؤرشفة لا تدخل في أي مجموع.';

/** بحث بالاسم أو الهاتف أو الصلة؛ الاستعلام الفارغ يُرجع القائمة كما هي. */
function searchContacts(rows: ContactWithSummary[], query: string) {
  const term = query.trim();
  if (!term) return rows;
  return rows.filter(
    (contact) =>
      contact.full_name.includes(term) ||
      (contact.phone ?? '').includes(term) ||
      (contact.relation ?? '').includes(term),
  );
}

/** قائمة جهات الاتصال: بحث، مرشّحات رصيد، وفهرس أبجدي. */
export function ContactsListScreen() {
  const navigation = useNavigation<Navigation>();
  const { contactsWithSummary, archivedContacts, loading, refresh } = useLedger();
  const tabBarInset = useTabBarInset();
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

  const filtered = useMemo(() => searchContacts(source, query), [source, query]);

  // في «الكل» فقط: بحث بلا نتائج نشطة قد يكون صاحبه في الأرشيف.
  const archivedMatchCount = useMemo(
    () =>
      filter === 'all' && query.trim() && filtered.length === 0
        ? searchContacts(archivedContacts, query).length
        : 0,
    [filter, query, filtered, archivedContacts],
  );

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
        <View className="min-w-0 flex-1">
          <Text className="text-right font-display text-display text-ink">الجهات</Text>
          <Text className="text-right text-caption text-ink-soft">
            {contactsWithSummary.length} جهة
          </Text>
        </View>
        <IconButton
          onPress={() => navigation.navigate('AddContact')}
          accessibilityLabel="إضافة جهة اتصال">
          <Icon as={Plus} size={20} />
        </IconButton>
      </View>

      <Field
        className="mx-4 mt-3"
        accessibilityLabel="ابحث بالاسم أو الهاتف"
        value={query}
        onChangeText={setQuery}
        placeholder="ابحث بالاسم أو الهاتف"
        returnKeyType="search"
        trailing={
          query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel="مسح البحث"
              hitSlop={10}>
              <Icon as={X} size={16} tone="ink-soft" />
            </Pressable>
          ) : null
        }
      />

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
              className={`h-11 flex-row items-center gap-2 rounded-[4px] border px-3 ${
                isActive ? 'border-cover-deep bg-cover/20' : 'border-transparent'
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
        {/* مخفي = لا يُرسم ولا يحجز عرضاً، فتأخذ القائمة العرض كاملاً. */}
        {shouldShowAlphabetIndex(activeLetters) ? (
          <AlphabetIndex
            letters={INDEX_ALPHABET}
            activeLetters={activeLetters}
            selectedLetter={selectedLetter}
            onSelectLetter={jumpToLetter}
          />
        ) : null}

        <SectionList
          ref={listRef}
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: tabBarInset }}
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
          ListHeaderComponent={
            showArchived && filtered.length > 0 ? (
              <Text className="mt-1 text-right text-caption text-ink-soft">
                {ARCHIVED_NOT_COUNTED}
              </Text>
            ) : null
          }
          ListEmptyComponent={
            archivedMatchCount > 0 ? (
              <EmptyState
                title={`لا نتائج نشطة، فيه ${archivedMatchCount} في الأرشيف`}
                hint={ARCHIVED_NOT_COUNTED}
                action={
                  <Button
                    title="عرض المؤرشفة"
                    variant="ghost"
                    size="sm"
                    block={false}
                    className="mt-4"
                    onPress={() => setFilter('archived')}
                  />
                }
              />
            ) : query.trim() ? (
              <Text className="mt-8 text-center text-body text-ink-soft">
                لا توجد نتائج مطابقة.
              </Text>
            ) : showArchived ? (
              <EmptyState
                title="لا توجد جهات مؤرشفة"
                hint="تظهر هنا الحسابات التي سوّيتها وأرشفتها."
              />
            ) : filter === 'credit' ? (
              <EmptyState
                title="لا أحد يدين لك حالياً"
                hint="كل من دفعتَ لهم ردّوا ما عليهم."
              />
            ) : filter === 'debit' ? (
              <EmptyState
                title="لا شيء عليك لأحد"
                hint="لا توجد واجبات مستحقّة عليك الآن."
              />
            ) : (
              <EmptyState
                title="ابدأ بإضافة أول جهة اتصال"
                hint="بعدها يمكنك تسجيل النقوط والواجبات الخاصة بها."
                action={
                  <Button
                    title="إضافة جهة اتصال"
                    variant="ghost"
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
  title: string;
  hint: string;
  action?: React.ReactNode;
}

/** حالة فارغة موحّدة: نصّ واحد باهت وزرّ ghost اختياري، بلا بطاقة. */
function EmptyState({ title, hint, action }: EmptyStateProps) {
  return (
    <View className="mt-10 items-center">
      <Text className="text-center text-caption text-ink-faint">
        <Text className="text-body font-sans-semibold">{title}</Text>
        {'\n'}
        {hint}
      </Text>
      {action}
    </View>
  );
}
