import React, { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, Field } from '@/components/ui';
import { notify, reportError } from '@/lib/alerts';
import { useAuth } from '@/store/AuthProvider';

type Mode = 'closed' | 'email' | 'password';

/**
 * تغيير البريد وكلمة المرور من الإعدادات، لمن يدخل بكلمة مرور.
 * كلا الطلبين يطلب كلمة المرور الحالية؛ البريد الجديد يحتاج ضغط رابط التأكيد.
 */
export function CredentialForms() {
  const { changeEmail, changePassword } = useAuth();
  const [mode, setMode] = useState<Mode>('closed');
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState('');
  const [nextEmail, setNextEmail] = useState('');
  const [nextPassword, setNextPassword] = useState('');

  function close() {
    setMode('closed');
    setCurrent('');
    setNextEmail('');
    setNextPassword('');
  }

  async function submitEmail() {
    if (busy) return;
    setBusy(true);
    try {
      const address = await changeEmail(current, nextEmail);
      close();
      notify(
        'أرسلنا رابط التأكيد',
        `أرسلنا رسالة إلى بريدك الحالي وأخرى إلى ${address}. افتح الاثنتين واضغط رابط التأكيد في كل منهما لإتمام التغيير. بريدك الحالي يبقى كما هو حتى تؤكّد من العنوانين.`,
      );
    } catch (error) {
      reportError('تعذّر تغيير البريد', error);
    } finally {
      setBusy(false);
    }
  }

  async function submitPassword() {
    if (busy) return;
    setBusy(true);
    try {
      await changePassword(current, nextPassword);
      close();
      notify('تم تغيير كلمة المرور', 'استعمل كلمة المرور الجديدة في دخولك القادم.');
    } catch (error) {
      reportError('تعذّر تغيير كلمة المرور', error);
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'closed') {
    return (
      <View className="gap-2 flex-row flex-wrap">
        <Button title="تغيير البريد" variant="outline" size="sm" onPress={() => setMode('email')} />
        <Button
          title="تغيير كلمة المرور"
          variant="outline"
          size="sm"
          onPress={() => setMode('password')}
        />
      </View>
    );
  }

  return (
    <View className="gap-3">
      <Text className="text-right text-sm font-sans-semibold text-ink">
        {mode === 'email' ? 'تغيير البريد' : 'تغيير كلمة المرور'}
      </Text>
      <Field
        label="كلمة المرور الحالية"
        value={current}
        onChangeText={setCurrent}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
      />
      {mode === 'email' ? (
        <Field
          label="البريد الجديد"
          value={nextEmail}
          onChangeText={setNextEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="name@example.com"
        />
      ) : (
        <Field
          label="كلمة المرور الجديدة"
          value={nextPassword}
          onChangeText={setNextPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
        />
      )}
      <View className="gap-2 flex-row">
        <Button
          title={mode === 'email' ? 'أرسل رابط التأكيد' : 'احفظ كلمة المرور'}
          size="sm"
          onPress={() => void (mode === 'email' ? submitEmail() : submitPassword())}
          loading={busy}
          disabled={
            current.length === 0 ||
            (mode === 'email' ? nextEmail.trim().length === 0 : nextPassword.length === 0)
          }
          disabledReason="املأ الحقول لإكمال التغيير"
        />
        <Button title="إلغاء" variant="outline" size="sm" onPress={close} disabled={busy} />
      </View>
    </View>
  );
}
