import { Alexandria_700Bold } from '@expo-google-fonts/alexandria';
import {
  IBMPlexMono_400Regular,
  IBMPlexMono_600SemiBold,
} from '@expo-google-fonts/ibm-plex-mono';
import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
} from '@expo-google-fonts/ibm-plex-sans-arabic';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import './global.css';

// يسجّل مكوّنات Reanimated لدى NativeWind قبل رسم أي شاشة، وإلا أُهمل
// `className` على أوّل عنصر متحرّك يُركَّب.
import '@/components/motion/animated';
import { PolicyGate } from '@/components/PolicyConsent';
import { startInviteCapture } from '@/lib/pendingInvite';
import { AppGate } from '@/navigation/AppGate';
import { AuthProvider } from '@/store/AuthProvider';
import { ToastProvider } from '@/store/ToastProvider';

export default function App() {
  // رابط الدعوة يُلتقط عند الإقلاع قبل شاشة الدخول: إعادة التحميل بعد Google تمحو الذاكرة.
  useEffect(() => startInviteCapture(), []);

  const [fontsLoaded] = useFonts({
    Alexandria_700Bold,
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexMono_400Regular,
    IBMPlexMono_600SemiBold,
  });

  // لا شجرة تطبيق قبل الخطوط: شاشة فاضية بلون الورق، لا spinner.
  if (!fontsLoaded) return <View className="flex-1 bg-paper" />;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        {/* أرضية فاتحة دائماً، فأيقونات الشريط داكنة دائماً. */}
        <StatusBar style="dark" />
        {/* على الويب الواسع يُحصر التطبيق في عمود بعرض هاتف كبير؛ بدونه
            تتمدّد البطاقة والإجراءات على عرض الشاشة كلّه (1280px). */}
        <View
          className="flex-1 bg-paper"
          style={
            Platform.OS === 'web'
              ? { width: '100%', maxWidth: 560, alignSelf: 'center' }
              : undefined
          }>
          <ToastProvider>
            <PolicyGate>
              <AppGate />
            </PolicyGate>
          </ToastProvider>
        </View>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
