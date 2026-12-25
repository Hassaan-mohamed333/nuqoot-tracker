/** مدة بقاء الرسالة. مع «تراجع» أطول: القراءة ثم القرار تحتاج وقتاً. */
export const TOAST_MS = 4000;
export const TOAST_UNDO_MS = 7000;

export function toastDuration(hasUndo: boolean): number {
  return hasUndo ? TOAST_UNDO_MS : TOAST_MS;
}

export interface ToastOptions {
  message: string;
  /** إن وُجد يظهر زرّ «تراجع»؛ يُنفَّذ عند الضغط ويُبلَّغ خطؤه. */
  undo?: () => Promise<unknown>;
}

export interface ToastState extends ToastOptions {
  id: number;
}
