import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  CloudOff,
  Phone,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
} from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import IconButton from "@/components/IconButton";
import Button from "@/components/Button";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import Banner from "@/components/Banner";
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
import type { ChatMessage } from "@/mocks/chat";

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/** Collapsed "Sources" card: snippet, heading and verification note per source (W6.2). */
function SourcesCard({ citations }: { citations: NonNullable<ChatMessage["citations"]> }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <View className="mt-2 border-t border-border pt-2">
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="flex-row items-center min-h-touch active:opacity-70"
      >
        <BookOpen size={16} color={colors.primary} />
        <Text className="flex-1 text-caption font-bold text-primary ml-1">
          {citations.length} source{citations.length > 1 ? "s" : ""}
        </Text>
        <Chevron size={16} color={colors.primary} />
      </Pressable>
      {open
        ? citations.map((c) => (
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
          ))
        : null}
    </View>
  );
}

function CitationChips({ citations }: { citations: NonNullable<ChatMessage["citations"]> }) {
  return (
    <View className="flex-row flex-wrap mt-2" accessibilityLabel="Sources">
      {citations.map((c) => (
        <View
          key={c.ref}
          className="bg-muted rounded-sm px-3 py-1 mr-2 mb-2"
          accessible
          accessibilityLabel={`Source ${c.ref}: ${c.source}${c.page ? `, page ${c.page}` : ""}`}
        >
          <Text className="text-caption text-foreground" numberOfLines={1}>
            [{c.ref}] {c.source}
            {c.page ? ` p.${c.page}` : ""}
            {c.heading ? ` · ${c.heading}` : ""}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Bubble({ message }: { message: ChatMessage }) {
  const { colors } = useTheme();
  const isUser = message.role === "user";
  return (
    <View
      className={`flex-row mb-4 ${isUser ? "justify-end" : "justify-start"}`}
      accessible
      accessibilityLabel={`${isUser ? "You" : "Assistant"} said: ${message.text}`}
    >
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
          >
            {message.text}
          </Text>
          {!isUser && message.citations?.length ? (
            <>
              <CitationChips citations={message.citations} />
              <SourcesCard citations={message.citations} />
            </>
          ) : null}
          {!isUser && message.escalate ? (
            <Pressable
              // Demo build: must never dial. Before real use, open "tel:999" here.
              onPress={() =>
                Alert.alert(
                  "Demo: no call was made",
                  "This demo app cannot call 999. In a real emergency, dial 999 from your phone."
                )
              }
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
                ? "Saved answer from earlier — couldn't reach the assistant."
                : "Couldn't reach the assistant. Quick answer, not checked against sources."}
            </Text>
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

function TypingIndicator() {
  const { colors, reduceMotion } = useTheme();
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.stagger(
        160,
        dots.map((d) =>
          Animated.sequence([
            Animated.timing(d, { toValue: 1, duration: 300, useNativeDriver: true }),
            Animated.timing(d, { toValue: 0.3, duration: 300, useNativeDriver: true }),
          ])
        )
      )
    );
    loop.start();
    return () => loop.stop();
  }, [dots, reduceMotion]);

  return (
    <View
      className="flex-row mb-4"
      accessible
      accessibilityLabel="Assistant is typing"
      accessibilityLiveRegion="polite"
    >
      <View className="flex-row items-center bg-card border border-border rounded-lg rounded-bl-sm px-4 py-4">
        {dots.map((d, i) => (
          <Animated.View
            key={i}
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              marginHorizontal: 3,
              backgroundColor: colors.mutedForeground,
              opacity: reduceMotion ? 1 : d,
            }}
          />
        ))}
      </View>
    </View>
  );
}

export default function Chat() {
  const { user } = useAuth();
  const { isOnline } = useOfflineSync();
  const { colors } = useTheme();
  const { space } = useTabBar();
  const scrollRef = useRef<ScrollView>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [greetingAt] = useState(() => new Date().toISOString());

  const request = useCallback(
    async (userMsg: ChatMessage, history: ChatMessage[]) => {
      setFailedId(null);
      setSending(true);
      try {
        const reply = await sendChatMessage(userMsg.text, history, {
          ckdStage: user?.ckd_stage,
        });
        setMessages((prev) => [...prev, reply]);
      } catch {
        setFailedId(userMsg.id);
      } finally {
        setSending(false);
      }
    },
    [user?.ckd_stage]
  );

  const send = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || sending) return;
      const userMsg = createUserMessage(trimmed);
      const history = messages;
      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      Keyboard.dismiss();
      request(userMsg, history);
    },
    [messages, request, sending]
  );

  const retry = () => {
    const idx = messages.findIndex((m) => m.id === failedId);
    if (idx < 0) return;
    request(messages[idx], messages.slice(0, idx));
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

  const canSend = input.trim().length > 0 && !sending;

  return (
    <Screen
      scroll={false}
      header={
        <ScreenHeader
          title="Diet assistant"
          subtitle="General guidance only — not medical advice"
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
          if (messages.length > 0) scrollRef.current?.scrollToEnd({ animated: true });
        }}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        <MedicalDisclaimer />
        {!isOnline ? (
          <Banner
            tone="caution"
            icon={CloudOff}
            title="Offline — showing cached answers"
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
              <Pressable
                key={q}
                onPress={() => send(q)}
                accessibilityRole="button"
                className="min-h-touch justify-center bg-telang-soft rounded-md px-4 py-3 mb-2 active:opacity-70"
              >
                <Text className="text-body text-foreground">{q}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {messages.map((m) => (
          <View key={m.id}>
            <Bubble message={m} />
            {m.id === failedId ? (
              <View className="items-end mb-4 -mt-2">
                <View className="flex-row items-center mb-2">
                  <AlertCircle size={16} color={colors.danger} />
                  <Text className="text-caption font-bold text-danger ml-1">
                    Not sent — check your connection
                  </Text>
                </View>
                <Button variant="outline" size="sm" icon={RefreshCw} onPress={retry}>
                  Try again
                </Button>
              </View>
            ) : null}
          </View>
        ))}

        {sending ? <TypingIndicator /> : null}
      </ScrollView>

      {/* Composer */}
      <View className="flex-row items-end px-[16px] pt-2" style={{ paddingBottom: 12 + space }}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Type your question…"
          placeholderTextColor={colors.mutedForeground}
          selectionColor={colors.primary}
          accessibilityLabel="Your question"
          multiline
          className="flex-1 min-h-[52px] rounded-lg bg-card border border-input px-4 py-3 text-body text-foreground"
          style={{ maxHeight: 128, textAlignVertical: "center" }}
        />
        <Pressable
          onPress={() => send(input)}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="Send message"
          accessibilityState={{ disabled: !canSend }}
          className={`h-12 w-12 ml-2 rounded-full items-center justify-center bg-primary ${
            canSend ? "" : "opacity-40"
          }`}
        >
          <Send size={20} color={colors.primaryForeground} />
        </Pressable>
      </View>
    </Screen>
  );
}
