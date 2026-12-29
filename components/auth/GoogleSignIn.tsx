import { useState } from "react";
import { Text, View } from "react-native";
import Button from "@/components/Button";
import GoogleIcon from "@/components/GoogleIcon";
import { useAuth } from "@/lib/AuthContext";

/** "or" line and the Google button. `onBusy` lets the screen turn its other buttons off meanwhile. */
export default function GoogleSignIn({
  onError,
  onBusy,
  disabled,
}: {
  onError: (message: string) => void;
  onBusy: (busy: boolean) => void;
  disabled?: boolean;
}) {
  const { signInWithGoogle } = useAuth();
  const [loading, setLoading] = useState(false);

  const handlePress = async () => {
    onError("");
    setLoading(true);
    onBusy(true);
    try {
      await signInWithGoogle();
    } catch (e: any) {
      onError(e.message); // AuthContext already words these for the user
    } finally {
      setLoading(false);
      onBusy(false);
    }
  };

  return (
    <>
      <View className="flex-row items-center my-6">
        <View className="flex-1 h-px bg-border" />
        <Text className="mx-4 text-caption text-muted-foreground">or</Text>
        <View className="flex-1 h-px bg-border" />
      </View>
      <Button variant="outline" onPress={handlePress} loading={loading} loadingLabel="Waiting for Google…" disabled={disabled}>
        <GoogleIcon size={20} />
        <Text className="text-body font-bold text-foreground ml-2">Continue with Google</Text>
      </Button>
    </>
  );
}
