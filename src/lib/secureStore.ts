import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupportedStorage } from '@supabase/supabase-js';

/**
 * مخزن جلسة Supabase على الهاتف، مشفّر بمخزن النظام.
 *
 * رمز الوصول ورمز التجديد كانا في AsyncStorage نصّاً صريحاً: جهاز مسروق أو
 * نسخة احتياطية = الدفتر كله. هنا تُحفظ في `expo-secure-store` (Keychain في
 * iOS، Keystore في أندرويد).
 *
 * SecureStore يرفض قيمة تتجاوز ~2 كيلو على أندرويد، والجلسة (الرمزان +
 * كائن المستخدم) تتجاوزها. فتُقطَّع القيمة إلى أجزاء صغيرة كلها في
 * SecureStore، بدل ترك جزء من الجلسة (فيه بريد المستخدم) في تخزين عادي.
 * بنية التخزين: `<key>` = عدد الأجزاء، و`<key>.<i>` = الجزء i.
 *
 * ترحيل: من ثبّت نسخة قديمة جلسته في AsyncStorage. أول قراءة تنقلها إلى
 * SecureStore وتمسح الأصل، فلا يخرج أحد من حسابه بسبب التحديث.
 */

const CHUNK_SIZE = 1500;

type SecureStoreModule = typeof import('expo-secure-store');

/** استيراد كسول: الوحدة لا تُحمَّل على الويب ولا في اختبارات node. */
function nativeStore(): Promise<SecureStoreModule> {
  return import('expo-secure-store');
}

function chunkKey(key: string, index: number): string {
  return `${key}.${index}`;
}

async function removeChunks(
  store: SecureStoreModule,
  key: string,
): Promise<void> {
  const meta = await store.getItemAsync(key);
  const count = meta === null ? 0 : Number.parseInt(meta, 10);
  if (Number.isFinite(count) && count > 0) {
    for (let i = 0; i < count; i += 1) {
      await store.deleteItemAsync(chunkKey(key, i));
    }
  }
  await store.deleteItemAsync(key);
}

async function readSecure(
  store: SecureStoreModule,
  key: string,
): Promise<string | null> {
  const meta = await store.getItemAsync(key);
  if (meta === null) return null;
  const count = Number.parseInt(meta, 10);
  if (!Number.isFinite(count) || count < 1) return null;

  let value = '';
  for (let i = 0; i < count; i += 1) {
    const part = await store.getItemAsync(chunkKey(key, i));
    // جزء ناقص = قيمة تالفة: أفضل أن تُعدّ غائبة من أن تُسلَّم مبتورة.
    if (part === null) return null;
    value += part;
  }
  return value;
}

async function writeSecure(
  store: SecureStoreModule,
  key: string,
  value: string,
): Promise<void> {
  // تنظيف القديم أولاً كي لا تبقى أجزاء يتيمة إن قصُر الجديد.
  await removeChunks(store, key);
  const parts: string[] = [];
  for (let i = 0; i < value.length; i += CHUNK_SIZE) {
    parts.push(value.slice(i, i + CHUNK_SIZE));
  }
  if (parts.length === 0) parts.push('');
  for (let i = 0; i < parts.length; i += 1) {
    await store.setItemAsync(chunkKey(key, i), parts[i]);
  }
  // العدّاد آخراً: انقطاع في المنتصف لا يترك قيمة تبدو كاملة.
  await store.setItemAsync(key, String(parts.length));
}

/** محوّل التخزين الذي يمرَّر إلى `auth.storage` على أندرويد وiOS. */
export const secureAuthStorage: SupportedStorage = {
  async getItem(key) {
    const store = await nativeStore();
    const secure = await readSecure(store, key);
    if (secure !== null) return secure;

    // ترحيل من AsyncStorage القديم.
    const legacy = await AsyncStorage.getItem(key);
    if (legacy === null) return null;
    await writeSecure(store, key, legacy);
    await AsyncStorage.removeItem(key);
    return legacy;
  },

  async setItem(key, value) {
    const store = await nativeStore();
    await writeSecure(store, key, value);
    // لا نسخة نصّية تبقى بعد التحديث.
    await AsyncStorage.removeItem(key);
  },

  async removeItem(key) {
    const store = await nativeStore();
    await removeChunks(store, key);
    await AsyncStorage.removeItem(key);
  },
};
