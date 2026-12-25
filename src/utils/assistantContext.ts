import { namesMentionedIn } from '@/utils/contactMatch';

/**
 * ما يغادر الجهاز مع كل دورة من المساعد: أدنى ما يحتاجه الفهم.
 * قوائم الجهات والمناسبات الكاملة لا تُرسَل أبداً.
 */

/** أقصى عدد دورات في السجلّ المرسَل. الأقدم يُسقَط. */
export const MAX_HISTORY_TURNS = 6;

/** أقصى عدد أسماء جهات تُرسَل: ما ذكرته الرسالة الحالية فقط. */
export const MAX_ASSISTANT_NAMES = 10;

export interface HistoryTurn {
  role: 'user' | 'model';
  text?: string;
  functionCall?: unknown;
  functionResponse?: unknown;
}

/**
 * آخر `max` دورات، بشرط أن يبدأ السجلّ بدورة مستخدم نصّية. القصّ الأعمى
 * قد يترك ردّ أداة بلا النداء الذي سبقه، أو ردّ نموذج بلا سؤال، وGemini
 * يرفض سجلّاً كهذا.
 */
export function trimHistory<T extends HistoryTurn>(
  turns: readonly T[],
  max: number = MAX_HISTORY_TURNS,
): T[] {
  const tail = turns.slice(-max);
  const firstUser = tail.findIndex(
    (turn) => turn.role === 'user' && Boolean(turn.text) && !turn.functionResponse,
  );
  return firstUser < 0 ? [] : tail.slice(firstUser);
}

export interface OpenEvent {
  id: string;
  title: string;
}

export interface MinimalAssistantContext {
  contactNames: string[];
  openEvent?: OpenEvent;
}

/**
 * سياق الدورة: الأسماء التي ذكرتها الرسالة الحالية (حتى عشرة)، والمناسبة
 * المفتوحة الآن إن وُجدت (المعرّف والعنوان فقط).
 */
export function buildAssistantContext(input: {
  message: string;
  contactNames: readonly string[];
  openEvent?: OpenEvent | null;
}): MinimalAssistantContext {
  return {
    contactNames: namesMentionedIn(input.message, input.contactNames, MAX_ASSISTANT_NAMES),
    ...(input.openEvent
      ? { openEvent: { id: input.openEvent.id, title: input.openEvent.title } }
      : {}),
  };
}
