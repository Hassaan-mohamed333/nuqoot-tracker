#!/usr/bin/env node
/**
 * plan-run.mjs — بيشغّل وكيل جديد على كل مهمة من خطة «الكراسة الصفرا».
 *
 * كل مهمة = جلسة Claude Code جديدة + وكيل متخصّص + حكم (verifier) + كوميت واحد.
 * المهمة اللي خلصت بتتخطّى، والمهمة اللي فشلت بتوقّف التشغيل.
 *
 * الاستخدام:
 *   node scripts/plan-run.mjs                      # كل المهام اللي لسه
 *   node scripts/plan-run.mjs --from T20 --to T30  # مدى
 *   node scripts/plan-run.mjs --only T23           # مهمة واحدة
 *   node scripts/plan-run.mjs --status             # إيه اللي خلص وإيه اللي لسه
 *   node scripts/plan-run.mjs --dry-run            # يقول هيعمل إيه وميعملش حاجة
 *
 * التفاصيل الكاملة في README-claude-agents.md
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// ---------------------------------------------------------------------------
// إعدادات ثابتة
// ---------------------------------------------------------------------------

const PLAN_DIR = path.join('.claude', 'plan');
const TASKS_FILE = path.join(PLAN_DIR, 'tasks.json');
const STATE_FILE = path.join(PLAN_DIR, 'state.json');
const LOG_DIR = path.join(PLAN_DIR, 'logs');

// حاجات مش بتتحطّ في الكوميت حتى لو الوكيل أنتجها
const EXCLUDE = ['dist', '.expo', 'node_modules', 'web-build', '.claude/plan/logs'];

const ALLOWED_TOOLS = 'Read,Write,Edit,Glob,Grep,Bash,TodoWrite,WebFetch';

// ---------------------------------------------------------------------------
// قراءة الأوامر
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const o = {
    from: null, to: null, only: null, dryRun: false, status: false, help: false,
    commit: true, continueOnFail: false, force: false, quiet: false,
    maxTurns: 120, model: null, budgetUsd: 0, answers: {}, markDone: [],
    verifier: true,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) fail(`القيمة ناقصة بعد ${a}`);
      return v;
    };
    switch (a) {
      case '--from': o.from = normId(next()); break;
      case '--to': o.to = normId(next()); break;
      case '--only': o.only = next().split(',').map((s) => normId(s.trim())); break;
      case '--dry-run': o.dryRun = true; break;
      case '--status': o.status = true; break;
      case '--help': case '-h': o.help = true; break;
      case '--no-commit': o.commit = false; break;
      case '--continue-on-fail': o.continueOnFail = true; break;
      case '--force': o.force = true; break;
      case '--quiet': o.quiet = true; break;
      case '--no-verifier': o.verifier = false; break;
      case '--max-turns': o.maxTurns = Number(next()); break;
      case '--model': o.model = next(); break;
      case '--budget-usd': o.budgetUsd = Number(next()); break;
      case '--answer': {
        const raw = next();
        const eq = raw.indexOf('=');
        if (eq < 0) fail('--answer بيتكتب كده: --answer T24="القرار"');
        o.answers[normId(raw.slice(0, eq))] = raw.slice(eq + 1).trim();
        break;
      }
      case '--mark-done': o.markDone.push(normId(next())); break;
      default: fail(`أمر مش معروف: ${a} (شوف --help)`);
    }
  }
  return o;
}

function normId(s) {
  const t = String(s).trim().toUpperCase();
  if (/^T\d{2}$/.test(t)) return t;
  if (/^\d{1,2}$/.test(t)) return 'T' + t.padStart(2, '0');
  fail(`معرّف مهمة غلط: ${s} — الصيغة T07 أو 7`);
}

function fail(msg) {
  console.error(`\n✗ ${msg}\n`);
  process.exit(1);
}

function log(msg) { if (!OPTS || !OPTS.quiet) console.log(msg); }

// ---------------------------------------------------------------------------
// أدوات مساعدة
// ---------------------------------------------------------------------------

function q(s) {
  const str = String(s);
  return /^[A-Za-z0-9._:/=,+-]+$/.test(str) ? str : `"${str.replace(/"/g, '\\"')}"`;
}

function sh(cmd, args, opts = {}) {
  const line = [cmd, ...args].map(q).join(' ');
  return spawnSync(line, {
    shell: true,
    cwd: opts.cwd || process.cwd(),
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: process.env,
  });
}

function git(args) {
  return sh('git', args);
}

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function writeJSON(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// ---------------------------------------------------------------------------
// الحالة: ملف state.json + سجلّ الكوميتات
// ---------------------------------------------------------------------------

function loadState() {
  const s = readJSON(STATE_FILE, null);
  if (s && typeof s === 'object') {
    s.tasks = s.tasks || {};
    s.decisions = s.decisions || {};
    return s;
  }
  return { version: 1, started_at: stamp(), tasks: {}, decisions: {} };
}

function committedIds() {
  const r = git(['log', '--format=%s']);
  const ids = new Set();
  if (r.status === 0) {
    for (const line of r.stdout.split('\n')) {
      const m = line.match(/^(T\d{2})\b/);
      if (m) ids.add(m[1]);
    }
  }
  return ids;
}

function isDone(id, state, fromGit) {
  const t = state.tasks[id];
  return (t && t.status === 'done') || fromGit.has(id);
}

// ---------------------------------------------------------------------------
// نصوص البرومبت
// ---------------------------------------------------------------------------

const RULES = `
قواعد الشغل — إلزامية:
- نفّذ المهمة دي بس. مفيش مهمة تانية، ومفيش تحسينات جانبية، ومفيش إعادة تنسيق لملفات مالهاش لازمة.
- الملفات المسموحة مكتوبة تحت. لو محتاج ملف تاني، وقّف واكتب في تقريرك إنك محتاج كذا وكذا، ومتلمسوش.
- ممنوع: git push · git commit · git reset · git checkout -- · git stash · فتح PR. اللي بيشغّلك هو اللي بيعمل الكوميت بعد ما المهمة تعدّي.
- ممنوع تثبيت مكتبة جديدة إلا لو نصّ المهمة بيقول.
- شغّل npm run typecheck و npm test قبل ما تقول خلصت (أو اللي موجود فعلاً في package.json لو الأسماء مختلفة).
- لو فشل حاجة بسبب مهمة سابقة، وقّف وقول كده. متصلّحهاش من نفسك.
- اكتب تقريرك بالشكل اللي في تعليماتك. وبلاش تدّعي حاجة مالكش دليل عليها.
`.trim();

function decisionsBlock(task, state) {
  const lines = [];
  const d = task.decision;
  if (d) {
    if (d.status === 'resolved') {
      lines.push(`قرار محسوم من صاحب التطبيق: ${d.value}`);
      if (d.note) lines.push(`ملاحظة: ${d.note}`);
    } else if (state.decisions[task.id]) {
      lines.push(`قرار صاحب التطبيق على السؤال اللي في المهمة: ${state.decisions[task.id]}`);
    }
  }
  return lines.length ? '\n' + lines.join('\n') + '\n' : '';
}

function buildImplementerPrompt(task, state, depsDone) {
  return `أنت الوكيل \`${task.agent}\` على مهمة واحدة في خطة «الكراسة الصفرا».

المهمة ${task.id} — ${task.title}
المرحلة ${task.phase.num}: ${task.phase.name}
${task.goal ? `الهدف في سطر: ${task.goal}\n` : ''}
${RULES}

الملفات المسموحة:
${task.files.length ? task.files.map((f) => `- ${f}`).join('\n') : '- (المهمة مش محددة ملفات — التزم بأقلّ تعديل ممكن وقول في التقرير إيه اللي لمسته)'}

المهام اللي قبلها وخلصت: ${depsDone.length ? depsDone.join(' · ') : 'مفيش'}
${decisionsBlock(task, state)}
معايير القبول (الحكم عليها بعدك):
${task.acceptance.map((a) => `- ${a}`).join('\n')}

نصّ المهمة:
---
${task.body}
---

ابدا الشغل دلوقتي.

لو نصّ المهمة بيقول «اسألني قبل التنفيذ» أو «استنى تأكيدي» أو «اسألني ولو مفيش ردّ استخدم الافتراضي» — القرار المحسوم المكتوب فوق هو الجواب، واتحسم خلاص من صاحب التطبيق. نفّذه ومتسألش ومتستناش ردّ، ومتستخدمش القيمة الافتراضية اللي في النصّ لو هي مختلفة عنه.

لو لقيت قرار مفتوح مش مكتوب فوق ومش هتقدر تكمّل من غيره، اختار الأقرب لنصّ المهمة، واكتب في التقرير إنك اخترت كذا وليه.
`;
}

function buildVerifierPrompt(task, implementerReport) {
  return `أنت بتحكم على مهمة ${task.id} — ${task.title} في مشروع «الكراسة الصفرا».

المهمة اتنفّذت في الجلسة اللي قبل دي، وانت ملكش يد فيها. شغلك تتأكد إن معايير القبول متحققة على المستودع الحالي.

الملفات المسموحة للمهمة:
${task.files.length ? task.files.map((f) => `- ${f}`).join('\n') : '- (مفيش قائمة)'}

معايير القبول:
${task.acceptance.map((a, i) => `${i + 1}. ${a}`).join('\n')}

نصّ المهمة (للسياق):
---
${task.body}
---

تقرير المنفّذ — للمعرفة بس، مش دليل:
---
${(implementerReport || '(مفيش تقرير)').slice(0, 4000)}
---

نفّذ الخطوات اللي في تعليماتك: افحص النطاق بـgit status وgit diff، وشغّل كل معيار بنفسك، وحدّد اللي محتاج عين صاحب التطبيق. متعدّلش أي ملف. آخر حاجة في ردّك كتلة json واحدة بالحكم.
`;
}

// ---------------------------------------------------------------------------
// تشغيل Claude
// ---------------------------------------------------------------------------

function runClaude({ agent, promptFile, logFile, label }) {
  const instruction = `Read ${promptFile} and execute it exactly. Do not do anything outside it.`;
  const args = [
    '-p', instruction,
    '--agent', agent,
    '--output-format', 'json',
    '--permission-mode', 'acceptEdits',
    '--allowedTools', ALLOWED_TOOLS,
    '--max-turns', String(OPTS.maxTurns),
  ];
  if (OPTS.model) args.push('--model', OPTS.model);
  if (OPTS.budgetUsd > 0) args.push('--max-budget-usd', String(OPTS.budgetUsd));

  log(`  → ${label} (${agent}) ...`);
  const started = Date.now();
  const r = sh('claude', args);
  const secs = Math.round((Date.now() - started) / 1000);

  const raw = `${r.stdout || ''}${r.stderr ? '\n--- stderr ---\n' + r.stderr : ''}`;
  fs.writeFileSync(logFile, raw, 'utf8');

  let payload = null;
  try { payload = JSON.parse(r.stdout); } catch {
    // أحياناً في سطور قبل الـJSON؛ نجرب آخر سطر بينجح
    const lines = (r.stdout || '').trim().split('\n').reverse();
    for (const line of lines) {
      try { payload = JSON.parse(line); break; } catch { /* كمّل */ }
    }
  }

  return {
    status: r.status,
    secs,
    payload,
    result: payload && typeof payload.result === 'string' ? payload.result : '',
    sessionId: payload ? payload.session_id : null,
    cost: payload && typeof payload.total_cost_usd === 'number' ? payload.total_cost_usd : null,
  };
}

function extractVerdict(text) {
  if (!text) return null;
  const blocks = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].map((m) => m[1]);
  const candidates = [...blocks, text];
  for (const c of candidates.reverse()) {
    try {
      const v = JSON.parse(c.trim());
      if (typeof v.passed === 'boolean') return v;
    } catch { /* كمّل */ }
  }
  return null;
}

// ---------------------------------------------------------------------------
// الكوميت
// ---------------------------------------------------------------------------

function ensureLogsIgnored() {
  const f = path.join('.git', 'info', 'exclude');
  try {
    const cur = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    const line = '.claude/plan/logs/';
    if (!cur.split('\n').includes(line)) {
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, cur + (cur.endsWith('\n') || !cur ? '' : '\n') + line + '\n', 'utf8');
    }
  } catch { /* مش مشكلة */ }
}

// مجلدات بتتستثنى من الكوميت — بس اللي مش متجاهَل أصلاً في .gitignore.
// (لو حطينا مسار متجاهَل كـexclude pathspec، git بيرفض الـadd بالكامل.)
function safeExcludes() {
  return EXCLUDE.filter((d) => {
    if (!fs.existsSync(d)) return false;
    return git(['check-ignore', '-q', d]).status !== 0; // مش متجاهَل ⇒ نستثنيه بنفسنا
  });
}

function commitTask(task, verdict) {
  const status = git(['status', '--porcelain']);
  if (status.status === 0 && !status.stdout.trim()) {
    log('  ⚠ مفيش تغييرات في المستودع — مفيش كوميت.');
    return { committed: false, empty: true };
  }
  log('  الملفات اللي هتتحطّ في الكوميت:');
  if (status.status === 0) {
    for (const l of status.stdout.trim().split('\n').slice(0, 40)) log('    ' + l);
  }

  const add = git(['add', '-A', '--', '.', ...safeExcludes().map((e) => `:!${e}`)]);
  if (add.status !== 0) {
    log('  ✗ git add فشل:\n' + (add.stderr || add.stdout));
    return { committed: false, error: 'add' };
  }

  const msgFile = path.join(LOG_DIR, `${task.id}-commit.txt`);
  const body = [
    `${task.id}: ${task.title}`,
    '',
    `الوكيل: ${task.agent}`,
    verdict && verdict.summary ? `الحكم: ${verdict.summary}` : 'الحكم: عدّى',
    verdict && verdict.manual_checks && verdict.manual_checks.length
      ? `محتاج عين صاحب التطبيق: ${verdict.manual_checks.join(' · ')}`
      : '',
  ].filter(Boolean).join('\n');
  fs.writeFileSync(msgFile, body + '\n', 'utf8');

  const c = git(['commit', '-F', msgFile, '--no-verify']);
  if (c.status !== 0) {
    log('  ✗ git commit فشل:\n' + (c.stderr || c.stdout));
    return { committed: false, error: 'commit' };
  }
  const hash = git(['rev-parse', '--short', 'HEAD']);
  const short = hash.status === 0 ? hash.stdout.trim() : '';
  log(`  ✓ كوميت ${short}`);
  return { committed: true, commit: short };
}

// ---------------------------------------------------------------------------
// التشغيل الرئيسي
// ---------------------------------------------------------------------------

function usage() {
  console.log(`
node scripts/plan-run.mjs [خيارات]

  --from T20            ابدأ من المهمة دي
  --to T30              اقف عند المهمة دي
  --only T23,T24        مهام محددة بس
  --status              إيه اللي خلص وإيه اللي لسه (وميعملش حاجة)
  --dry-run             يقول هيعمل إيه وميعملش حاجة
  --answer T24="..."    قرارك على سؤال مفتوح في مهمة
  --mark-done T07       علّم مهمة إنها خلصت (لو عملتها بإيدك)
  --no-commit           متعملش كوميت (سيب الشغل في الشغل)
  --no-verifier         من غير حكم (مش منصوح بيه)
  --continue-on-fail    كمّل بعد مهمة فشلت
  --force               شغّل مهمة مستنية قرار من غير جواب (هيخمّن)
  --max-turns 120       حدّ الدورات لكل مهمة
  --model sonnet        موديل معيّن لكل الجلسات
  --budget-usd 3        سقف تقديري للتكلفة لكل مهمة (0 = مفيش)
  --quiet               كلام أقل
`);
}

let OPTS = null;

function main() {
  OPTS = parseArgs(process.argv.slice(2));
  if (OPTS.help) { usage(); return; }

  if (!fs.existsSync(TASKS_FILE)) fail(`مش لاقي ${TASKS_FILE} — انت في مجلد المشروع؟`);
  const doc = readJSON(TASKS_FILE, null);
  if (!doc || !Array.isArray(doc.tasks)) fail(`${TASKS_FILE} مش مقروء أو مش فيه tasks`);
  const tasks = doc.tasks;
  const state = loadState();
  const fromGit = committedIds();

  // --mark-done
  for (const id of OPTS.markDone) {
    const t = tasks.find((x) => x.id === id) || fail(`مفيش مهمة اسمها ${id}`);
    state.tasks[id] = { ...(state.tasks[id] || {}), status: 'done', at: stamp(), by: 'hand' };
    writeJSON(STATE_FILE, state);
    log(`✓ ${id} اتعلّمت خلصت (${t.title})`);
  }
  for (const [id, ans] of Object.entries(OPTS.answers)) {
    state.decisions[id] = ans;
    writeJSON(STATE_FILE, state);
    log(`✓ قرار ${id}: ${ans}`);
  }

  // --answer و--mark-done أوامر لوحدها: بتسجّل وبتخرج، مش بتشغّل الخطة.
  if ((OPTS.markDone.length || Object.keys(OPTS.answers).length) && !OPTS.only && !OPTS.from && !OPTS.to && !OPTS.dryRun) {
    log('\n  اتسجّل. شغّل الخطة دلوقتي بـ: node scripts/plan-run.mjs');
    log('  (أو مدى معيّن: --from T24 --to T30)\n');
    return;
  }

  // --status
  if (OPTS.status) {
    const done = tasks.filter((t) => isDone(t.id, state, fromGit));
    console.log(`\nالخطة: ${tasks.length} مهمة · خلص ${done.length} · فاضل ${tasks.length - done.length}\n`);
    for (const t of tasks) {
      const st = isDone(t.id, state, fromGit) ? '✓' : (state.tasks[t.id] && state.tasks[t.id].status === 'failed' ? '✗' : '·');
      const dec = t.decision && t.decision.status === 'open' && !state.decisions[t.id] ? '  ⏸ مستنية قرارك' : '';
      console.log(`  ${st} ${t.id}  ${t.agent.padEnd(22)} ${t.title}${dec}`);
    }
    console.log('');
    return;
  }

  // الاختيار
  let selected = tasks;
  if (OPTS.only) {
    selected = OPTS.only.map((id) => tasks.find((t) => t.id === id) || fail(`مفيش مهمة اسمها ${id}`));
  } else {
    const orderOf = (id) => tasks.find((t) => t.id === id).order;
    if (OPTS.from) selected = selected.filter((t) => orderOf(t.id) >= orderOf(OPTS.from));
    if (OPTS.to) selected = selected.filter((t) => orderOf(t.id) <= orderOf(OPTS.to));
  }

  // فحص أولي
  const agentNames = [...new Set(selected.map((t) => t.agent))];
  if (OPTS.verifier) agentNames.push('verifier');
  const missingAgents = agentNames.filter((a) => !fs.existsSync(path.join('.claude', 'agents', `${a}.md`)));
  if (missingAgents.length) fail(`تعريفات الوكلاء دي مش موجودة في .claude/agents/: ${missingAgents.join(', ')}`);
  const ver = sh('claude', ['--version']);
  if (ver.status !== 0) fail('أمر claude مش شغّال على الجهاز. ثبّت Claude Code الأول.');

  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  const branchName = branch.status === 0 ? branch.stdout.trim() : '(مش git)';
  fs.mkdirSync(LOG_DIR, { recursive: true });
  ensureLogsIgnored();

  log(`\nالخطة: ${tasks.length} مهمة · مختار دلوقتي: ${selected.length} · الفرع: ${branchName}`);
  if (['main', 'master'].includes(branchName)) {
    log('  ⚠ انت على الفرع الأساسي. الخطة بتقول الفرع يكون plan/store-ready (T05).');
  }

  if (OPTS.dryRun) {
    log('\n(dry-run — مفيش حاجة هتتنفّذ)\n');
    for (const t of selected) {
      const st = isDone(t.id, state, fromGit) ? 'خلصت — هتتخطّى' : 'هتتنفّذ';
      log(`  ${t.id}  ${t.agent.padEnd(22)} ${st}   ${t.title}`);
    }
    log('');
    return;
  }

  const runSummary = [];
  let failed = false;
  let stop = null; // 'deps' | 'decision' | 'fail' | 'verdict' | 'commit'

  for (const task of selected) {
    if (failed && !OPTS.continueOnFail) break;

    if (isDone(task.id, state, fromGit)) {
      log(`\n· ${task.id} خلصت قبل كده — هتتخطّى`);
      runSummary.push(`${task.id} تخطّى (خلصت)`);
      continue;
    }

    // الاعتماديات
    const missingDeps = task.depends_on.filter((d) => !isDone(d, state, fromGit));
    if (missingDeps.length && !OPTS.force) {
      log(`\n✗ ${task.id} مستنية ${missingDeps.join(', ')} — شغّلهم الأول أو استخدم --force`);
      failed = true; stop = 'deps';
      runSummary.push(`${task.id} متوقّف (اعتماديات: ${missingDeps.join(', ')})`);
      break;
    }

    // القرارات المفتوحة
    if (task.decision && task.decision.status === 'open' && !state.decisions[task.id] && !OPTS.force) {
      log(`\n⏸ ${task.id} مستنية قرارك:\n   ${task.decision.question}\n`);
      log(`   ردّك بيتكتب كده:\n   node scripts/plan-run.mjs --answer ${task.id}="قرارك"`);
      failed = true; stop = 'decision';
      runSummary.push(`${task.id} متوقّف (مستنية قرار)`);
      break;
    }

    log(`\n━━ ${task.id} · ${task.title}`);
    log(`   الوكيل: ${task.agent}`);

    const depsDone = task.depends_on.filter((d) => isDone(d, state, fromGit));
    const implPrompt = path.join(LOG_DIR, `${task.id}-prompt.md`);
    fs.writeFileSync(implPrompt, buildImplementerPrompt(task, state, depsDone), 'utf8');

    const impl = runClaude({
      agent: task.agent,
      promptFile: implPrompt,
      logFile: path.join(LOG_DIR, `${task.id}-implement.log`),
      label: 'التنفيذ',
    });

    const rec = {
      status: 'failed', at: stamp(), agent: task.agent,
      implement: { exit: impl.status, secs: impl.secs, session_id: impl.sessionId, cost_usd: impl.cost },
    };

    if (impl.status !== 0 || !impl.result) {
      log(`  ✗ التنفيذ فشل (كود ${impl.status}) — اللوج: ${path.join(LOG_DIR, `${task.id}-implement.log`)}`);
      state.tasks[task.id] = rec;
      writeJSON(STATE_FILE, state);
      failed = true; stop = 'fail';
      runSummary.push(`${task.id} فشل (تنفيذ)`);
      break;
    }
    log(`  ✓ التنفيذ خلص (${impl.secs}ث${impl.cost ? ` · $${impl.cost.toFixed(2)}` : ''})`);

    // الحكم
    let verdict = null;
    if (OPTS.verifier) {
      const verPrompt = path.join(LOG_DIR, `${task.id}-verify-prompt.md`);
      fs.writeFileSync(verPrompt, buildVerifierPrompt(task, impl.result), 'utf8');
      const ver2 = runClaude({
        agent: 'verifier',
        promptFile: verPrompt,
        logFile: path.join(LOG_DIR, `${task.id}-verify.log`),
        label: 'الحكم',
      });
      verdict = extractVerdict(ver2.result);
      rec.verify = { exit: ver2.status, secs: ver2.secs, passed: verdict ? verdict.passed : null };

      if (!verdict) {
        log(`  ✗ الحكم مش واضح (مفيش JSON فيه passed) — اللوج: ${path.join(LOG_DIR, `${task.id}-verify.log`)}`);
        state.tasks[task.id] = rec;
        writeJSON(STATE_FILE, state);
        failed = true; stop = 'verdict';
        runSummary.push(`${task.id} فشل (حكم غير واضح)`);
        break;
      }
      if (!verdict.passed) {
        log('  ✗ الحكم: مش مطابق');
        if (verdict.summary) log(`    ${verdict.summary}`);
        for (const f of verdict.failed_criteria || []) log(`    - ${f}`);
        state.tasks[task.id] = rec;
        writeJSON(STATE_FILE, state);
        failed = true; stop = 'verdict';
        runSummary.push(`${task.id} فشل (حكم: مش مطابق)`);
        break;
      }
      log('  ✓ الحكم: مطابق');
      if (verdict.manual_checks && verdict.manual_checks.length) {
        for (const m of verdict.manual_checks) log(`    ⚠ عينك: ${m}`);
      }
    }

    // الكوميت
    let commit = { committed: false, empty: true };
    if (OPTS.commit) commit = commitTask(task, verdict);
    if (OPTS.commit && commit.error) {
      state.tasks[task.id] = rec; // لسه failed — الشغل متساب زي ما هو
      writeJSON(STATE_FILE, state);
      failed = true; stop = 'commit';
      runSummary.push(`${task.id} فشل (الكوميت)`);
      break;
    }
    rec.commit = commit.commit || null;
    rec.status = 'done';
    state.tasks[task.id] = rec;
    writeJSON(STATE_FILE, state);
    runSummary.push(`${task.id} خلص${commit.commit ? ` (${commit.commit})` : ' (من غير كوميت)'}`);
  }

  log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  for (const l of runSummary) log('  ' + l);
  const doneCount = tasks.filter((t) => isDone(t.id, state, fromGit)).length;
  log(`\n  خلص ${doneCount}/${tasks.length}`);
  if (failed) {
    if (stop === 'deps') {
      log('\n  وقف قبل ما يبدأ: المهمة دي مستنية مهام تانية تخلص. شغّلهم بالترتيب،');
      log('  أو استخدم --force لو متأكد إنك عايز تشغّلها دلوقتي.');
    } else if (stop === 'decision') {
      log('\n  وقف مستني قرارك في المهمة اللي فوق. ردّك بيتحفظ في state.json،');
      log('  وبعدها شغّل نفس الأمر تاني وهو هيكمّل من نفس المكان.');
    } else if (stop === 'verdict') {
      log('\n  وقف لأن الحكم قال «مش مطابق». الشغل اللي اتعمل لسه في المستودع (مش متكومّت).');
      log(`  التفاصيل في ${LOG_DIR}/: اللوج والحكم كاملين.`);
      log('  تصرّفك: صلّح بإيدك ← --mark-done، أو امسح الشغل ← git checkout -- . && git clean -fd، وبعدها شغّل تاني.');
    } else {
      log('\n  وقف بعد فشل. اللي اتغيّر لسه في المستودع (مش متكومّت).');
      log(`  بصّ على: git status · git diff · ${LOG_DIR}/`);
      log('  لو صلّحتها بإيدك: node scripts/plan-run.mjs --mark-done Txx');
    }
    log('');
    process.exit(2);
  }
  log('');
}

main();
