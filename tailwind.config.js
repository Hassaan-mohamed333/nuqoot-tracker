/** @type {import('tailwindcss').Config} */

/** يبني لوناً من متغيّر CSS مع إبقاء أدوات الشفافية (`bg-primary/10`) عاملة. */
const token = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

module.exports = {
  content: ['./App.tsx', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // لا `darkMode`: التطبيق بوضع فاتح واحد. غيابُ المفتاح يعني أن NativeWind
  // لا يولّد متغيّر `dark:` إطلاقاً، فلا يمرّ صنفٌ ليلي بالخطأ دون أن يُلاحَظ.
  theme: {
    extend: {
      colors: {
        // القيم الفعلية في global.css.
        /**
         * الكهرماني بدورين: `primary` تعبئةٌ يعلوها `primary-fg` الداكن،
         * و`primary-strong` نصٌّ وأيقونات فوق الأسطح الفاتحة. و`text-primary`
         * خطأ دائماً — تباينه فوق الأبيض ‎2.1:1‎.
         */
        primary: {
          DEFAULT: token('primary'),
          soft: token('primary-soft'),
          strong: token('primary-strong'),
          fg: token('on-primary'),
        },
        /** مؤشّر الحالة النشطة: كهرماني أعمق، ونصّه `accent-fg`. */
        accent: {
          DEFAULT: token('accent'),
          soft: token('accent-soft'),
          fg: token('on-accent'),
        },
        secondary: {
          DEFAULT: token('secondary'),
          soft: token('secondary-soft'),
          fg: token('on-secondary'),
        },
        success: {
          DEFAULT: token('success'),
          soft: token('success-soft'),
        },
        danger: {
          DEFAULT: token('danger'),
          soft: token('danger-soft'),
        },
        warning: {
          DEFAULT: token('warning'),
          soft: token('warning-soft'),
          fg: token('on-warning'),
        },

        base: token('base'),
        surface: {
          DEFAULT: token('surface'),
          raised: token('surface-raised'),
        },
        line: {
          DEFAULT: token('border'),
          strong: token('border-strong'),
        },
        ink: {
          DEFAULT: token('text'),
          muted: token('text-muted'),
          subtle: token('text-subtle'),
        },
        glass: {
          DEFAULT: token('glass'),
          line: token('glass-border'),
        },
        overlay: token('overlay'),
        hero: {
          DEFAULT: token('hero'),
          fg: token('on-hero'),
          accent: token('hero-accent'),
        },

        // دلالات الدفتر، مربوطة بنفس الرموز حتى لا تتفرّع الهوية.
        credit: token('success'),
        debit: token('danger'),
      },
      borderRadius: {
        // أنصاف الأقطار مقيسة من المرجع: البطاقات كبيرة الاستدارة،
        // المربّعات الصغيرة أقلّ، والأزرار حبّة كاملة.
        xl: '16px',
        '2xl': '20px',
        '3xl': '28px',
        card: '26px',
        tile: '16px',
        sheet: '30px',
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
      boxShadow: {
        // ظلال واسعة وخفيفة، لا حدود حادّة: هكذا تُفصل البطاقات في المرجع.
        card: '0 10px 30px -14px rgb(16 16 20 / 0.16)',
        raised: '0 20px 44px -20px rgb(16 16 20 / 0.26)',
        float: '0 12px 32px -10px rgb(16 16 20 / 0.22)',
      },
    },
  },
  plugins: [],
};
