import { CloudOff, RefreshCw } from "lucide-react-native";
import Banner from "./Banner";
import Button from "./Button";

/** The last refresh failed but saved content is still on screen. */
export default function RefreshNote({ onRetry, busy }: { onRetry: () => void; busy: boolean }) {
  return (
    <Banner
      tone="caution"
      icon={CloudOff}
      title="Couldn't refresh"
      message="Showing the meals saved on your phone."
      accessory={
        <Button size="sm" variant="outline" icon={RefreshCw} loading={busy} onPress={onRetry} className="ml-2">
          Retry
        </Button>
      }
    />
  );
}
