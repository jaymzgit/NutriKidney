import { useEffect, useState } from "react";
import { Text } from "react-native";

/** Shown under a busy button once the wait runs long. */
export default function SlowNote({
  active,
  message = "This is slower than usual. Please keep the app open.",
  afterMs = 6000,
}: {
  active: boolean;
  message?: string;
  afterMs?: number;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!active) return;
    const t = setTimeout(() => setSlow(true), afterMs);
    return () => clearTimeout(t);
  }, [active, afterMs]);
  return active && slow ? (
    <Text className="text-caption text-muted-foreground text-center mt-3" accessibilityLiveRegion="polite">
      {message}
    </Text>
  ) : null;
}
