import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { CalendarDays, Home, Plus, Sparkles, Users } from 'lucide-react-native';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AssistantLauncher, openAssistant } from '@/components/Assistant';
import { PressableScale } from '@/components/motion';
import { isAssistantAvailable } from '@/lib/gemini';
import { lazyScreen } from '@/navigation/LazyScreen';
import { navigationRef } from '@/navigation/navigationRef';
import type { RootStackParamList, TabParamList } from '@/navigation/types';
import { AddContactScreen } from '@/screens/AddContactScreen';
import { AddSharedExpenseScreen } from '@/screens/AddSharedExpenseScreen';
import { AddTransactionScreen } from '@/screens/AddTransactionScreen';
import { ContactProfileScreen } from '@/screens/ContactProfileScreen';
import { ContactsListScreen } from '@/screens/ContactsListScreen';
import { EventLedgerScreen } from '@/screens/EventLedgerScreen';
import { EventMembersScreen } from '@/screens/EventMembersScreen';
import { EventParticipantsScreen } from '@/screens/EventParticipantsScreen';
import { JoinEventScreen } from '@/screens/JoinEventScreen';
import { onPendingInvite, takePendingInvite } from '@/lib/pendingInvite';
import { EventsScreen } from '@/screens/EventsScreen';
import { ArchiveScreen } from '@/screens/ArchiveScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { APP_NAME } from '@/lib/brand';
import { palette } from '@/lib/palette';

/**
 * هذه الشاشات وحدها تلمس وحدات أصلية (منتقي التاريخ، الكاميرا،
 * الميكروفون، نظام الملفات)، فتُحمَّل عند فتحها لا عند إقلاع التطبيق.
 */
const AddEventScreen = lazyScreen(() =>
  import('@/screens/AddEventScreen').then((m) => ({ default: m.AddEventScreen })),
);
const SmartInputScreen = lazyScreen(() =>
  import('@/screens/SmartInputScreen').then((m) => ({
    default: m.SmartInputScreen,
  })),
);
const ScanReceiptScreen = lazyScreen(() =>
  import('@/screens/ScanReceiptScreen').then((m) => ({
    default: m.ScanReceiptScreen,
  })),
);
const ProfileScreen = lazyScreen(() =>
  import('@/screens/ProfileScreen').then((m) => ({ default: m.ProfileScreen })),
);

const Tab = createBottomTabNavigator<TabParamList>();

/** تبويبات تُنفّذ إجراءً ولا تعرض شاشة. */
const NoScreen = () => null;
const Stack = createNativeStackNavigator<RootStackParamList>();

/** حبّة ذهبية خلف أيقونة التبويب النشط، وشفافة فيما عداه. */
function TabIcon({
  focused,
  children,
}: {
  focused: boolean;
  children: React.ReactNode;
}) {
  return (
    <View
      className={`items-center justify-center rounded-full px-5 py-1 ${
        focused ? 'bg-accent' : 'bg-transparent'
      }`}>
      {children}
    </View>
  );
}

function TabsNavigator() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        /*
         * الحبّة الذهبية تُرسم داخل الأيقونة لا عبر
         * `tabBarActiveBackgroundColor`: تلك تملأ مستطيل العنصر كاملاً،
         * فتتجاوز استدارة الشريط وتظهر مربّعة عند الحافة، ومعها اختفت
         * التسميات لضيق ما تبقّى من ارتفاع.
         *
         * والتسمية النشطة حبرية لا ذهبية: الذهب على سطح فاتح تباينه
         * ‎1.4:1‎ فلا يصلح لوناً لنصّ.
         */
        tabBarActiveTintColor: palette.text,
        tabBarInactiveTintColor: palette.muted,
        /*
         * تسمية أصغر بسطر واحد: 11 مع ارتفاع 64 كانت تقصّ الكلمات
         * ("ال ئيسية" بدل "الرئيسية")، والعربية أعرض من اللاتينية.
         */
        tabBarLabelStyle: { fontSize: 11, lineHeight: 16, marginTop: 4 },
        tabBarIconStyle: { marginTop: 0 },
        /*
         * شريط عائم بشكل حبّة، لا شريطاً ملتصقاً بأسفل الشاشة: هذا شكله
         * في المرجعين معاً. كونه مطلقاً يعني أنه يغطّي أسفل المحتوى، لذا
         * تضيف شاشات التبويبات حشوة سفلية تعادل ارتفاعه.
         */
        tabBarStyle: {
          position: 'absolute',
          marginHorizontal: 16,
          marginBottom: Math.max(insets.bottom, 12),
          height: 76,
          borderRadius: 36,
          borderTopWidth: 0,
          paddingBottom: 10,
          paddingTop: 10,
          backgroundColor: palette.surface,
          shadowColor: '#101014',
          shadowOpacity: 0.18,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 10 },
          elevation: 12,
          overflow: 'hidden',
        },
        // يمنع أي تعبئة من تجاوز استدارة الشريط العائم.
        tabBarItemStyle: { borderRadius: 26 },
      }}>
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: 'الرئيسية',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused}>
              <Home size={size} color={focused ? palette.onAccent : color} />
            </TabIcon>
          ),
        }}
      />
      <Tab.Screen
        name="Contacts"
        component={ContactsListScreen}
        options={{
          title: 'جهات الاتصال',
          // اسم قصير في الشريط: «جهات الاتصال» تُقصّ على 320px.
          tabBarLabel: 'الجهات',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused}>
              <Users size={size} color={focused ? palette.onAccent : color} />
            </TabIcon>
          ),
        }}
      />
      <Tab.Screen
        name="Add"
        component={NoScreen}
        options={{
          title: 'إضافة حركة',
          tabBarButton: () => (
            <View className="flex-1 items-center justify-center">
              <PressableScale
                onPress={() => navigationRef.isReady() && navigationRef.navigate('AddTransaction')}
                accessibilityRole="button"
                accessibilityLabel="إضافة حركة جديدة"
                activeScale={0.92}
                className="h-14 w-14 items-center justify-center rounded-full bg-primary shadow-float">
                <Plus size={26} color={palette.onPrimary} />
              </PressableScale>
            </View>
          ),
        }}
      />
      <Tab.Screen
        name="Events"
        component={EventsScreen}
        options={{
          title: 'المناسبات',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused}>
              <CalendarDays size={size} color={focused ? palette.onAccent : color} />
            </TabIcon>
          ),
        }}
      />
      {isAssistantAvailable() ? (
        <Tab.Screen
          name="Assistant"
          component={NoScreen}
          listeners={{
            tabPress: (event) => {
              event.preventDefault();
              openAssistant();
            },
          }}
          options={{
            title: 'المساعد',
            tabBarIcon: ({ color, size }) => (
              <TabIcon focused={false}>
                <Sparkles size={size} color={color} />
              </TabIcon>
            ),
          }}
        />
      ) : null}
    </Tab.Navigator>
  );
}

/** يفتح شاشة الانضمام إن كانت هناك دعوة معلّقة (وصلت قبل تسجيل الدخول أو أثناءه). */
async function openPendingInvite(): Promise<void> {
  if (!navigationRef.isReady()) return;
  const code = await takePendingInvite();
  if (code) navigationRef.navigate('JoinEvent', { code });
}

export function RootNavigator() {
  // رابط يصل والتطبيق مفتوح: المتنقّل جاهز، فنفتح الدعوة فوراً.
  useEffect(() => onPendingInvite(() => void openPendingInvite()), []);

  /**
   * سمة التنقّل تُضبط هنا أيضاً، لا في أصناف الشاشات وحدها: الخلفية بين
   * الشاشات أثناء الانتقال يرسمها المتنقّل نفسه، فتبقى على رماديّ
   * افتراضي لا يشبه أرضيّتنا إن لم تُضبط.
   */
  const navigationTheme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      primary: palette.primaryStrong,
      background: palette.base,
      card: palette.surface,
      text: palette.text,
      border: palette.border,
    },
  };

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navigationTheme}
      onReady={() => void openPendingInvite()}
      /*
       * عنوان التبويب في المتصفّح.
       *
       * `NavigationContainer` يكتب `document.title` باسم الشاشة عند كل
       * تنقّل، فيمحو ما في `<title>` بعد أوّل رسم — كان التبويب يقرأ
       * «الرئيسية» لا اسم التطبيق، والصفحة المحفوظة في المفضّلة تُسمّى
       * باسم شاشةٍ لا باسم برنامج. فنكتبه هنا بدل أن نتركه له.
       */
      documentTitle={{
        formatter: (options, route) => {
          const screen = options?.title ?? route?.name;
          return screen && screen !== APP_NAME
            ? `${screen} · ${APP_NAME}`
            : APP_NAME;
        },
      }}>
      <Stack.Navigator
        screenOptions={{
          headerTitleAlign: 'center',
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: 'IBMPlexSansArabic_600SemiBold', fontSize: 17, color: palette.text },
          headerStyle: { backgroundColor: palette.surface },
          headerTintColor: palette.text,
          contentStyle: { backgroundColor: palette.base },
        }}>
        <Stack.Screen
          name="Tabs"
          component={TabsNavigator}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Archive"
          component={ArchiveScreen}
          options={{ title: 'الأرشيف' }}
        />
        <Stack.Screen
          name="Profile"
          component={ProfileScreen}
          options={{ title: 'الملف الشخصي' }}
        />
        <Stack.Screen
          name="ContactProfile"
          component={ContactProfileScreen}
          options={{ title: 'ملف جهة الاتصال' }}
        />
        <Stack.Screen
          name="AddTransaction"
          component={AddTransactionScreen}
          options={{ title: 'إضافة حركة', presentation: 'modal' }}
        />
        <Stack.Screen
          name="AddContact"
          component={AddContactScreen}
          options={{ title: 'جهة اتصال جديدة', presentation: 'modal' }}
        />
        <Stack.Screen
          name="AddEvent"
          component={AddEventScreen}
          options={{ title: 'مناسبة جديدة', presentation: 'modal' }}
        />
        <Stack.Screen
          name="SmartInput"
          component={SmartInputScreen}
          options={{ title: 'إدخال ذكي', presentation: 'modal' }}
        />
        <Stack.Screen
          name="ScanReceipt"
          component={ScanReceiptScreen}
          options={{ title: 'قراءة إيصال', presentation: 'modal' }}
        />
        <Stack.Screen
          name="EventLedger"
          component={EventLedgerScreen}
          options={{ title: 'دفتر المناسبة' }}
        />
        <Stack.Screen
          name="EventParticipants"
          component={EventParticipantsScreen}
          options={{ title: 'المشاركون', presentation: 'modal' }}
        />
        <Stack.Screen
          name="EventMembers"
          component={EventMembersScreen}
          options={{ title: 'أعضاء المناسبة' }}
        />
        <Stack.Screen
          name="JoinEvent"
          component={JoinEventScreen}
          options={{ title: 'انضمام إلى مناسبة', presentation: 'modal' }}
        />
        <Stack.Screen
          name="AddSharedExpense"
          component={AddSharedExpenseScreen}
          options={{ title: 'مصروف جماعي', presentation: 'modal' }}
        />
      </Stack.Navigator>

      {/*
        بجوار المتنقّل لا داخل شاشة: الزرّ يظهر فوق كل الشاشات، وسجلّ
        المحادثة ينجو من الانتقال بينها. التنقّل من هنا يمرّ على
        navigationRef لأن سياق `useNavigation` لا يصل إلى هذا الموضع.
      */}
      <AssistantLauncher />
    </NavigationContainer>
  );
}
