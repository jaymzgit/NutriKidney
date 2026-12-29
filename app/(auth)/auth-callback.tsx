import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import * as Linking from "expo-linking";
import AuthLayout from "@/components/AuthLayout";
import Banner from "@/components/Banner";
import Button from "@/components/Button";
import WaitState from "@/components/WaitState";
import { useAuth } from "@/lib/AuthContext";
import { parseAuthLink } from "@/lib/authLink";

/**
 * Where Google sends the user back to (nutrikidney://auth-callback). Finishes
 * signing in even if Android closed the app meanwhile. AuthGate opens Home.
 */
export default function AuthCallback() {
  const url = Linking.useURL();
  const router = useRouter();
  const { completeAuthLink } = useAuth();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!url?.includes("auth-callback")) return;
    const link = parseAuthLink(url);
    if (link.type === "error" && link.code === "access_denied") {
      router.replace("/(auth)/login");
      return;
    }
    completeAuthLink(url).catch((e: Error) => setError(e.message));
  }, [url, completeAuthLink, router]);

  const toLogin = () => router.replace("/(auth)/login");
  return (
    <AuthLayout title="Google sign-in" subtitle={error ? "We couldn't log you in" : "Almost there"}>
      {error ? (
        <>
          <Banner tone="danger" message={error} />
          <Button onPress={toLogin}>Back to log in</Button>
        </>
      ) : (
        <WaitState title="Logging you in…" actions={[{ label: "Back to log in", onPress: toLogin }]} />
      )}
    </AuthLayout>
  );
}
