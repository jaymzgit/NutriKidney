import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AlertOctagon, CheckCircle2, Info } from "lucide-react-native";
import { useTheme } from "@/lib/theme";

type Tone = "success" | "danger" | "info";
type ToastOptions = {
  /** One short button, e.g. Undo or Retry. */
  action?: { label: string; onPress: () => void };
  durationMs?: number;
};
type ToastData = { id: number; message: string; tone: Tone } & ToastOptions;
type ShowToast = (message: string, tone?: Tone, options?: ToastOptions) => void;

const ToastContext = createContext<ShowToast | undefined>(undefined);

const DURATION_MS = 3500;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastData | null>(null);
  const idRef = useRef(0);

  const show = useCallback<ShowToast>((message, tone = "success", options) => {
    idRef.current += 1;
    setToast({ id: idRef.current, message, tone, ...options });
    AccessibilityInfo.announceForAccessibility(
      options?.action ? `${message}. ${options.action.label} button available.` : message
    );
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast ? (
        <ToastView key={toast.id} toast={toast} onDone={() => setToast((t) => (t?.id === toast.id ? null : t))} />
      ) : null}
    </ToastContext.Provider>
  );
}

function ToastView({ toast, onDone }: { toast: ToastData; onDone: () => void }) {
  const { colors, reduceMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const anim = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  const hide = useCallback(() => {
    Animated.timing(anim, {
      toValue: 0,
      duration: reduceMotion ? 0 : 200,
      useNativeDriver: true,
    }).start(onDone);
  }, [anim, onDone, reduceMotion]);

  useEffect(() => {
    if (!reduceMotion) {
      Animated.timing(anim, { toValue: 1, duration: 300, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }).start();
    }
    const t = setTimeout(hide, toast.durationMs ?? DURATION_MS);
    return () => clearTimeout(t);
  }, [anim, hide, reduceMotion, toast.durationMs]);

  const Icon = { success: CheckCircle2, danger: AlertOctagon, info: Info }[toast.tone];
  const iconColor = { success: colors.primary, danger: colors.danger, info: colors.info }[
    toast.tone
  ];

  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", top: insets.top + 8, left: 16, right: 16 }}
    >
      <Animated.View
        style={{
          opacity: anim,
          transform: [
            { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) },
          ],
        }}
      >
        <View
          className="flex-row items-center bg-card border border-border rounded-md pl-4 pr-2 self-center w-full max-w-[600px]"
          style={{
            shadowColor: colors.shadow,
            shadowOpacity: 0.18,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
            elevation: 8,
          }}
        >
          <Pressable
            onPress={hide}
            accessibilityRole="alert"
            accessibilityHint="Tap to dismiss"
            className="flex-1 flex-row items-center py-4 pr-2 active:opacity-70"
          >
            <Icon size={24} color={iconColor} />
            <Text className="flex-1 ml-3 text-body font-bold text-foreground">{toast.message}</Text>
          </Pressable>
          {toast.action ? (
            <Pressable
              onPress={() => {
                toast.action?.onPress();
                hide();
              }}
              accessibilityRole="button"
              className="min-h-touch min-w-touch px-3 items-center justify-center rounded-sm active:bg-primary-soft"
            >
              <Text className="text-body font-bold text-primary">{toast.action.label}</Text>
            </Pressable>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}
