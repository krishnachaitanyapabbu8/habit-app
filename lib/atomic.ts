import { addDays, diff, monthDay } from "./dates";
import { formatAmount, type NewHabit } from "./habits";

/**
 * Rule-based Atomic Habits planner. It reads a yearly goal, picks the kind of goal it is, and builds a plan
 * from the four laws (make it obvious, attractive, easy, satisfying): small daily habits that start tiny
 * (the 2-minute rule) and grow, plus a few one-time setup steps that change your environment.
 * Everything is a plain rule on the text you wrote, so it is free, instant and private. Nothing leaves the device.
 */

export type Category =
  | "fitness" | "weight" | "reading" | "learning" | "language" | "money" | "sleep" | "mind"
  | "writing" | "creative" | "career" | "nutrition" | "social" | "digital" | "general";

export const CATEGORIES: { key: Category; label: string }[] = [
  { key: "fitness", label: "Fitness" },
  { key: "weight", label: "Weight" },
  { key: "nutrition", label: "Eating well" },
  { key: "reading", label: "Reading" },
  { key: "learning", label: "Learning" },
  { key: "language", label: "Language" },
  { key: "money", label: "Money" },
  { key: "career", label: "Career" },
  { key: "writing", label: "Writing" },
  { key: "creative", label: "Creative" },
  { key: "mind", label: "Mind" },
  { key: "sleep", label: "Sleep" },
  { key: "social", label: "People" },
  { key: "digital", label: "Focus" },
  { key: "general", label: "Other" },
];

export const isCategory = (v: string | null | undefined): v is Category => CATEGORIES.some((c) => c.key === v);

/** [pattern, weight]. A more specific word outweighs a general one ("spanish" beats "learn"). */
const KEYWORDS: Record<Exclude<Category, "general">, [RegExp, number][]> = {
  weight: [[/\b(lose|losing|loss)\b.*\b(weight|kg|kgs|lbs?|fat)\b|\bweight loss\b|\bfat loss\b|\bslim\b|\bbelly\b|\bwaist\b|\blean\b/i, 4], [/\bweigh\b|\bweight\b|\bkgs?\b|\bdiet\b/i, 2]],
  fitness: [[/\b(gym|workout|exercise|marathon|5k|10k|half marathon|strength|muscle|yoga|cycling|swim(ming)?|push-?ups?|pull-?ups?|abs|cardio|sport)\b/i, 3], [/\b(run|running|walk|walking|fit|fitness|active|stamina)\b/i, 2]],
  reading: [[/\b(read|reading)\b/i, 3], [/\b(books?|novels?|library)\b/i, 1]],
  learning: [[/\b(study|exam|certif\w*|course|degree|upskill|coding|programming|python|sql|data science|mba|phd)\b/i, 3], [/\b(learn|skill|knowledge)\b/i, 1]],
  language: [[/\b(spanish|french|german|japanese|korean|mandarin|chinese|italian|portuguese|arabic|hindi|tamil|telugu|english|language|fluent|fluency|duolingo)\b/i, 4], [/\bspeak(ing)?\b/i, 1]],
  money: [[/\b(sav(e|ing|ings)|invest\w*|debt|emergency fund|budget|net worth|sip|wealth|income|earn|loan|retire\w*)\b|[₹$€£]|\b(rs\.?|inr|lakhs?|crores?)\b/i, 3], [/\bmoney\b|\bfinanc\w*/i, 2]],
  sleep: [[/\b(sleep|bedtime|wake up|waking|insomnia|rest)\b/i, 3], [/\b(early|night|energy)\b/i, 1]],
  mind: [[/\b(meditat\w*|mindful\w*|mindset|calm|anxiety|stress|gratitude|therapy|peace|breath\w*)\b/i, 3], [/\bmental\b|\bhappy\b|\bhappiness\b/i, 2]],
  writing: [[/\b(write|writing|blog|newsletter|novel draft|publish|journal(ing)?|essay|screenplay|poem)\b/i, 3], [/\bauthor\b/i, 2]],
  creative: [[/\b(guitar|piano|violin|drums?|sing(ing)?|music|draw(ing)?|paint(ing)?|sketch\w*|photograph\w*|design|craft|pottery|dance|dancing|art)\b/i, 3]],
  career: [[/\b(promotion|promoted|career|job|interview|startup|business|clients?|portfolio|networking|salary|launch|freelanc\w*|side project|manager|leadership)\b/i, 3], [/\bwork\b|\bprofessional\b/i, 1]],
  nutrition: [[/\b(eat|eating|healthy food|nutrition|cook|cooking|meal|meals|protein|sugar|junk|hydrat\w*|water|vegetables?|fruits?)\b/i, 3]],
  social: [[/\b(family|friends?|relationship|marriage|wedding|partner|parents|spouse|kids|children|date night|community|connect|network of friends)\b/i, 3]],
  digital: [[/\b(screen time|phone|social media|scroll\w*|detox|distraction\w*|focus|deep work|notifications?|instagram|youtube)\b/i, 3]],
};

/** Every plausible category for the goal text, best first. Falls back to "general". */
export function classify(text: string): Category[] {
  const scores = (Object.keys(KEYWORDS) as Exclude<Category, "general">[])
    .map((c) => ({ c, s: KEYWORDS[c].reduce((n, [re, w]) => n + (re.test(text) ? w : 0), 0) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
  return scores.length ? scores.map((x) => x.c) : ["general"];
}

/* ---------- plan shape ---------- */

export interface HabitIdea {
  key: string;
  name: string;
  /** tick: done or not. minutes: starts tiny and grows. amount: a fixed daily amount. weigh: log your weight. */
  kind: "tick" | "minutes" | "amount" | "weigh";
  /** minutes: the 2-minute-rule starting amount, the full amount to reach, and the days it takes to get there. */
  start?: number;
  full?: number;
  days?: number;
  unit?: string;
  /** Habit stacking: the thing you already do that triggers this one. */
  cue: string;
  /** The smallest version of the habit, for days you don't feel like it. */
  tiny: string;
  /** Suggested by default. The rest are optional, since starting with one or two habits works better than five. */
  core: boolean;
  /** AI plans only: why this habit fits this goal and this person. */
  why?: string;
}

export interface SetupIdea { title: string; days: number }

export interface Plan {
  category: Category;
  label: string;
  identity: string;
  laws: { obvious: string; attractive: string; easy: string; satisfying: string };
  habits: HabitIdea[];
  setup: SetupIdea[];
  /** Arithmetic from the numbers in the goal text, e.g. "24 books a year is about 25 minutes of reading a day". */
  math: string | null;
  roadmap: { phase: string; from: string; to: string; text: string }[];
  /** AI plans only: a short personal strategy, and the obstacles to watch for with a fix for each. */
  summary?: string;
  watchouts?: string[];
  ai?: boolean;
}

const SATISFYING = "Tick it in the app the moment you finish: the streak is your reward. If you miss a day, never miss twice.";

/** A growth rate (percent a day) that takes `start` to `full` in `days` days. */
export function rampPct(start: number, full: number, days: number): number {
  if (!(start > 0) || !(full > start) || !(days > 0)) return 0;
  return Math.round((Math.pow(full / start, 1 / days) - 1) * 10000) / 100;
}

/** End of this year, or of next year when this one is nearly over, as a sensible default target date. */
export function defaultTargetDate(today: string): string {
  const y = Number(today.slice(0, 4));
  return diff(today, `${y}-12-31`) < 60 ? `${y + 1}-12-31` : `${y}-12-31`;
}

/** The habit as it is saved: starts at the tiny amount and grows to the full amount. */
export function toNewHabit(idea: HabitIdea, goalId: string, today: string, cue: string): Omit<NewHabit, "created"> {
  const base = { name: idea.name, levels: null, cue: cue.trim() || null, goal_id: goalId };
  switch (idea.kind) {
    case "minutes": {
      const start = idea.start ?? 5, full = idea.full ?? start;
      const pct = rampPct(start, full, idea.days ?? 60);
      return { ...base, type: "number", unit: "min", target: start, ...(pct ? { grow_pct: pct, grow_from: today, grow_to: full } : {}) };
    }
    case "amount": return { ...base, type: "number", unit: idea.unit ?? null, target: idea.full ?? 0 };
    case "weigh": return { ...base, type: "number", unit: "kg", target: 0 };
    default: return { ...base, type: "check", unit: null, target: null };
  }
}

/** One line describing what the habit asks of you, for the plan card. */
export function describeIdea(idea: HabitIdea, today: string): string {
  switch (idea.kind) {
    case "minutes": return `${formatAmount(idea.start ?? 5, "min")} a day to start, rising to ${formatAmount(idea.full ?? 5, "min")} by ${monthDay(addDays(today, idea.days ?? 60))}`;
    case "amount": return `${formatAmount(idea.full ?? 0, idea.unit ?? null)} a day`;
    case "weigh": return "Log your weight each morning; the trend is the point";
    default: return "A daily tick";
  }
}

/* ---------- numbers in the goal text ---------- */

const money = (n: number) => Math.round(n).toLocaleString("en-IN");

function parseAmount(text: string): { value: number; symbol: string } | null {
  const m = text.match(/(₹|\$|€|£|rs\.?\s?|inr\s?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|lacs?|l|crores?|cr|m|million)?\b/i);
  if (!m) return null;
  let v = Number(m[2].replace(/,/g, ""));
  if (!isFinite(v) || v <= 0) return null;
  const s = (m[3] ?? "").toLowerCase();
  if (s === "k") v *= 1e3;
  else if (/^(lakhs?|lacs?|l)$/.test(s)) v *= 1e5;
  else if (/^(crores?|cr)$/.test(s)) v *= 1e7;
  else if (s === "m" || s === "million") v *= 1e6;
  const sym = (m[1] ?? "").trim();
  const symbol = /^(rs|inr)/i.test(sym) || /lakh|lac|crore|cr$/i.test(s) ? "₹" : sym;
  return { value: v, symbol };
}

function goalMath(title: string, category: Category, daysLeft: number): { text: string | null; booksMinutes: number | null } {
  if (category === "reading") {
    const m = title.match(/(\d+)\s*(books?|novels?)/i);
    if (m) {
      const n = Number(m[1]);
      const minutes = Math.max(5, Math.round((n * 375) / Math.max(daysLeft, 1)));
      return { booksMinutes: minutes, text: `${n} book${n === 1 ? "" : "s"} at about 250 pages each (roughly 40 pages an hour) is about ${minutes} minutes of reading a day over ${daysLeft} days.` };
    }
  }
  if (category === "weight") {
    const m = title.match(/(\d+(?:\.\d+)?)\s*(kgs?|lbs?|pounds?)/i);
    if (m && /\b(lose|loss|drop|shed|reduce|cut)\b/i.test(title)) {
      const kg = /^(lb|pound)/i.test(m[2]) ? Number(m[1]) * 0.4536 : Number(m[1]);
      const perWeek = kg / (Math.max(daysLeft, 1) / 7);
      const pace = perWeek > 1 ? " That is faster than the usual safe pace of 0.25 to 0.5 kg a week, so consider a longer timeline." : perWeek < 0.1 ? " That is a very gentle pace, which is easy to sustain." : " That is a steady, sustainable pace.";
      return { booksMinutes: null, text: `Losing ${Math.round(kg * 10) / 10} kg in ${daysLeft} days is about ${perWeek.toFixed(2)} kg a week.${pace}` };
    }
  }
  if (category === "money" && /\b(sav(e|ing|ings)|invest\w*|earn|income|debt|fund)\b/i.test(title)) {
    const a = parseAmount(title);
    if (a && a.value >= 100) {
      const perDay = a.value / Math.max(daysLeft, 1);
      const perMonth = a.value / (Math.max(daysLeft, 1) / 30.4);
      return { booksMinutes: null, text: `${a.symbol}${money(a.value)} in ${daysLeft} days is about ${a.symbol}${money(perDay)} a day, or ${a.symbol}${money(perMonth)} a month. Automate the monthly part so it never depends on willpower.` };
    }
  }
  return { text: null, booksMinutes: null };
}

/* ---------- the plans ---------- */

const short = (t: string, n = 26) => { const s = t.trim().replace(/\s+/g, " "); return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s; };

interface Base {
  label: string;
  identity: string;
  obvious: string;
  attractive: string;
  easy: string;
  habits: HabitIdea[];
  setup: SetupIdea[];
}

const tick = (key: string, name: string, cue: string, tiny: string, core = true): HabitIdea => ({ key, name, kind: "tick", cue, tiny, core });
const mins = (key: string, name: string, start: number, full: number, days: number, cue: string, tiny: string, core = true): HabitIdea => ({ key, name, kind: "minutes", start, full, days, cue, tiny, core });

function planBase(c: Category, title: string, booksMinutes: number | null): Base {
  switch (c) {
    case "fitness": return {
      label: "Fitness", identity: "I am someone who moves every day.",
      obvious: "Lay out your workout clothes and shoes where you will see them the night before.",
      attractive: "Pair it with something you love: a favourite playlist or podcast that you only allow yourself while you train.",
      easy: "Start with 5 minutes. On a bad day, just put your shoes on: showing up counts, and it grows slowly to 30 minutes.",
      habits: [
        mins("exercise", "Exercise", 5, 30, 60, "After I brush my teeth in the morning", "Put on your workout clothes and do one set"),
        { key: "steps", name: "Steps", kind: "amount", unit: "steps", full: 8000, cue: "After lunch", tiny: "Walk around the block", core: false },
        tick("stretch", "Stretch for 5 minutes", "After I finish work", "Touch your toes once", false),
      ],
      setup: [{ title: "Lay out workout clothes and shoes by the door", days: 0 }, { title: "Pick 3 workout days and block them in your calendar", days: 2 }, { title: "Find a workout buddy or book a class so someone expects you", days: 5 }],
    };
    case "weight": return {
      label: "Weight", identity: "I am someone who takes care of my body.",
      obvious: "Keep fruit and water in sight, and move snacks out of the kitchen counter and the front of the fridge.",
      attractive: "Plan one meal you love that fits the plan and enjoy it guilt-free once a week.",
      easy: "Weighing in takes 10 seconds, and a short walk beats a big workout you skip.",
      habits: [
        { key: "weigh", name: "Weigh in", kind: "weigh", cue: "After I use the bathroom in the morning", tiny: "Step on the scale and log the number", core: true },
        { key: "steps", name: "Steps", kind: "amount", unit: "steps", full: 8000, cue: "After lunch", tiny: "Walk around the block", core: true },
        tick("veg", "Add a vegetable to my first meal", "When I plate my lunch", "One piece of fruit or veg", false),
        tick("nosugar", "Water instead of a sugary drink", "When I want a drink", "Pour a glass of water first", false),
      ],
      setup: [{ title: "Clear junk food from the counter and out of sight", days: 0 }, { title: "Take a starting photo and measurements", days: 0 }, { title: "Plan this week's meals and shop for them", days: 2 }],
    };
    case "reading": return {
      label: "Reading", identity: "I am a reader.",
      obvious: "Leave the book on your pillow or next to your coffee cup so it is the first thing you see.",
      attractive: "Read with a drink you enjoy, and make the book a treat, not homework. Put down a book you are not enjoying and swap it.",
      easy: "The starting point is one page. Two minutes a day is enough to build the habit; the time grows by itself.",
      habits: [
        mins("read", "Read", 2, booksMinutes ? Math.min(90, Math.max(10, booksMinutes)) : 20, 60, "After I pour my morning coffee", "Read one page"),
        tick("note", "Write down one idea from what I read", "After I close the book", "Write a single sentence", false),
      ],
      setup: [{ title: "Pick your next book: a short one you will enjoy", days: 0 }, { title: "Keep a book in your bag and one by the bed", days: 1 }, { title: "List the next 5 books you want to read", days: 3 }],
    };
    case "learning": return {
      label: "Learning", identity: "I am someone who learns and practises every day.",
      obvious: "Block the same time and the same spot every day, and open the course the night before.",
      attractive: "Study in a place you like, with a drink you enjoy, and tell someone what you learned.",
      easy: "Start with 5 minutes: open the material and do one exercise. Momentum does the rest.",
      habits: [
        mins("study", "Study", 5, 45, 60, "After I finish breakfast", "Open the course and read one paragraph"),
        tick("learned", "Write down 3 things I learned", "After I finish studying", "Write one thing", false),
      ],
      setup: [{ title: "Choose ONE course or resource and break it into weekly milestones", days: 1 }, { title: "Block a daily study slot in your calendar", days: 1 }, { title: "Set up a distraction-free spot: phone in another room", days: 2 }],
    };
    case "language": return {
      label: "Language", identity: "I am someone who practises my language every day.",
      obvious: "Put the app on your home screen and switch your phone's language to it, or keep a flashcard deck by your coffee.",
      attractive: "Listen to music, shows or podcasts in the language you are learning, and only then.",
      easy: "Five minutes of practice beats an hour once a week. Say one sentence out loud if that is all you can manage.",
      habits: [
        mins("practice", "Language practice", 5, 30, 60, "After I sit down with my morning tea", "Do one lesson or say one sentence aloud"),
        tick("words", "Learn 3 new words", "After lunch", "Learn one word", false),
      ],
      setup: [{ title: "Pick one app or course and install it", days: 0 }, { title: "Label 10 things around your home in the language", days: 3 }, { title: "Find a conversation partner or tutor", days: 7 }],
    };
    case "money": return {
      label: "Money", identity: "I am someone who pays myself first.",
      obvious: "Give the goal its own savings account with its own name, so the money has a job.",
      attractive: "Track the balance on a chart and watch it grow. Make saving feel like winning.",
      easy: "Automate it. A standing instruction on salary day means you never have to decide.",
      habits: [
        tick("spend", "Log today's spending", "After dinner", "Note one expense"),
        tick("impulse", "Wait 24 hours before any non-essential purchase", "When I want to buy something", "Write it on a wish list instead", false),
      ],
      setup: [{ title: "Automate a monthly transfer to savings on salary day", days: 2 }, { title: "Open a separate savings account for this goal", days: 2 }, { title: "Write down last month's spending by category", days: 3 }, { title: "Cancel one subscription you do not use", days: 4 }],
    };
    case "sleep": return {
      label: "Sleep", identity: "I am someone who protects my sleep.",
      obvious: "Set a bedtime alarm that means wind down, and charge your phone outside the bedroom.",
      attractive: "Make the wind-down a ritual you look forward to: dim lights, herbal tea, a few pages of a book.",
      easy: "Move your bedtime only 15 minutes earlier each week. Small shifts stick.",
      habits: [
        tick("phone", "Phone on the charger outside the bedroom", "When my bedtime alarm rings", "Plug it in across the room"),
        tick("wake", "Get up at the same time every day", "When my alarm rings", "Sit up and put your feet on the floor"),
        tick("winddown", "15 minutes without screens before bed", "After I brush my teeth at night", "Switch the screen off for 5 minutes", false),
      ],
      setup: [{ title: "Set a bedtime alarm for wind-down time", days: 0 }, { title: "Buy a cheap alarm clock so the phone can charge elsewhere", days: 3 }, { title: "Make the bedroom dark and cool", days: 4 }],
    };
    case "mind": return {
      label: "Mind", identity: "I am a calm, present person.",
      obvious: "Keep a cushion or chair in a quiet corner where you meditate, and leave it out.",
      attractive: "Pair it with something comforting: a warm drink, or soft music you only use for this.",
      easy: "Three slow breaths count. Sit for two minutes and let the time grow on its own.",
      habits: [
        mins("meditate", "Meditate", 2, 15, 45, "After I make my bed", "Sit and take three slow breaths"),
        tick("grateful", "Write 3 things I am grateful for", "After I brush my teeth at night", "Think of one good thing", false),
      ],
      setup: [{ title: "Pick a quiet corner and set up a cushion or chair", days: 0 }, { title: "Choose a free meditation timer or app", days: 0 }],
    };
    case "writing": return {
      label: "Writing", identity: "I am a writer: I write every day.",
      obvious: "Keep the document open on your screen, or a notebook and pen on the desk, ready to go.",
      attractive: "Write somewhere you enjoy, with a drink you like, and share small wins with a friend.",
      easy: "Write one sentence. Most days you will keep going, and on the others, one sentence still counts.",
      habits: [
        mins("write", "Write", 5, 30, 60, "After I sit at my desk with my coffee", "Write one sentence"),
        tick("idea", "Capture one idea in my notes", "After lunch", "Type a single line", false),
      ],
      setup: [{ title: "Create a document for the project and give it a title", days: 0 }, { title: "Outline the whole project in 10 bullet points", days: 3 }, { title: "Pick a weekly day to share or publish something", days: 3 }],
    };
    case "creative": return {
      label: "Creative", identity: "I am someone who practises my craft daily.",
      obvious: "Keep the instrument, sketchbook or camera out in the open, not in a cupboard.",
      attractive: "Practise the songs or subjects you love first, and share a small piece with someone each week.",
      easy: "Five minutes of practice. Pick it up and play or draw one thing.",
      habits: [
        mins("practice", "Practise my craft", 5, 30, 60, "After I finish dinner", "Pick it up and do one thing"),
        tick("make", "Make one small thing", "After my practice", "A single sketch, riff or photo", false),
      ],
      setup: [{ title: "Keep your instrument or sketchbook visible and ready", days: 0 }, { title: "Book a lesson or join a group or class", days: 5 }, { title: "Pick one small piece to finish and share this month", days: 7 }],
    };
    case "career": return {
      label: "Career", identity: "I am a professional who delivers steadily.",
      obvious: "Decide the night before what your most important task is, and write it where you will see it first.",
      attractive: "Start with the part of the work you enjoy, and celebrate each finished block.",
      easy: "Start with 15 minutes of focused work before email. The block grows to an hour.",
      habits: [
        mins("deep", "Deep work on my top goal", 15, 60, 60, "After I sit down at my desk, before opening email", "Open the file and work for 5 minutes"),
        tick("plan", "Plan tomorrow's top 3 priorities", "After I close my laptop", "Write the single most important one"),
        tick("reach", "Reach out to one person in my field", "After lunch", "Send a short message", false),
      ],
      setup: [{ title: "Write down what success looks like by the end of the year", days: 1 }, { title: "Update your CV and LinkedIn", days: 3 }, { title: "List 10 target companies or clients", days: 5 }, { title: "Ask someone senior for a 20-minute chat", days: 7 }],
    };
    case "nutrition": return {
      label: "Eating well", identity: "I am someone who nourishes my body.",
      obvious: "Put fruit and healthy snacks at eye level, and keep treats out of sight.",
      attractive: "Make healthy food taste good: learn two recipes you actually enjoy.",
      easy: "Add one good thing instead of cutting everything. One vegetable at one meal is enough to start.",
      habits: [
        tick("veg", "Add a vegetable or fruit to my first meal", "When I plate my lunch", "One piece of fruit"),
        tick("water", "Drink a glass of water", "After I wake up", "Pour the glass"),
        tick("cook", "Cook one meal at home", "After I get home", "Make something simple", false),
      ],
      setup: [{ title: "Clear junk food out of sight", days: 0 }, { title: "Stock healthy snacks at eye level", days: 1 }, { title: "Plan the week's meals on Sunday", days: 2 }],
    };
    case "social": return {
      label: "People", identity: "I am someone who shows up for the people I love.",
      obvious: "Put the people you care about on a list on your phone, and set a gentle daily reminder.",
      attractive: "Do things together that you both enjoy. Make the call a break you look forward to.",
      easy: "A one-line message counts. Two minutes of real attention is better than nothing.",
      habits: [
        tick("reach", "Message or call one person I care about", "After my morning coffee", "Send a short hello"),
        tick("attention", "10 minutes of full attention, phone away", "After dinner", "Put the phone in another room", false),
      ],
      setup: [{ title: "Put a monthly family or friends meetup in the calendar", days: 2 }, { title: "Note down birthdays and anniversaries", days: 3 }, { title: "Plan one outing or date this month", days: 5 }],
    };
    case "digital": return {
      label: "Focus", identity: "I am someone who controls my attention.",
      obvious: "Move the apps that distract you off the home screen, and keep the phone out of the room when you work.",
      attractive: "Reward a focused block with a break you enjoy: a walk, a tea, some music.",
      easy: "Start with a 15-minute block. Turn off one notification today. Make the bad habit harder, not forbidden.",
      habits: [
        tick("morning", "No phone for the first 30 minutes of the day", "When I wake up", "Leave it charging for 10 minutes", true),
        mins("focus", "Focus block with the phone away", 15, 60, 60, "After I sit down to work", "Phone in another room for 5 minutes"),
        tick("evening", "Screens off one hour before bed", "After dinner", "Turn the screen off 10 minutes earlier", false),
      ],
      setup: [{ title: "Turn off non-essential notifications", days: 0 }, { title: "Move social apps off the home screen or log out", days: 0 }, { title: "Buy an alarm clock so the phone does not sleep next to you", days: 3 }],
    };
    default: {
      const g = short(title);
      return {
        label: "Your goal", identity: "I am someone who keeps showing up for this.",
        obvious: "Decide exactly when and where you will work on it each day, and prepare what you need the night before.",
        attractive: "Pair the work with something you enjoy, and tell someone about your progress.",
        easy: "Make the first step two minutes long. Once you start, continuing is easy; starting is the hard part.",
        habits: [
          mins("work", `Work on: ${g}`, 2, 30, 60, "After I finish breakfast", "Open it and do the first tiny step"),
          tick("plan", "Plan tomorrow's one step", "After dinner", "Write one line", false),
        ],
        setup: [{ title: `Write the first 3 steps for "${g}"`, days: 1 }, { title: "Pick a daily time and place for it (when and where)", days: 0 }, { title: "Tell one person your goal and ask them to check in monthly", days: 2 }, { title: "Add a 10-minute weekly review on Sunday", days: 3 }],
      };
    }
  }
}

/** Four phases from today to the target date: show up, build, make it automatic, review. */
export function roadmap(today: string, target: string | null): Plan["roadmap"] {
  const total = Math.max(28, target ? diff(today, target) : 365);
  const cuts = [0, 0.25, 0.5, 0.8, 1].map((f) => addDays(today, Math.round(total * f)));
  const text = [
    ["Show up", "Do the tiny version every day. The goal is the habit, not the result. Do not judge, just count the days."],
    ["Build", "Let the daily amount grow. Keep the cue the same. Protect the streak: never miss twice."],
    ["Make it automatic", "It should feel like part of who you are. Add one related habit, or raise the bar a little."],
    ["Review and push", "Look at the year: keep what works, drop what does not, and take the goal across the line."],
  ];
  return text.map(([phase, t], i) => ({ phase, from: cuts[i], to: cuts[i + 1], text: t }));
}

export function buildPlan(title: string, category: Category, today: string, targetDate: string | null): Plan {
  const daysLeft = Math.max(1, targetDate ? diff(today, targetDate) : 365);
  const m = goalMath(title, category, daysLeft);
  const b = planBase(category, title, m.booksMinutes);
  const g = short(title, 30);
  return {
    category,
    label: b.label,
    identity: b.identity,
    laws: { obvious: b.obvious, attractive: b.attractive, easy: b.easy, satisfying: SATISFYING },
    habits: b.habits,
    setup: category === "general" ? b.setup : b.setup.map((s) => ({ ...s, title: `${s.title} (${g})` })),
    math: m.text,
    roadmap: roadmap(today, targetDate),
  };
}


/* ---------- AI-written plans ---------- */

/** What the AI returns and what is stored on the goal. Always passed through sanitizeAiPlan first. */
export interface AiPlan {
  identity: string;
  summary: string;
  math: string;
  laws: Plan["laws"];
  habits: HabitIdea[];
  setup: SetupIdea[];
  watchouts: string[];
}

const KINDS = ["tick", "minutes", "amount", "weigh"] as const;
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const num = (v: unknown): number => (typeof v === "number" && isFinite(v) ? v : 0);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Checks and tidies a plan from the AI (or from the database). Returns null when it is not usable.
 * Every number is clamped to something sensible and every text is length-limited, so a strange answer
 * can't create a 500-minute habit or flood the screen. Text is only ever rendered as plain text.
 */
export function sanitizeAiPlan(raw: unknown): AiPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const laws = (r.laws ?? {}) as Record<string, unknown>;
  const habits: HabitIdea[] = [];
  for (const x of Array.isArray(r.habits) ? r.habits.slice(0, 5) : []) {
    if (!x || typeof x !== "object") continue;
    const h = x as Record<string, unknown>;
    const name = str(h.name, 70);
    const kind = KINDS.find((k) => k === h.kind);
    if (!name || !kind) continue;
    const idea: HabitIdea = { key: `ai${habits.length}`, name, kind, cue: str(h.cue, 80), tiny: str(h.tiny, 120) || "Do the smallest possible version", core: false, why: str(h.why, 200) || undefined };
    if (kind === "minutes") {
      const start = clamp(Math.round(num(h.start)) || 5, 1, 120);
      const full = clamp(Math.round(num(h.full)) || start, start, 240);
      if (full === start) { idea.kind = "tick"; } else { idea.start = start; idea.full = full; idea.days = clamp(Math.round(num(h.days)) || 60, 14, 180); }
    } else if (kind === "amount") {
      const full = num(h.full);
      const unit = str(h.unit, 12);
      if (!(full > 0) || !unit) idea.kind = "tick"; else { idea.full = Math.round(full * 100) / 100; idea.unit = unit; }
    }
    habits.push(idea);
  }
  if (!habits.length) return null;
  habits.forEach((h, i) => { h.core = i < 2; }); // the first two are the ones to start with
  const setup: SetupIdea[] = [];
  for (const x of Array.isArray(r.setup) ? r.setup.slice(0, 6) : []) {
    if (!x || typeof x !== "object") continue;
    const t = x as Record<string, unknown>;
    const title = str(t.title, 120);
    if (title) setup.push({ title, days: clamp(Math.round(num(t.days)), 0, 60) });
  }
  const watchouts = (Array.isArray(r.watchouts) ? r.watchouts : []).map((w) => str(w, 220)).filter(Boolean).slice(0, 4);
  return {
    identity: str(r.identity, 120) || "I am someone who keeps showing up for this.",
    summary: str(r.summary, 700),
    math: str(r.math, 300),
    laws: { obvious: str(laws.obvious, 300), attractive: str(laws.attractive, 300), easy: str(laws.easy, 300), satisfying: str(laws.satisfying, 300) || SATISFYING },
    habits, setup, watchouts,
  };
}

/** The AI plan in the same shape the screen already knows, with the roadmap and label from the quick plan. */
export function planFromAi(ai: AiPlan, quick: Plan): Plan {
  return { ...quick, label: "Personal plan", identity: ai.identity, laws: ai.laws, habits: ai.habits, setup: ai.setup, math: ai.math || null, summary: ai.summary, watchouts: ai.watchouts, ai: true };
}
