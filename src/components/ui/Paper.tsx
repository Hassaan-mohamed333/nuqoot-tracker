import React from 'react';
import { View } from 'react-native';

import { cx } from '@/lib/variants';

/**
 * فاصل متقطّع. Android لا يرسم حدّاً متقطّعاً لضلعٍ واحد، فنرسم إطاراً
 * كاملاً ونقصّه إلى ضلعه الأعلى.
 */
function DashedRule() {
  return (
    <View className="h-px overflow-hidden">
      <View className="h-[2px] border border-dashed border-rule-strong" />
    </View>
  );
}

/**
 * ورقة الدفتر: بلا حشوة، فالصفوف تحدّد حشوتها.
 *
 * `ruled` يرسم خطّ الهامش الأحمر على اليمين وفاصلاً متقطّعاً بين الأبناء.
 * `inkPlate` لوح حبر مزحوم 2px تحت ويمين، كما في الزرّ الرئيسي.
 */
export function Paper({
  children,
  ruled = false,
  inkPlate = false,
  className,
}: {
  children: React.ReactNode;
  ruled?: boolean;
  inkPlate?: boolean;
  className?: string;
}) {
  const rows = React.Children.toArray(children);

  return (
    <View className={cx(className)}>
      {inkPlate ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: 2, bottom: -2, left: 2, right: -2 }}
          className="rounded-[8px] bg-ink"
        />
      ) : null}
      <View className="overflow-hidden rounded-[8px] border border-rule-strong bg-card">
        {ruled
          ? rows.map((row, index) => (
              <React.Fragment key={React.isValidElement(row) ? row.key : index}>
                {index > 0 ? <DashedRule /> : null}
                {row}
              </React.Fragment>
            ))
          : children}
        {ruled ? (
          // خطّ الهامش متقطّعاً بنفس تقنية `DashedRule`: إطار كامل يُقصّ
          // بغلافٍ بعرضه، والحدّان الأعلى والأسفل يُزاحان خارج الغلاف.
          <View
            pointerEvents="none"
            style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: 2, overflow: 'hidden' }}>
            <View
              style={{ position: 'absolute', top: -1, bottom: -1, left: 0, right: 0 }}
              className="border border-dashed border-margin"
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}
