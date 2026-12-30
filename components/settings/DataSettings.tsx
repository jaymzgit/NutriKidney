import { Alert, Text } from "react-native";
import { Trash2 } from "lucide-react-native";
import Button from "@/components/Button";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import { useToast } from "@/components/Toast";
import { clearChatCache } from "@/mocks/chat";

export default function DataSettings() {
  const toast = useToast();

  const clear = () =>
    clearChatCache().then(
      () => toast("Saved chat answers cleared"),
      () => toast("Could not clear the saved answers", "danger", { action: { label: "Retry", onPress: clear } })
    );

  return (
      <Card className="mb-3">
        <SectionTitle title="Saved chat answers" className="mb-2" />
        <Text className="text-caption text-muted-foreground mb-4">
          The last 5 answers are kept on this phone so the assistant works offline.
        </Text>
        <Button
          variant="outline"
          icon={Trash2}
          onPress={() =>
            Alert.alert("Clear saved chat answers?", "Removes the last 5 answers kept for offline use.", [
              { text: "Cancel", style: "cancel" },
              { text: "Clear", style: "destructive", onPress: clear },
            ])
          }
        >
          Clear saved chat answers
        </Button>
      </Card>
  );
}
