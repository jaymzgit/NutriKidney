import { useEffect, useState } from "react";
import { Link, useRouter } from "expo-router";
import { useLinkingURL } from "expo-linking";
import AuthLayout from "@/components/AuthLayout";
import Banner from "@/components/Banner";
import Button from "@/components/Button";
import SlowNote from "@/components/SlowNote";
import WaitState from "@/components/WaitState";
import NewPasswordFields, { useNewPassword } from "@/components/auth/NewPasswordFields";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/lib/AuthContext";
import { authError } from "@/lib/authHelpers";
import { isRecoveryLink } from "@/lib/authLink";

/** Opened by the link in the reset email, which signs the user in so the password can be changed. */
export default function ResetPassword() {
  const { completeAuthLink, updatePassword, logout, user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const url = useLinkingURL();
  const hasLink = !!url && isRecoveryLink(url);
  // Wait for the link itself: someone else may still be signed in on this phone.
  const [opened, setOpened] = useState(false);
  const [linkError, setLinkError] = useState("");
  const fields = useNewPassword();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!url || !hasLink) return;
    let current = true;
    setOpened(false);
    setLinkError("");
    completeAuthLink(url)
      .then(() => current && setOpened(true))
      .catch((e: Error) => current && setLinkError(e.message));
    return () => {
      current = false;
    };
  }, [url, hasLink, completeAuthLink]);

  const toLogin = () => logout().finally(() => router.replace("/(auth)/login"));

  const handleSubmit = async () => {
    setError("");
    if (loading || !fields.check()) return;
    setLoading(true);
    try {
      await updatePassword(fields.password.text);
      toast("New password saved");
      router.replace("/(tabs)");
    } catch (e) {
      setError(authError(e).message);
      setLoading(false);
    }
  };

  if (hasLink && !opened && !linkError) {
    return (
      <AuthLayout title="New password">
        <WaitState
          title="Checking your link"
          actions={[{ label: "Back to log in", onPress: toLogin }]}
        />
      </AuthLayout>
    );
  }

  // No session means there is no account to change the password for.
  if (!opened || !user) {
    return (
      <AuthLayout title="Ask for a new link" subtitle="Each reset link works once, for a short time, on the phone that asked for it">
        <Banner tone="danger" message={linkError || "Open the link in your reset email to choose a new password."} />
        <Link href="/(auth)/forgot-password" replace asChild>
          <Button>Send a new link</Button>
        </Link>
        <Button variant="ghost" className="mt-2" onPress={() => router.replace(user ? "/(tabs)" : "/(auth)/login")}>
          {user ? "Go to the app" : "Back to log in"}
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="New password"
      subtitle={user.email ? `Choose a new password for ${user.email}` : "Choose a new password for your account"}
      footer={
        <Button variant="ghost" onPress={toLogin} disabled={loading}>
          Cancel and log out
        </Button>
      }
    >
      {error ? <Banner tone="danger" message={error} /> : null}
      <NewPasswordFields state={fields} label="New password" />
      <Button onPress={handleSubmit} loading={loading} loadingLabel="Saving…" className="mt-4">
        Save new password
      </Button>
      <SlowNote active={loading} />
    </AuthLayout>
  );
}
