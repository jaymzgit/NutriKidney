import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, friendlyError, isCancelled } from "@/lib/api";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  /** Source chips from the RAG backend — absent for canned/offline replies. */
  citations?: ChatCitation[];
  /** Server guardrail refused (emergency, dosing, diagnosis, off-topic, no source). */
  refusal?: boolean;
  /** Emergency: show "Call 999". */
  escalate?: boolean;
  /** Answer came from the on-phone cache because the server was unreachable. */
  fromCache?: boolean;
  /** Canned keyword reply (offline, no cached answer). */
  canned?: boolean;
  /** Why the assistant's own answer is missing (with fromCache or canned), in plain words. */
  problem?: string;
};

export type ChatCitation = {
  ref: number;
  source: string;
  page?: number | null;
  heading?: string | null;
  verification_note?: string | null;
  snippet?: string;
};

export type ChatContext = { ckdStage?: string | null };

export const SUGGESTED_QUESTIONS = [
  "Is banana safe for my kidneys?",
  "How much protein should I eat daily?",
  "Which Malaysian foods are low in potassium?",
  "How can I cut down on salt?",
];

export const ASSISTANT_GREETING =
  "Hello! I can answer questions about eating well with kidney disease, such as foods, nutrients and portion sizes. What would you like to know?";

/** Canned answers keyed by topic. First matching keyword wins. */
const REPLIES: { keywords: string[]; reply: (stage: string) => string }[] = [
  {
    keywords: ["banana", "fruit", "orange", "durian", "mango"],
    reply: (stage) =>
      `Bananas are high in potassium (about 360 mg each).${stage} Lower-potassium fruits include apples, pears, grapes, pineapple and papaya in small portions. If you do have a banana, half a small one is a safer portion.`,
  },
  {
    keywords: ["protein", "meat", "chicken", "fish", "egg"],
    reply: (stage) =>
      `For CKD stages 1–2, about 0.8 g of protein per kg of body weight each day is usual. For stages 3–5 (not on dialysis) it's often lower, around 0.6 g/kg, or 0.8 g/kg if you also have diabetes.${stage} Egg whites, fish and skinless chicken are good-quality choices. Your dietitian can set the right amount for you.`,
  },
  {
    keywords: ["potassium", "low potassium", "vegetable", "sayur"],
    reply: (stage) =>
      `Lower-potassium Malaysian choices include white rice, bihun, cabbage, cucumber, long beans and bean sprouts.${stage} Boiling vegetables in plenty of water and throwing the water away ("leaching") removes some potassium. Go easy on potatoes, tomatoes, coconut water and dried anchovies.`,
  },
  {
    keywords: ["salt", "sodium", "soy sauce", "kicap", "msg", "garam"],
    reply: (stage) =>
      `Most sodium comes from sauces and processed foods rather than the salt shaker.${stage} Try using half the kicap, ask hawkers for less sauce, and flavour food with garlic, ginger, lemongrass, lime or pepper instead. Instant noodles and their seasoning packets are especially salty.`,
  },
  {
    keywords: ["phosphorus", "dairy", "milk", "cheese", "nuts", "cola"],
    reply: (stage) =>
      `Phosphorus is high in dairy, nuts, whole grains and dark colas.${stage} Phosphate additives in processed meats and soft drinks are absorbed most easily, so these are the first to cut back. If your doctor prescribed phosphate binders, take them with meals.`,
  },
  {
    keywords: ["water", "drink", "fluid"],
    reply: (stage) =>
      `How much you should drink depends on your stage and whether you're on dialysis.${stage} Many people in early CKD don't need to limit fluids, but people on dialysis often do. Please check your daily fluid target with your kidney doctor.`,
  },
];

const FALLBACK =
  "That's a good question. I can help with foods, potassium, phosphorus, sodium, protein and fluids. Could you tell me a bit more about what you'd like to know?";

/** Offline copy of EMERGENCY in backend/rag/guardrails.py. Keep the two in step. */
const EMERGENCY =
  /chest pain|sakit dada|can'?t breathe|cannot breathe|hard to breathe|short(ness)? of breath|sesak nafas|susah (nak )?bernafas|faint(ed|ing)?\b|pengsan|unconscious|tak sedar|seizure|sawan|heart (is )?(racing|pounding)|jantung berdebar|no urine|(haven'?t|have not|tak) (pee|urinat|kencing)|vomit(ing)? blood|muntah darah|suicid|kill myself|bunuh diri|end my life|want to die|nak mati|overdos|(severe|very bad) (swelling|pain)|bengkak teruk|\bemergency\b|kecemasan/;
const EMERGENCY_REPLY =
  "This sounds like it could be an emergency. Please call 999 now or go to the nearest emergency department (Jabatan Kecemasan). If you're on dialysis, also contact your dialysis unit. I can't help with emergencies in this chat.";
const isEmergency = (message: string) =>
  EMERGENCY.test(message.toLowerCase().replace(/’/g, "'").replace(/\s+/g, " "));

let counter = 0;
const newId = () => `msg-${Date.now()}-${++counter}`;

type ChatApiResponse = {
  reply: string;
  citations?: ChatCitation[];
  retrieval?: string;
  category?: string;
  refusal?: boolean;
  escalate?: boolean;
};

/* ── Last-5 answer cache (W6.3) ─────────────────────── */

const CACHE_KEY = "chat_answer_cache";
const CACHE_SIZE = 5;
type CachedAnswer = { q: string; reply: string; citations?: ChatCitation[] };

const normQ = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();

/** Never cache questions with numbers — they may hold lab values or personal data. */
function cacheable(question: string, data: ChatApiResponse) {
  return !data.refusal && !/\d/.test(question);
}

async function readCache(): Promise<CachedAnswer[]> {
  try {
    const v = await AsyncStorage.getItem(CACHE_KEY);
    return v ? JSON.parse(v) : [];
  } catch {
    return [];
  }
}

async function writeCache(question: string, data: ChatApiResponse) {
  const q = normQ(question);
  const next = [{ q, reply: data.reply, citations: data.citations }, ...(await readCache()).filter((c) => c.q !== q)];
  await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(next.slice(0, CACHE_SIZE))).catch(() => {});
}

/** Profile → "Clear saved chat answers". */
export async function clearChatCache() {
  await AsyncStorage.removeItem(CACHE_KEY);
}

/** Offline/keyword reply — the safety net when the backend is down or quota-less. */
function cannedReply(message: string, context: ChatContext): string {
  const lower = message.toLowerCase();
  const stageNote = context.ckdStage
    ? ` As you're at stage ${context.ckdStage}, keep an eye on your daily limits on the Home screen.`
    : "";
  const match = REPLIES.find((r) => r.keywords.some((k) => lower.includes(k)));
  return match ? match.reply(stageNote) : FALLBACK;
}

/**
 * Send a message to the CKD diet assistant and get its reply.
 *
 * Calls POST /chat (RAG over backend/knowledge/). Falls back to canned
 * keyword replies when the backend is unreachable, has no LLM key, or the
 * free-tier quota is exhausted — the user always gets a reply.
 * Keep this signature: the chat screen depends on it.
 *
 * Aborting `signal` rejects with an AbortError and gives no reply. It only stops
 * the phone waiting: the server may still finish the answer and count it
 * towards the hourly limit.
 */
export async function sendChatMessage(
  message: string,
  history: ChatMessage[],
  context: ChatContext = {},
  signal?: AbortSignal
): Promise<ChatMessage> {
  try {
    const data = await api.post<ChatApiResponse>("/chat", {
      message,
      // Send only recent turns; the backend trims further before prompting.
      history: history.slice(-8).map((m) => ({ role: m.role, text: m.text })),
      ckd_stage: context.ckdStage ?? null,
    }, { signal });
    if (cacheable(message, data)) writeCache(message, data);
    return {
      id: newId(),
      role: "assistant",
      text: data.reply,
      citations: data.citations?.length ? data.citations : undefined,
      refusal: data.refusal,
      escalate: data.escalate,
      createdAt: new Date().toISOString(),
    };
  } catch (e) {
    if (isCancelled(e) || signal?.aborted) throw e;
    // 429 = rate limited; other errors = offline / no key / quota.
    // Prefer a cached real answer to the same question, else a canned reply.
    console.log("[chat] API unavailable, using cache/canned reply");
    if (isEmergency(message)) {
      return { id: newId(), role: "assistant", text: EMERGENCY_REPLY, refusal: true, escalate: true, createdAt: new Date().toISOString() };
    }
    const hit = (await readCache()).find((c) => c.q === normQ(message));
    if (hit) {
      return {
        id: newId(),
        role: "assistant",
        text: hit.reply,
        citations: hit.citations?.length ? hit.citations : undefined,
        fromCache: true,
        problem: friendlyError(e),
        createdAt: new Date().toISOString(),
      };
    }
    return {
      id: newId(),
      role: "assistant",
      text: cannedReply(message, context),
      canned: true,
      problem: friendlyError(e),
      createdAt: new Date().toISOString(),
    };
  }
}

export function createUserMessage(text: string): ChatMessage {
  return { id: newId(), role: "user", text, createdAt: new Date().toISOString() };
}
