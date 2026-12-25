import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button, Card, Field, Screen } from '@/components/ui';
import { isContactPickerSupported, pickDeviceContact } from '@/lib/contactPicker';
import { reportError } from '@/lib/alerts';
import { findDuplicateContact, type CreateContactInput } from '@/lib/repository';
import {
  checkContactFields,
  contactFieldErrors,
  type ContactFieldErrors,
} from '@/lib/validateEntities';
import { ValidationError } from '@/lib/validation';
import type { RootStackParamList } from '@/navigation/types';
import { useLedger } from '@/store/LedgerProvider';
import { useToast } from '@/store/ToastProvider';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type AddContactRoute = RouteProp<RootStackParamList, 'AddContact'>;

/** حقل الرقم من اليسار لليمين. `dir` يفهمه الويب، وليس ضمن أنواع TextInput. */
const LTR_INPUT = { dir: 'ltr' };

/** اقتراحات سريعة لصلة القرابة، والحقل يظل حراً. */
const RELATION_SUGGESTIONS = [
  'قريب',
  'صديق',
  'جار',
  'زميل',
  'صديق العائلة',
];

/** شاشة إضافة جهة اتصال جديدة. */
export function AddContactScreen() {
  const navigation = useNavigation<Navigation>();
  const { params } = useRoute<AddContactRoute>();
  const { addContact, contacts } = useLedger();
  const toast = useToast();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const [pickedFromPhone, setPickedFromPhone] = useState(false);
  const [errors, setErrors] = useState<ContactFieldErrors>({});

  const isValid = fullName.trim().length >= 2;
  // الرقم الذي نُبّه المستخدم إلى تكراره؛ تغيير الرقم يُسقط التنبيه.
  const [warnedPhone, setWarnedPhone] = useState<string | null>(null);
  const duplicate =
    warnedPhone === phone ? findDuplicateContact(contacts, phone) : null;

  /** يفحص الحقل عند الخروج منه. */
  function checkField(field: keyof ContactFieldErrors, value: string) {
    const message = checkContactFields({ [field]: value })[field];
    setErrors((current) => ({ ...current, [field]: message }));
  }

  /** يكتب القيمة ويُخفي خطأ الحقل إلى أن يخرج منه المستخدم. */
  function edit(
    field: keyof ContactFieldErrors,
    setValue: (value: string) => void,
    value: string,
  ) {
    setValue(value);
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  /** يفتح دفتر هاتف المستخدم ويملأ الاسم والرقم من الجهة المختارة. */
  async function pickFromPhone() {
    if (picking) return;
    setPicking(true);
    try {
      const picked = await pickDeviceContact();
      if (!picked) return;
      if (picked.name) edit('full_name', setFullName, picked.name);
      edit('phone', setPhone, picked.phone);
      setPickedFromPhone(true);
    } catch (error) {
      reportError('تعذّر فتح جهات الاتصال', error);
    } finally {
      setPicking(false);
    }
  }

  async function handleSave(allowDuplicate = false) {
    if (!isValid || saving) return;
    const found = checkContactFields({
      full_name: fullName,
      phone,
      relation,
      notes,
    });
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (!allowDuplicate && findDuplicateContact(contacts, phone)) {
      setWarnedPhone(phone);
      return;
    }
    setSaving(true);
    try {
      const input: CreateContactInput = {
        full_name: fullName,
        phone,
        relation,
        notes,
        allowDuplicate,
      };
      const created = await addContact(input);
      toast.show({ message: 'أُضيفت جهة الاتصال' });

      // عند القدوم من شاشة الحركة نعود إليها ونختار الجهة الجديدة مباشرة.
      if (params?.returnTo === 'AddTransaction') {
        navigation.navigate('AddTransaction', { contactId: created.id });
      } else {
        navigation.goBack();
      }
    } catch (error) {
      const fields =
        error instanceof ValidationError ? contactFieldErrors(error.issues) : {};
      if (Object.keys(fields).length > 0) setErrors(fields);
      else reportError('تعذّر الحفظ', error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen
      footer={
        duplicate ? (
          <View className="gap-2">
            <Card variant="recess" animate={false} className="gap-1">
              <Text className="text-center text-sm font-sans-semibold text-debit">
                الاسم ده موجود بالفعل
              </Text>
              <Text className="text-center text-caption text-ink-soft">
                {duplicate.full_name} — {duplicate.phone}
              </Text>
            </Card>
            <Button
              title="افتح الملف"
              onPress={() =>
                navigation.replace('ContactProfile', { contactId: duplicate.id })
              }
              disabled={saving}
              size="lg"
            />
            <Button
              title="أضيف نسخة"
              variant="outline"
              onPress={() => void handleSave(true)}
              disabled={!isValid || saving}
              loading={saving}
            />
          </View>
        ) : (
          <Button
            title="حفظ جهة الاتصال"
            onPress={() => void handleSave()}
            disabled={!isValid || saving}
            loading={saving}
            disabledReason={!isValid ? 'اكتب اسماً من حرفين على الأقل لإكمال الحفظ' : undefined}
            size="lg"
          />
        )
      }>
      <Text className="mb-4 text-right text-caption text-ink-faint">
        ستُسجَّل جهة اتصال جديدة في الكراسة.
      </Text>
      {isContactPickerSupported() ? (
        <>
          <Button
            title="اختيار من جهات الهاتف"
            variant="outline"
            onPress={() => void pickFromPhone()}
            loading={picking}
            className="mb-2"
          />
          <Text className="mb-6 text-center text-caption text-ink-soft">
            {pickedFromPhone
              ? 'تمّت تعبئة الاسم والرقم من هاتفك. راجعهما ثم احفظ.'
              : 'أو اكتب البيانات بنفسك بالأسفل.'}
          </Text>
        </>
      ) : null}

      <Field
        label="الاسم"
        value={fullName}
        onChangeText={(value) => edit('full_name', setFullName, value)}
        onBlur={() => checkField('full_name', fullName)}
        error={errors.full_name}
        placeholder="الاسم كاملاً"
      />
      <Field
        {...LTR_INPUT}
        inputClassName="!text-left font-mono text-ink"
        label="رقم الهاتف (اختياري)"
        className="mt-4"
        value={phone}
        onChangeText={(value) => edit('phone', setPhone, value)}
        onBlur={() => checkField('phone', phone)}
        error={errors.phone}
        keyboardType="phone-pad"
        placeholder="01xxxxxxxxx"
      />
      <Field
        label="صلة القرابة (اختياري)"
        className="mt-4"
        value={relation}
        onChangeText={(value) => edit('relation', setRelation, value)}
        onBlur={() => checkField('relation', relation)}
        error={errors.relation}
        placeholder="مثال: ابن العم"
      />
      <View className="gap-2 mt-2 flex-row flex-wrap">
        {RELATION_SUGGESTIONS.map((suggestion) => (
          <Pressable
            key={suggestion}
            onPress={() => edit('relation', setRelation, suggestion)}
            accessibilityRole="button"
            accessibilityState={{ selected: relation === suggestion }}
            className={`h-11 items-center justify-center rounded-[8px] border px-4 ${
              relation === suggestion
                ? 'border-cover-deep bg-cover/20'
                : 'border-rule-strong bg-card'
            }`}>
            <Text
              className={`text-sm font-sans-semibold ${
                relation === suggestion ? 'text-ink' : 'text-ink-soft'
              }`}>
              {suggestion}
            </Text>
          </Pressable>
        ))}
      </View>

      <Field
        label="ملاحظات (اختياري)"
        className="mt-4"
        value={notes}
        onChangeText={(value) => edit('notes', setNotes, value)}
        onBlur={() => checkField('notes', notes)}
        error={errors.notes}
        placeholder="أي تفاصيل تساعدك على تذكّره"
      />
    </Screen>
  );
}
