import { Scale, TrendingDown, TrendingUp } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';

import { Amount } from '@/components/ui/Amount';
import { Paper } from '@/components/ui/Paper';
import { Stamp, type StampTone } from '@/components/ui/Stamp';
import type { LedgerStatus, LedgerSummary } from '@/types';
import { describeNet, formatNet, getStatusTheme } from '@/utils/ledger';

interface LedgerSummaryBarProps {
  summary: LedgerSummary;
  /**
   * `hero`: بطاقة الرصيد الكبيرة في أول الرئيسية.
   * `compact`: سطر واحد داخل الشاشة (قائمة جهات الاتصال).
   *
   * كان الملخص شريطاً ثابتاً أسفل كل شاشة يأخذ نحو نصف ارتفاعها فوق
   * شريط التبويبات؛ صار جزءاً من المحتوى يمرّ مع التمرير.
   */
  variant?: 'hero' | 'compact';
}

function statusIcon(status: LedgerSummary['status']) {
  return status === 'credit' ? TrendingUp : status === 'debit' ? TrendingDown : Scale;
}

/** ختم الحالة في بطاقة الرصيد. */
const STATUS_STAMP: Record<LedgerStatus, { label: string; tone: StampTone }> = {
  credit: { label: 'لك', tone: 'credit' },
  debit: { label: 'عليك', tone: 'debit' },
  settled: { label: 'متعادل', tone: 'ink-soft' },
};

/** يعرض الصافي وحالته (دائن / مدين / متعادل) مع تفصيل ما دُفع وما استُلم. */
export function LedgerSummaryBar({
  summary,
  variant = 'hero',
}: LedgerSummaryBarProps) {
  const theme = getStatusTheme(summary.status);
  const StatusIcon = statusIcon(summary.status);

  if (variant === 'compact') {
    return (
      <View
        accessible
        accessibilityLabel={`${formatNet(summary.net, summary.currency)}، ${describeNet(summary)}`}
        className="flex-row-reverse items-center justify-between rounded-none border border-rule-strong bg-card px-4 py-3">
        <View className="gap-3 flex-row-reverse items-center">
          <View
            className={`h-9 w-9 items-center justify-center rounded-full ${theme.bgClass}`}>
            <StatusIcon size={18} color={theme.color} />
          </View>
          <View>
            <Amount
              value={summary.net}
              currency={summary.currency}
              tone={summary.status === 'settled' ? 'ink' : summary.status}
              className="text-right"
            />
            <Text className="text-right text-caption text-ink-soft">
              {describeNet(summary)}
            </Text>
          </View>
        </View>
        <View className={`rounded-[8px] px-3 py-1 ${theme.bgClass}`}>
          <Text className={`text-xs font-sans-semibold ${theme.textClass}`}>{theme.label}</Text>
        </View>
      </View>
    );
  }

  const stamp = STATUS_STAMP[summary.status];

  return (
    <Paper inkPlate>
      <View className="bg-cover p-4">
        <Text className="text-right text-caption text-ink-soft">صافي رصيدك</Text>
        <Amount
          value={summary.net}
          currency={summary.currency}
          size="lg"
          className="text-right"
        />

        <View className="gap-3 mt-2 flex-row items-center">
          <Stamp label={stamp.label} tone={stamp.tone} />
          {/* جملة «لك/عليك» تحمل المبلغ نصّاً، والمبلغ فوقها أصلاً. */}
          {summary.status === 'settled' ? (
            <Text className="shrink text-right text-caption text-ink-soft">
              {describeNet(summary)}
            </Text>
          ) : null}
        </View>

        <View className="gap-3 mt-4 flex-row">
          <View className="flex-1">
            <Text className="text-right text-caption text-ink-soft">دفعت</Text>
            <Amount
              value={summary.totalOut}
              currency={summary.currency}
              className="text-right"
            />
          </View>
          <View className="w-px bg-ink/20" />
          <View className="flex-1">
            <Text className="text-right text-caption text-ink-soft">استلمت</Text>
            <Amount
              value={summary.totalIn}
              currency={summary.currency}
              className="text-right"
            />
          </View>
        </View>
      </View>
    </Paper>
  );
}
