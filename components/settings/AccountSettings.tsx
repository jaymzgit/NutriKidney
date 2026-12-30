import { useState } from "react";
import { Alert, Text } from "react-native";
import { LogOut } from "lucide-react-native";
import Button from "@/components/Button";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

export default function AccountSettings() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [leaving, setLeaving] = useState(false);

  const signOut = async () => {
    setLeaving(true);
    try {
      await logout();
      // Offline, Supabase keeps the session and reports nothing to the caller.
      const { data } = await supabase.auth.getSession();
      if (data.session) throw new Error("still signed in");
    } catch {
      toast("You are still signed in. Check your internet connection.", "danger", {
        action: { label: "Retry", onPress: signOut },
      });
    } finally {
      setLeaving(false);
    }
  };

  const handlePress = () =>
    Alert.alert("Sign out?", "You will need to log in again to use the app.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: signOut },
    ]);

  return (
    <>
      <Card className="mb-3">
        <SectionTitle title="Signed in as" className="mb-2" />
        <Text className="text-body font-bold text-foreground">{user?.full_name || "User"}</Text>
        <Text className="text-caption text-muted-foreground">{user?.email}</Text>
      </Card>
      <Button variant="destructive-outline" icon={LogOut} onPress={handlePress} loading={leaving} loadingLabel="Signing out…">
        Sign out
      </Button>
    </>
  );
}
