import { CloudOff, RefreshCw } from "lucide-react-native";
import Banner from "./Banner";
import Button from "./Button";
import { useOfflineSync } from "@/lib/offlineQueue";

/** "Offline — meals will sync later" + pending count + Retry now. Hidden when all synced. */
export default function SyncStatusBanner() {
  const { isOnline, pending, syncing, retryNow } = useOfflineSync();
  if (isOnline && pending.length === 0) return null;

  const n = pending.length;
  const waiting = n > 0 ? `${n} meal${n > 1 ? "s" : ""} waiting to sync.` : "";
  return (
    <Banner
      tone="caution"
      icon={CloudOff}
      title={isOnline ? "Meals waiting to sync" : "You're offline"}
      message={
        isOnline
          ? `${waiting} ${pending[0]?.lastError ? "Last try failed — we'll keep trying." : ""}`.trim()
          : `Meals you log are saved on your phone and will sync later. ${waiting}`.trim()
      }
      accessory={
        isOnline && n > 0 ? (
          <Button size="sm" variant="outline" icon={RefreshCw} loading={syncing} onPress={retryNow}>
            Retry now
          </Button>
        ) : undefined
      }
    />
  );
}
