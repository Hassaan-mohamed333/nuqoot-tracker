# App review notes — الكراسة الصفرا (`com.hassaanmohamed.karrasa`)

> For the app owner: the block between the two lines below is the text to paste into
> **Google Play Console → Monitor and improve → Policy and programs → App content → Sign-in details** (source: https://support.google.com/googleplay/android-developer/answer/9859455)
> and **App Store Connect → Notes for Review** (source: https://developer.apple.com/app-store/review/guidelines/, guideline 2.3.1(a); guideline 2.1(a) requires demo account info for apps with a login. The exact name of Apple's credentials field is not on that page, so it is not stated here).
> Replace `<REVIEW_EMAIL>` and `<REVIEW_PASSWORD>` **only inside the console form**. Never write the real password in this file or anywhere in the repo.
> How the account and its data are created: `docs/ops.md` → «حساب المراجعة».
> Evidence for every statement is in the table at the end of this file.

---

**Sign-in**

- Email: `<REVIEW_EMAIL>`
- Password: `<REVIEW_PASSWORD>`
- On the first screen tap «تسجيل الدخول» (Sign in), enter the email and password, and tap «تسجيل الدخول» again. Do not use «إنشاء حساب» (Create account) or the Google button.
- The account already contains sample data: 3 people, 5 entries, 1 upcoming event with 3 participants, and 1 shared expense with a receipt path attached.

**What the app is**

- A personal record book for "nuqoot": the gift money people exchange at weddings, births, graduations and similar occasions in Egypt. The user writes down who gave them how much, and what they gave to others, so they can return the favour later.
- The people in the book are people the user already knows personally (family, friends, colleagues). They are entered by the user and are not app accounts.
- **Amounts are records only.** The app does not send, receive, hold or transfer money. There are no payments, no in-app purchases, no bank or card details, and no payment SDK.

**Things you will see on first launch**

1. A usage-policy screen. Tap «موافق وبدء الاستخدام» (Agree and start). It is shown once per device.
2. The sign-in screen (above).
3. The first time you use an AI feature (assistant or receipt scan) the app asks for consent before anything is sent to an external AI service. Tap «أوافق على الإرسال» to continue, or «لا، سأُكمل يدوياً» to decline and keep using the app manually.

**Features that need an internet connection**

- All data is stored on our server (Supabase), so signing in and loading the book need internet.
- **Assistant replies, smart text/voice input, and receipt scanning** are processed by our server, which calls Google Gemini. They need internet. A small on-device parser handles some simple commands, but full assistant replies come from the server.
- Each AI reply has a button to report it as inappropriate.

**Events are invite-only. There is no public content.**

- An event is private to its creator. Other users can only see it after the owner creates an invite code and shares it with them outside the app (e.g. copies it into a chat).
- The code is shown once, expires (max 14 days) and has a limited number of uses.
- There is no public feed, no search for other users, no profiles visible to strangers, and no chat. Members of one event only see that event's participants, shared expenses and shares. Personal contacts and personal entries are never visible to anyone else.
- The owner can remove a member and block them from joining their events again.

**Language and main screens**

The interface is in **Arabic only**, right-to-left. Main screens (bottom tabs from right to left):

| Tab (Arabic label) | English | What it shows |
|---|---|---|
| الرئيسية | Home | Balance summary, latest entries, upcoming events, and quick actions: «حركة» (new entry), «إدخال ذكي» (smart input), «إيصال» (scan receipt), «مناسبة» (new event). Profile and Archive icons are at the top. |
| الجهات | Contacts | The people in the book, each with their own balance. Tap a person to see their entries. |
| المناسبات | Events | Upcoming and past events. The «+» icon creates an event; the people icon joins an event with an invite code. Tap the sample event «فرح أحمد سمير» to see its shared ledger, participants and «الأعضاء والدعوة» (members and invite). |
| المساعد | Assistant | Opens the AI assistant (needs internet, asks for consent first). |

Other screens: «الملف الشخصي» (Profile), which contains «تصدير بياناتي» (export my data) and, under «الخصوصية» (Privacy), «حذف حسابي» (delete my account). Also «الأرشيف» (Archive) for archived entries and people.

**Please do not delete the review account** (Profile → الخصوصية → حذف حسابي) unless you are testing account deletion. Deleting it removes the sample data.

---

## Evidence (for the owner, do not paste)

| Statement | Where it comes from |
|---|---|
| Email/password sign-in | `src/store/AuthProvider.tsx` → `signInWithPassword` (`signInWithEmail`) |
| Sign-in button label «تسجيل الدخول», password reset link | `src/screens/AuthScreen.tsx` (`mode === 'signIn'`, button `title`) |
| Sample data: 3 contacts, 5 transactions, upcoming event, 3 participants, 1 expense with `receipt_url` | `supabase/seed-review-account.sql` |
| Data is loaded from the server after sign-in; no session → sign-in screen | `src/navigation/AppGate.tsx` (`!authDisabled && !session` → `AuthScreen`) |
| Policy screen once per device, button «موافق وبدء الاستخدام» | `App.tsx` (`PolicyGate`), `src/components/PolicyConsent.tsx` (`PolicyGate`, `hasAcceptedPolicy(store)`), `src/lib/policy.ts` (`POLICY_CTA`) |
| AI consent before sending, accept/decline labels | `src/components/AiConsentGate.tsx`, used in `src/components/Assistant/AssistantModal.tsx` and `src/screens/ScanReceiptScreen.tsx`; labels `AI_CONSENT_ACCEPT` / `AI_CONSENT_DECLINE` in `src/lib/policy.ts` |
| AI goes through our server to Gemini | `docs/play-data-safety.md` §2 (`supabase/functions/_shared/gemini.ts`, `src/lib/ai.ts`) |
| On-device parser for simple commands; full replies need the server | `src/lib/gemini.ts` (`isAssistantAvailable` returns `true`; comment on the local parser; `isModelReachable` = `isSupabaseReady()`) |
| Report button on AI replies | `src/components/Assistant/ReportAiButton.tsx`, table `ai_reports` in `supabase/schema.sql` |
| No payments / no payment SDK | `package.json` (no payment library), `docs/play-data-safety.md` §3 (Financial info row) |
| Events private, readable by members only | `supabase/schema.sql`: `events_owner`, `events_member_read` (`is_event_member`) |
| Invite code shown once, hashed, expires ≤14 days, limited uses | `supabase/schema.sql`: `event_invites` (`code_hash`, `max_uses`), `create_event_invite` (`least(..., 24 * 14)` hours); `src/screens/EventMembersScreen.tsx` («لا يُعرض الكود مرة أخرى…») |
| Contacts and personal entries never shared with event members | `supabase/schema.sql`: `contacts_owner`, `transactions_owner`, and the comment above `event_members` («ما يبقى خاصاً دائماً…») |
| Remove member + block | `supabase/schema.sql`: `event_members_remove`, `user_blocks`, block check in `join_event_by_code`; UI: `src/screens/EventParticipantsScreen.tsx` (`blockUser`) |
| Tabs and labels | `src/navigation/RootNavigator.tsx` (Home «الرئيسية», Contacts `tabBarLabel` «الجهات», Events «المناسبات», Assistant «المساعد») |
| Home quick actions | `src/screens/HomeScreen.tsx` (`QUICK_ACTIONS`), Archive/Profile buttons (`navigate('Archive')`, `navigate('Profile')`) |
| Events screen icons | `src/screens/EventsScreen.tsx` («إضافة مناسبة», «الانضمام إلى مناسبة بكود») |
| Event ledger → members | `src/screens/EventLedgerScreen.tsx` («الأعضاء والدعوة») |
| Profile → export / privacy / delete account | `src/screens/ProfileScreen.tsx` («تصدير بياناتي», section «الخصوصية», «حذف حسابي») |
| Arabic-only UI | Every screen title and label in `src/navigation/RootNavigator.tsx` and `src/screens/*` is Arabic. **No evidence in code** of an English locale or translation files. RTL setup (`I18nManager`): **no evidence in code**; the layout uses `text-right` classes (e.g. `src/screens/AuthScreen.tsx`). |

### Known gaps (not covered by these notes)

- **The receipt is not visible in the app.** `getReceiptUrl` in `src/lib/repository.ts` is never called by any screen, so the seeded receipt path (and any uploaded receipt) is stored but not displayed. The reviewer can still try «إيصال» (scan receipt) live. Gap → needs a separate task; not part of T57.
- **`transactions.receipt_url` is not defined in `supabase/schema.sql`**, but the app writes it (`src/screens/AddTransactionScreen.tsx`, `receipt_url: receiptPath`). Only `shared_expenses.receipt_url` exists in the schema. If the live database lacks the column, saving an entry with a receipt image would fail. **No evidence** either way about the live database (I have no dashboard access). Gap → needs a separate task; the seed works around it by checking `information_schema` first.
