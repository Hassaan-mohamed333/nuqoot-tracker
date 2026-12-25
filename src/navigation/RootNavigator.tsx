import { HeaderBackButton } from '@react-navigation/elements';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { CalendarDays, Home, Sparkles, Users } from 'lucide-react-native';
import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AssistantLauncher, openAssistant } from '@/components/Assistant';
import { Icon } from '@/components/ui/Icon';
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
import { FONT_SANS_SEMIBOLD } from '@/lib/typography';
import { TAB_BAR_HEIGHT, tabBarMarginBottom } from '@/lib/tabBar';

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

/** أيقونة التبويب، وتحت النشط منها خطّ `cover` بسماكة 2px. */
function TabIcon({
  focused,
  children,
}: {
  focused: boolean;
  children: React.ReactNode;
}) {
  return (
    <View className="items-center justify-center">
      {children}
      <View className={`mt-1 h-[2px] w-6 ${focused ? 'bg-cover' : 'bg-transparent'}`} />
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
         * التبويب النشط يُعلَّم بخطّ `cover` تحت أيقونته (داخل `TabIcon`)
         * لا بتعبئة خلفية. والتسمية النشطة حبرية لا ذهبية: الذهب على سطح فاتح تباينه
         * ‎1.4:1‎ فلا يصلح لوناً لنصّ.
         */
        tabBarActiveTintColor: palette.ink,
        tabBarInactiveTintColor: palette.inkSoft,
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
          marginBottom: tabBarMarginBottom(insets.bottom),
          height: TAB_BAR_HEIGHT,
          borderRadius: 12,
          // الفصل عن الصفحة بحدّ 1px `rule-strong` لا بظلّ (DESIGN.md: لا ظلّ
          // على السطوح)؛ `card` و`paper` متقاربان فلا يكفي فرق اللون.
          borderWidth: 1,
          borderColor: palette.ruleStrong,
          paddingBottom: 10,
          paddingTop: 10,
          backgroundColor: palette.card,
          // `elevation: 0` صريحة: المكتبة تعطي الشريط ظلّاً افتراضياً على Android.
          elevation: 0,
          shadowOpacity: 0,
          overflow: 'hidden',
        },
        // يمنع أي تعبئة من تجاوز استدارة الشريط العائم.
        tabBarItemStyle: { borderRadius: 12 },
      }}>
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: 'الرئيسية',
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused}>
              <Icon as={Home} size={24} tone={focused ? 'ink' : 'ink-soft'} />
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
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused}>
              <Icon as={Users} size={24} tone={focused ? 'ink' : 'ink-soft'} />
            </TabIcon>
          ),
        }}
      />
      <Tab.Screen
        name="Events"
        component={EventsScreen}
        options={{
          title: 'المناسبات',
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused}>
              <Icon as={CalendarDays} size={24} tone={focused ? 'ink' : 'ink-soft'} />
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
            tabBarIcon: () => (
              <TabIcon focused={false}>
                <Icon as={Sparkles} size={24} tone="ink-soft" />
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
      primary: palette.ink,
      background: palette.paper,
      card: palette.card,
      text: palette.ink,
      border: palette.ruleStrong,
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
        screenOptions={({ navigation }) => ({
          /*
           * زرّ الرجوع على الويب 44×44 (كان 30×30). نفس الزرّ ونفس الأيقونة،
           * والعنوان لا يتحرّك لأن الهيدر يوسّطه مطلقاً. على الجوال الهيدر أصلي
           * بهدف لمس نظامي، فلا نستبدله.
           */
          headerLeft:
            Platform.OS === 'web'
              ? (props) =>
                  props.canGoBack ? (
                    <HeaderBackButton
                      {...props}
                      onPress={navigation.goBack}
                      style={{ minWidth: 44, minHeight: 44, marginVertical: 0 }}
                    />
                  ) : null
              : undefined,
          headerTitleAlign: 'center',
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: FONT_SANS_SEMIBOLD, fontSize: 17, color: palette.ink },
          headerStyle: { backgroundColor: palette.card },
          headerTintColor: palette.ink,
          contentStyle: { backgroundColor: palette.paper },
        })}>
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
