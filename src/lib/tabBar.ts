import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** ارتفاع شريط التبويب العائم (يطابق `tabBarStyle.height`). */
export const TAB_BAR_HEIGHT = 76;
/** أدنى مسافة بين الشريط وأسفل الشاشة حين لا توجد منطقة آمنة. */
export const TAB_BAR_MIN_MARGIN = 12;
/** فسحة بين آخر عنصر والشريط. */
export const TAB_BAR_CLEARANCE = 16;

/** هامش الشريط السفلي: المنطقة الآمنة أو الأدنى. */
export function tabBarMarginBottom(safeBottom: number): number {
  return Math.max(safeBottom, TAB_BAR_MIN_MARGIN);
}

/** الحشوة السفلية التي تحتاجها قائمة داخل التبويبات حتى لا يغطي الشريط آخرها. */
export function tabBarInset(safeBottom: number): number {
  return TAB_BAR_HEIGHT + tabBarMarginBottom(safeBottom) + TAB_BAR_CLEARANCE;
}

/**
 * مصدر واحد لحشوة الشريط العائم. يُستعمل في شاشات التبويبات فقط:
 * الشاشات خارجها (stack) لا شريط فيها.
 */
export function useTabBarInset(): number {
  return tabBarInset(useSafeAreaInsets().bottom);
}
