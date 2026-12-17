/** @type {import('tailwindcss').Config} */

/** يبني لوناً من متغيّر CSS مع إبقاء أدوات الشفافية (`bg-cover/10`) عاملة. */
const token = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

module.exports = {
  content: ['./App.tsx', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // لا `darkMode`: التطبيق بوضع فاتح واحد. غيابُ المفتاح يعني أن NativeWind
  // لا يولّد متغيّر `dark:` إطلاقاً، فلا يمرّ صنفٌ ليلي بالخطأ دون أن يُلاحَظ.
  theme: {
    // الزوايا: مجموعة مغلقة (تستبدل الافتراضية لا تُمدَّد). الصفوف none،
    // الحقول field، البطاقات والأزرار الصغيرة card (8)، الـSheet، والحبّة full.
    borderRadius: {
      none: '0px',
      field: '6px',
      card: '8px',
      sheet: '12px',
      full: '999px',
    },
    extend: {
      colors: {
        // القيم الفعلية في global.css.
        /** الغلاف الأصفر: تعبئةٌ فقط، ونصّه `cover-fg` الداكن. */
        cover: {
          DEFAULT: token('cover'),
          deep: token('cover-deep'),
          fg: token('on-cover'),
        },
        paper: token('paper'),
        card: token('card'),
        recess: token('recess'),
        rule: {
          DEFAULT: token('rule'),
          strong: token('rule-strong'),
        },
        ink: {
          DEFAULT: token('ink'),
          soft: token('ink-soft'),
          faint: token('ink-faint'),
        },
        margin: token('margin'),
        // دلالات الدفتر والتحذير.
        credit: token('credit'),
        debit: token('debit'),
        warn: token('warn'),
      },
      fontFamily: {
        // الوزن في React Native يأتي من العائلة نفسها لا من `font-weight`.
        display: ['Alexandria_700Bold'],
        sans: ['IBMPlexSansArabic_400Regular'],
        'sans-medium': ['IBMPlexSansArabic_500Medium'],
        'sans-semibold': ['IBMPlexSansArabic_600SemiBold'],
        mono: ['IBMPlexMono_600SemiBold'],
        'mono-regular': ['IBMPlexMono_400Regular'],
      },
      fontSize: {
        // المقياس الطباعي الواحد، ونفسه في src/lib/typography.ts. بلا fontWeight.
        display: ['32px', { lineHeight: '44px' }],
        title: ['20px', { lineHeight: '32px' }],
        subtitle: ['16px', { lineHeight: '26px' }],
        body: ['15px', { lineHeight: '26px' }],
        label: ['13px', { lineHeight: '22px' }],
        caption: ['12px', { lineHeight: '20px' }],
        'amount-lg': ['28px', { lineHeight: '36px' }],
        amount: ['15px', { lineHeight: '22px' }],
      },
      spacing: {
        // مقياس المسافات الواحد: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40.
        // المفاتيح هي أرقام Tailwind نفسها (gap-2 = 8)، مكتوبة صراحةً.
        1: '4px',
        2: '8px',
        3: '12px',
        4: '16px',
        5: '20px',
        6: '24px',
        8: '32px',
        10: '40px',
      },
      boxShadow: {
        // لا ظلّ على السطوح: الفصل بفرق اللون وحدّ 1px بلون rule-strong.
        // الاستثناءان الوحيدان: الزرّ العائم وورقة الـSheet.
        float: '0 12px 32px -10px rgb(16 16 20 / 0.22)',
        sheet: '0 20px 44px -20px rgb(16 16 20 / 0.26)',
      },
    },
  },
  plugins: [],
};
