/**
 * الطباعة: ثلاث عائلات ومقياس واحد.
 * الأسماء هنا هي نفسها المسجَّلة في `useFonts` (App.tsx) وفي `fontFamily`
 * بـ tailwind.config.js. الوزن في React Native من العائلة، لا من `fontWeight`.
 */
export const FONT_DISPLAY = 'Alexandria_700Bold';
export const FONT_SANS = 'IBMPlexSansArabic_400Regular';
export const FONT_SANS_MEDIUM = 'IBMPlexSansArabic_500Medium';
export const FONT_SANS_SEMIBOLD = 'IBMPlexSansArabic_600SemiBold';
export const FONT_MONO = 'IBMPlexMono_600SemiBold';
export const FONT_MONO_REGULAR = 'IBMPlexMono_400Regular';

export const typeScale = {
  display: { fontSize: 32, lineHeight: 44 },
  title: { fontSize: 20, lineHeight: 32 },
  subtitle: { fontSize: 16, lineHeight: 26 },
  body: { fontSize: 15, lineHeight: 26 },
  label: { fontSize: 13, lineHeight: 22 },
  caption: { fontSize: 12, lineHeight: 20 },
  'amount-lg': { fontSize: 28, lineHeight: 36 },
  amount: { fontSize: 15, lineHeight: 22 },
} as const;

export type TypeScaleKey = keyof typeof typeScale;
