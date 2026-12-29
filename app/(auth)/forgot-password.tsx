import { useState } from "react";
import { Text, View } from "react-native";
import { Link, useLocalSearchParams } from "expo-router";
import { Mail, MailCheck, ArrowLeft } from "lucide-react-native";
import AuthLayout from "@/components/AuthLayout";
import Banner from "@/components/Banner";
import Button from "@/components/Button";
import SlowNote from "@/components/SlowNote";
import TextField from "@/components/TextField";
import { useAuth } from "@/lib/AuthContext";
import { authError } from "@/lib/authHelpers";
import { parseEmail } from "@/lib/parseInput";
import { useTheme } from "@/lib/theme";
import { useField } from "@/lib/useField";

export default function ForgotPassword() {
  const { sendPasswordReset } = useAuth();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ email?: string }>();
  const email = useField(parseEmail, params.email);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async () => {
    setError("");
    if (loading || !email.check()) return;
    setLoading(true);
    try {
      await sendPasswordReset(email.value!);
      setSent(true);
    } catch (e) {
      // Only problems the user can act on. Anything else looks the same as
      // success, so the screen never reveals who has an account.
      const { kind, message } = authError(e);
      if (kind === "network" || kind === "rate" || kind === "email") setError(message);
      else setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset password"
      subtitle="We'll email you a link to set a new password"
      footer={
        <Link href="/(auth)/login" asChild>
          <Button variant="ghost" icon={ArrowLeft}>
            Back to log in
          </Button>
        </Link>
      }
    >
      {error ? <Banner tone="danger" message={error} /> : null}
      {sent ? (
        <View>
          <View className="items-center" accessibilityLiveRegion="polite">
            <View className="h-14 w-14 rounded-full bg-primary-soft items-center justify-center mb-4">
              <MailCheck size={28} color={colors.primary} />
            </View>
            <Text className="text-title font-bold text-foreground text-center mb-2">Check your email</Text>
            <Text className="text-body text-muted-foreground text-center">
              If an account exists for <Text className="font-bold text-foreground">{email.value}</Text>, you'll receive a
              password reset link shortly. Open it on this phone. If you can't see it, look in your spam folder.
            </Text>
          </View>
          <Button variant="outline" onPress={handleSubmit} loading={loading} loadingLabel="Sending…" className="mt-6">
            Send it again
          </Button>
          <Button variant="ghost" onPress={() => setSent(false)} disabled={loading} className="mt-2">
            Use a different email
          </Button>
        </View>
      ) : (
        <View>
          <TextField
            label="Email address"
            icon={Mail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            returnKeyType="send"
            onSubmitEditing={handleSubmit}
            {...email.props}
          />
          <Button onPress={handleSubmit} loading={loading} loadingLabel="Sending…" className="mt-2">
            Send reset link
          </Button>
        </View>
      )}
      <SlowNote active={loading} />
    </AuthLayout>
  );
}
