import React from 'react';
import { Image, View } from 'react-native';

import { APP_NAME } from '@/lib/brand';

/** نسبة عرض الصورة إلى ارتفاعها (1231 × 779 بعد القص). */
const ASPECT = 1231 / 779;

interface BrandLogoProps {
  /** عرض الشعار بالبكسل. الارتفاع يُحسب من نسبة الصورة. */
  width?: number;
  /** نص بديل لقارئات الشاشة. */
  label?: string;
  className?: string;
}

/** شعار "الكراسة الصفرا" كصورة. الخلفية شفافة فيصلح على السمتين. */
export function BrandLogo({
  width = 160,
  label = APP_NAME,
  className,
}: BrandLogoProps) {
  return (
    <View
      className={className}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}>
      <Image
        accessible={false}
        source={require('../../../assets/logo.png')}
        style={{ width, height: width / ASPECT }}
        resizeMode="contain"
      />
    </View>
  );
}

/** أبعاد الوجه المقصوص (120 × 179) والاسم المرسوم (360 × 305). */
const FACE_ASPECT = 120 / 179;
const WORDMARK_ASPECT = 360 / 305;

interface BrandFaceProps {
  /** ارتفاع الوجه بالبكسل. العرض من نسبة الصورة. */
  height?: number;
}

/**
 * الوجه الكرتوني وحده، مقصوصاً من `logo.png`. زخرفة: الاسم يحمله
 * `BrandWordmark` أو العنصر الأب، فلا يُقرأ مرّتين.
 */
export function BrandFace({ height = 36 }: BrandFaceProps) {
  return (
    <Image
      accessible={false}
      source={require('../../../assets/brand/logo-face.png')}
      style={{ width: height * FACE_ASPECT, height }}
      resizeMode="contain"
    />
  );
}

interface BrandWordmarkProps {
  /** عرض الاسم بالبكسل. الارتفاع من نسبة الصورة. */
  width?: number;
  className?: string;
}

/**
 * الاسم المرسوم بيد («الكراسة / الصفرا») صورةً. لا خطّ يطابقه، فالوصف
 * البديل على العنصر الأب لأن الصورة وحدها لا تُقرأ.
 */
export function BrandWordmark({ width = 112, className }: BrandWordmarkProps) {
  return (
    <View
      className={className}
      accessible
      accessibilityRole="image"
      accessibilityLabel={APP_NAME}>
      <Image
        accessible={false}
        source={require('../../../assets/brand/logo-wordmark.png')}
        style={{ width, height: width / WORDMARK_ASPECT }}
        resizeMode="contain"
      />
    </View>
  );
}
