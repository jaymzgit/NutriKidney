import { useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Alert,
  Keyboard,
  Linking,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  AlertCircle,
  CloudOff,
  Phone,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  X,
} from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import IconButton from "@/components/IconButton";
import Button from "@/components/Button";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import Banner from "@/components/Banner";
import Disclosure from "@/components/Disclosure";
import WaitState from "@/components/WaitState";
import { useOfflineSync } from "@/lib/offlineQueue";
import { useAuth } from "@/lib/AuthContext";
import { useTheme } from "@/lib/theme";
import { useTabBar } from "@/lib/tabBar";
import {
  ASSISTANT_GREETING,
  SUGGESTED_QUESTIONS,
  createUserMessage,
  sendChatMessage,
} from "@/mocks/chat";
import { useDebounced } from "@/lib/timing";
import type { ChatCitation, ChatMessage } from "@/mocks/chat";

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/** Closed until tapped. Opens to the names, page and quote behind each [1] in the answer. */
function Sources({ citations }: { citations: ChatCitation[] }) {
  const { colors } = useTheme();
  return (
    <Disclosure
      title={`${citations.length} source${citations.length > 1 ? "s" : ""}`}
      className="mt-2 border-t border-border"
    >
      {citations.map((c) => (
        <View key={c.ref} className="bg-muted rounded-sm p-3 mb-2">
          <Text className="text-caption font-bold text-foreground">
            [{c.ref}] {c.source}
            {c.page ? ` · p.${c.page}` : ""}
          </Text>
          {c.heading ? <Text className="text-caption text-muted-foreground">{c.heading}</Text> : null}
          {c.snippet ? <Text className="text-caption text-foreground mt-1">"{c.snippet}…"</Text> : null}
          {c.verification_note ? (
            <View className="flex-row items-center mt-1">
              <ShieldCheck size={14} color={colors.primary} />
              <Text className="flex-1 text-caption text-primary ml-1">{c.verification_note}</Text>
            </View>
          ) : null}
        </View>
      ))}
    </Disclosure>
  );
}

/** Only ever from a tap. Opens the phone's dialler with 999 filled in; the user makes the call. */
const callEmergency = () =>
  Linking.openURL("tel:999").catch(() =>
    Alert.alert("We couldn't open your phone app", "Dial 999 from your phone.")
  );

function Bubble({ message, onRetry }: { message: ChatMessage; onRetry?: () => void }) {
  const { colors } = useTheme();
  const isUser = message.role === "user";
  return (
    <View className={`flex-row mb-4 ${isUser ? "justify-end" : "justify-start"}`}>
      <View className="max-w-[88%]">
        <View
          className={`px-4 py-3 rounded-lg ${
            isUser
              ? "bg-primary rounded-br-sm"
              : "bg-card border border-border rounded-bl-sm"
          }`}
        >
          <Text
            className={`text-body ${isUser ? "text-primary-foreground" : "text-foreground"}`}
            selectable
            accessibilityLabel={`${isUser ? "You" : "Assistant"} said: ${message.text}`}
          >
            {message.text}
          </Text>
          {!isUser && message.citations?.length ? (
            <Sources citations={message.citations} />
          ) : null}
          {!isUser && message.escalate ? (
            <Pressable
              onPress={callEmergency}
              accessibilityRole="button"
              accessibilityLabel="Call 999 emergency"
              className="flex-row items-center justify-center bg-danger rounded-md min-h-touch mt-3 active:opacity-80"
            >
              <Phone size={18} color={colors.dangerForeground} />
              <Text className="text-body font-bold text-danger-foreground ml-2">Call 999</Text>
            </Pressable>
          ) : null}
          {!isUser && (message.fromCache || message.canned) ? (
            <Text className="text-caption text-muted-foreground mt-2">
              {message.fromCache
                ? `${message.problem} This is a saved answer from earlier.`
                : `${message.problem} This is a quick answer, not checked against sources.`}
            </Text>
          ) : null}
          {onRetry ? (
            <Button variant="outline" size="sm" icon={RefreshCw} onPress={onRetry} className="mt-3">
              Ask again
            </Button>
          ) : null}
        </View>
        <Text
          className={`text-caption text-muted-foreground mt-1 ${isUser ? "text-right" : ""}`}
        >
          {formatTime(message.createdAt)}
        </Text>
      </View>
    </View>
  );
}

function Question({ text, onPress }: { text: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="min-h-touch justify-center bg-telang-soft rounded-md px-4 py-3 mb-2 active:opacity-70"
    >
      <Text className="text-body text-foreground">{text}</Text>
    </Pressable>
  );
}

export default function Chat() {
  const { user } = useAuth();
  const { isOnline } = useOfflineSync();
  const { colors, reduceMotion } = useTheme();
  const { space } = useTabBar();
  const scrollRef = useRef<ScrollView>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [greetingAt] = useState(() => new Date().toISOString());

  // A half-typed question is kept if the app closes. A question from Search arrives in ?q=.
  const router = useRouter();
  const { q: asked } = useLocalSearchParams<{ q?: string }>();
  const draftKey = `chat_draft_${user?.id}`;
  const draftLoaded = useRef(false);
  const draft = useDebounced(input, 500);
  useEffect(() => {
    draftLoaded.current = false;
    AsyncStorage.getItem(draftKey)
      .then((v) => v && setInput((typed) => typed || v))
      .catch(() => {})
      .finally(() => (draftLoaded.current = true));
  }, [draftKey]);
  useEffect(() => {
    if (!draftLoaded.current) return;
    (draft ? AsyncStorage.setItem(draftKey, draft) : AsyncStorage.removeItem(draftKey)).catch(() => {});
  }, [draft, draftKey]);
  useEffect(() => {
    if (!asked) return;
    setInput(asked);
    router.setParams({ q: undefined });
  }, [asked, router]);

  // The question being answered. A cancelled one no longer matches, so a late reply is dropped.
  const asking = useRef<ChatMessage | null>(null);
  const abort = useRef<AbortController | null>(null);

  const request = useCallback(
    async (userMsg: ChatMessage, history: ChatMessage[]) => {
      asking.current = userMsg;
      const { signal } = (abort.current = new AbortController());
      setFailedId(null);
      setSending(true);
      try {
        const reply = await sendChatMessage(userMsg.text, history, {
          ckdStage: user?.ckd_stage,
        }, signal);
        if (asking.current === userMsg) setMessages([...history, userMsg, reply]);
      } catch {
        if (asking.current === userMsg) setFailedId(userMsg.id);
      } finally {
        if (asking.current === userMsg) {
          asking.current = null;
          setSending(false);
        }
      }
    },
    [user?.ckd_stage]
  );

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    const userMsg = createUserMessage(trimmed);
    setMessages([...messages, userMsg]);
    if (text === input) setInput(""); // a suggested question keeps what was being typed
    Keyboard.dismiss();
    request(userMsg, messages);
  };

  /** Ask the question at `index` again, replacing the reply it got. */
  const retry = (index: number) => {
    const userMsg = { ...messages[index] };
    const history = messages.slice(0, index);
    setMessages([...history, userMsg]);
    request(userMsg, history);
  };

  /** Stop waiting and give the question back, so it can be changed. */
  const cancel = () => {
    const userMsg = asking.current;
    if (!userMsg) return;
    asking.current = null;
    abort.current?.abort();
    setSending(false);
    setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
    setInput((typed) => [userMsg.text, typed].filter(Boolean).join("\n"));
  };

  const clearChat = () =>
    Alert.alert("Start a new chat?", "This clears the current conversation.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "New chat",
        onPress: () => {
          setMessages([]);
          setFailedId(null);
        },
      },
    ]);

  // Follow new messages, but stay put when the reader opens a source.
  const scrolledFor = useRef("");
  const followNewMessages = () => {
    const now = `${messages.length}-${sending}-${failedId}`;
    if (messages.length === 0 || scrolledFor.current === now) return;
    scrolledFor.current = now;
    scrollRef.current?.scrollToEnd({ animated: !reduceMotion });
  };

  const last = messages.length - 1;
  const unasked = SUGGESTED_QUESTIONS.filter((q) => !messages.some((m) => m.text === q));
  const canSend = input.trim().length > 0 && !sending;

  return (
    <Screen
      scroll={false}
      header={
        <ScreenHeader
          title="Diet assistant"
          subtitle="General guidance only, not medical advice"
          right={
            messages.length > 0 ? (
              <IconButton
                icon={RotateCcw}
                accessibilityLabel="Start a new chat"
                onPress={clearChat}
                disabled={sending}
              />
            ) : undefined
          }
        />
      }
    >
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        onLayout={() => {
          // The keyboard shrinks this list: keep the latest message in view.
          if (messages.length > 0) scrollRef.current?.scrollToEnd({ animated: !reduceMotion });
        }}
        onContentSizeChange={followNewMessages}
      >
        <MedicalDisclaimer />
        {!isOnline ? (
          <Banner
            tone="caution"
            icon={CloudOff}
            title="You're offline. Showing saved answers"
            message="Questions you asked before are answered from your phone. New questions get a quick offline reply."
          />
        ) : null}

        <Bubble
          message={{
            id: "greeting",
            role: "assistant",
            text: ASSISTANT_GREETING,
            createdAt: greetingAt,
          }}
        />

        {messages.length === 0 ? (
          <View className="mt-2">
            <Text className="text-caption font-bold text-muted-foreground mb-2">
              Try asking
            </Text>
            {SUGGESTED_QUESTIONS.map((q) => (
              <Question key={q} text={q} onPress={() => send(q)} />
            ))}
          </View>
        ) : null}

        {messages.map((m, i) => (
          <View key={m.id}>
            <Bubble
              message={m}
              // The assistant was out of reach: offer the real answer again.
              onRetry={i === last && i > 0 && !sending && (m.canned || m.fromCache) ? () => retry(i - 1) : undefined}
            />
            {m.id === failedId ? (
              <View className="items-end mb-4 -mt-2">
                <View className="flex-row items-center mb-2">
                  <AlertCircle size={16} color={colors.danger} />
                  <Text className="text-caption font-bold text-danger ml-1">
                    Not sent. Check your connection
                  </Text>
                </View>
                <Button variant="outline" size="sm" icon={RefreshCw} onPress={() => retry(i)}>
                  Try again
                </Button>
              </View>
            ) : null}
          </View>
        ))}

        {sending ? (
          <View className="bg-card border border-border rounded-lg rounded-bl-sm px-3 mb-4">
            <WaitState
              title="Looking for an answer"
              slowAfterMs={8000}
              slowMessage="This is taking longer than usual. You can keep waiting, or cancel and change your question."
              actions={[{ label: "Cancel", icon: X, onPress: cancel }]}
            />
          </View>
        ) : null}

        {messages.length > 0 && !sending && !failedId && unasked.length > 0 ? (
          <Disclosure title="More questions to ask">
            {unasked.map((q) => (
              <Question key={q} text={q} onPress={() => send(q)} />
            ))}
          </Disclosure>
        ) : null}
      </ScrollView>

      {/* Composer */}
      <View className="flex-row items-end px-[16px] pt-2 border-t border-border" style={{ paddingBottom: 12 + space }}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Type your question…"
          placeholderTextColor={colors.mutedForeground}
          selectionColor={colors.primary}
          accessibilityLabel="Your question"
          multiline
          maxLength={4000}
          className="flex-1 min-h-[52px] rounded-lg bg-card border border-input px-4 py-3 text-body text-foreground"
          style={{ maxHeight: 128, textAlignVertical: "center" }}
        />
        <Pressable
          onPress={() => send(input)}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="Send message"
          accessibilityState={{ disabled: !canSend }}
          className={`h-12 w-12 ml-2 rounded-full items-center justify-center bg-primary active:opacity-70 ${
            canSend ? "" : "opacity-40"
          }`}
        >
          <Send size={20} color={colors.primaryForeground} />
        </Pressable>
      </View>
    </Screen>
  );
}
