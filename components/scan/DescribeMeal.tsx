import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, Text, View } from "react-native";
import { MessageSquareText, X } from "lucide-react-native";
import Button from "@/components/Button";
import TextField from "@/components/TextField";
import { useToast } from "@/components/Toast";
import WaitState from "@/components/WaitState";
import { api, friendlyError } from "@/lib/api";
import { CLASS_NAMES } from "@/lib/yolo";
import type { CartItem, FoodResult } from "./cart";
import { toCartItem } from "./foods";

/** State lives in the screen, so switching to Scan and back keeps the text. */
export function useDescribeMeal(onFound: (items: CartItem[]) => void) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);

  const cancel = useCallback(() => {
    job.current?.abort();
    setParsing(false);
  }, []);

  const submit = useCallback(async () => {
    const description = text.trim();
    if (description.length < 3) {
      setError("Type at least one food, for example nasi lemak.");
      return;
    }
    Keyboard.dismiss();
    const { signal } = (job.current = new AbortController());
    setError(null);
    setParsing(true);
    try {
      // Sync endpoint: the AI step takes a few seconds, with a simple parser as backup.
      const res = await api.post<{ items: FoodResult[] }>("/food/parse", { text: description }, { signal });
      if (signal.aborted) return;
      const found = res.items.filter((i) => i.calories > 0);
      const unknown = res.items.length - found.length;
      if (found.length === 0) {
        setError(
          `We didn't find a dish we know. The app covers ${CLASS_NAMES.length} Malaysian dishes for now. Change the text, or search for the dish above.`
        );
        return;
      }
      onFound(found.map((f) => toCartItem(f)));
      setText("");
      toast(
        `Added ${found.length} food${found.length > 1 ? "s" : ""}. Check the portions.` +
          (unknown ? ` ${unknown} not covered yet.` : ""),
        "info"
      );
    } catch (e) {
      if (!signal.aborted) setError(`${friendlyError(e)} You can still search for each food above.`);
    } finally {
      if (!signal.aborted) setParsing(false);
    }
  }, [text, onFound, toast]);

  const change = useCallback((t: string) => {
    setText(t);
    setError(null);
  }, []);

  return { text, change, parsing, error, submit, cancel };
}

export default function DescribeMeal({ describe }: { describe: ReturnType<typeof useDescribeMeal> }) {
  const { text, change, parsing, error, submit, cancel } = describe;
  return (
    <View className="mt-4 border-t border-border pt-4">
      {parsing ? (
        <WaitState
          title="Finding the foods in your description"
          slowMessage="This is taking longer than usual. You can keep waiting, or cancel and search for each food."
          actions={[{ label: "Cancel", icon: X, onPress: cancel }]}
        />
      ) : (
        <>
          <TextField
            label="Or describe your meal"
            value={text}
            onChangeText={change}
            placeholder="e.g. one plate of nasi lemak and a curry puff"
            hint="Uses AI online to pick out each food and portion. Always check the result."
            error={error}
            accessibilityLabel="Describe your meal in words"
            multiline
            style={{ minHeight: 80, textAlignVertical: "top" }}
            maxLength={500}
          />
          <Button variant="outline" icon={MessageSquareText} onPress={submit}>
            Find these foods
          </Button>
        </>
      )}
      {parsing ? <Text className="text-caption text-muted-foreground text-center">Your text is kept if you cancel.</Text> : null}
    </View>
  );
}
