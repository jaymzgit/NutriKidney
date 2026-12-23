import { useEffect, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform } from "react-native";

/** Keeps inputs above the keyboard. Android edge-to-edge windows no longer resize for it. */
export default function KeyboardAvoider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const subs = [
      Keyboard.addListener("keyboardDidShow", () => setOpen(true)),
      Keyboard.addListener("keyboardDidHide", () => setOpen(false)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  return (
    <KeyboardAvoidingView
      behavior="padding"
      // Android's hide event reports a height without the system bars, which would leave a gap.
      enabled={Platform.OS === "ios" || open}
      className="flex-1"
    >
      {children}
    </KeyboardAvoidingView>
  );
}
