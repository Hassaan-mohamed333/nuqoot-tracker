import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, Field, Sheet } from '@/components/ui';
import { reportError } from '@/lib/alerts';
import {
  checkContactFields,
  contactFieldErrors,
  type ContactFieldErrors,
  type ContactPatch,
} from '@/lib/validateEntities';
import { ValidationError } from '@/lib/validation';
import type { Contact } from '@/types';

interface ContactEditSheetProps {
  /** جهة الاتصال المطلوب تعديلها؛ `null` يُبقي الورقة مغلقة. */
  contact: Contact | null;
  onClose: () => void;
  onSave: (contactId: string, updates: ContactPatch) => Promise<unknown>;
}

/** ورقة تعديل جهة اتصال: الاسم، الهاتف، صلة القرابة، الملاحظات. */
export function ContactEditSheet({
  contact,
  onClose,
  onSave,
}: ContactEditSheetProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<ContactFieldErrors>({});

  useEffect(() => {
    if (!contact) return;
    setFullName(contact.full_name);
    setPhone(contact.phone ?? '');
    setRelation(contact.relation ?? '');
    setNotes(contact.notes ?? '');
    setErrors({});
  }, [contact]);

  const nameValid = fullName.trim().length >= 2;

  /**
   * يفحص الحقل عند الخروج منه، لو تغيّر فقط: القيمة المحفوظة من قبل لا
   * تُرسل عند الحفظ، فلا يُشتكى منها.
   */
  function checkField(field: keyof ContactFieldErrors, value: string) {
    const changed = value.trim() !== (contact?.[field] ?? '');
    const message = changed
      ? checkContactFields({ [field]: value })[field]
      : undefined;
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

  async function handleSave() {
    if (!contact || !nameValid || saving) return;

    const updates: ContactPatch = {};
    const nextName = fullName.trim();
    if (nextName !== contact.full_name) updates.full_name = nextName;

    const nextPhone = phone.trim() || null;
    if (nextPhone !== (contact.phone ?? null)) updates.phone = nextPhone;

    const nextRelation = relation.trim() || null;
    if (nextRelation !== (contact.relation ?? null)) {
      updates.relation = nextRelation;
    }

    const nextNotes = notes.trim() || null;
    if (nextNotes !== (contact.notes ?? null)) updates.notes = nextNotes;

    if (Object.keys(updates).length === 0) {
      onClose();
      return;
    }

    const found = checkContactFields(updates);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await onSave(contact.id, updates);
      onClose();
    } catch (error) {
      const fields =
        error instanceof ValidationError ? contactFieldErrors(error.issues) : {};
      if (Object.keys(fields).length > 0) setErrors(fields);
      else reportError('تعذّر حفظ التعديل', error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      visible={contact !== null}
      onClose={onClose}
      title="تعديل جهة الاتصال"
      dismissable={!saving}>
      <Field
        label="الاسم"
        value={fullName}
        onChangeText={(value) => edit('full_name', setFullName, value)}
        onBlur={() => checkField('full_name', fullName)}
        error={errors.full_name}
      />
      <Field
        label="رقم الهاتف"
        value={phone}
        onChangeText={(value) => edit('phone', setPhone, value)}
        onBlur={() => checkField('phone', phone)}
        error={errors.phone}
        keyboardType="phone-pad"
        placeholder="اختياري"
        className="mt-4"
      />
      <Field
        label="صلة القرابة"
        value={relation}
        onChangeText={(value) => edit('relation', setRelation, value)}
        onBlur={() => checkField('relation', relation)}
        error={errors.relation}
        placeholder="اختياري"
        className="mt-4"
      />
      <Field
        label="ملاحظات"
        value={notes}
        onChangeText={(value) => edit('notes', setNotes, value)}
        onBlur={() => checkField('notes', notes)}
        error={errors.notes}
        placeholder="اختياري"
        multiline
        className="mt-4"
      />

      <View className="mt-5 flex-row">
        <Button
          title="حفظ"
          onPress={() => void handleSave()}
          disabled={!nameValid}
          loading={saving}
          block={false}
          className="flex-1"
        />
        <View className="w-3" />
        <Button
          title="إلغاء"
          variant="outline"
          onPress={onClose}
          disabled={saving}
          block={false}
          className="flex-1"
        />
      </View>
    </Sheet>
  );
}
