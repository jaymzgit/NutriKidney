import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Link } from "expo-router";
import { Mail, Lock, UserPlus } from "lucide-react-native";
import AuthLayout from "@/components/AuthLayout";
import Button from "@/components/Button";
import TextField from "@/components/TextField";
import Banner from "@/components/Banner";
import SlowNote from "@/components/SlowNote";
import GoogleSignIn from "@/components/auth/GoogleSignIn";
import { useAuth } from "@/lib/AuthContext";
import { authError, parseCurrentPassword } from "@/lib/authHelpers";
import { parseEmail } from "@/lib/parseInput";
import { useField } from "@/lib/useField";

export default function Login() {
  const { signInWithEmail } = useAuth();
  const email = useField(parseEmail);
  const password = useField(parseCurrentPassword);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const handleSubmit = async () => {
    setError("");
    const emailOk = email.check();
    const passwordOk = password.check();
    if (loading || googleBusy || !emailOk || !passwordOk) return;
    setLoading(true);
    try {
      await signInWithEmail(email.value!, password.text);
    } catch (e) {
      setError(authError(e).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Log in"
      subtitle="Log in to track your kidney-friendly meals"
      footer={
        <View className="w-full items-center">
          <Text className="text-body text-muted-foreground mb-2">New to NutriKidney?</Text>
          <Link href="/(auth)/register" asChild>
            <Button variant="outline" icon={UserPlus} disabled={loading || googleBusy} className="self-stretch">
              Create an account
            </Button>
          </Link>
        </View>
      }
    >
      {error ? <Banner tone="danger" message={error} /> : null}

      <TextField
        label="Email"
        icon={Mail}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        {...email.props}
      />
      <TextField
        label="Password"
        icon={Lock}
        placeholder="Your password"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="password"
        returnKeyType="go"
        onSubmitEditing={handleSubmit}
        containerClassName="mb-2"
        {...password.props}
      />
      {/* Carries the email over so nobody types it twice. */}
      <Link href={{ pathname: "/(auth)/forgot-password", params: { email: email.text.trim() } }} asChild>
        <Pressable accessibilityRole="link" disabled={loading || googleBusy} className="min-h-touch justify-center self-end mb-4 active:opacity-70">
          <Text className="text-body font-bold text-primary">Forgot password?</Text>
        </Pressable>
      </Link>

      <Button onPress={handleSubmit} loading={loading} loadingLabel="Logging in…" disabled={googleBusy}>
        Log in
      </Button>
      <SlowNote active={loading} />

      <GoogleSignIn onError={setError} onBusy={setGoogleBusy} disabled={loading} />
    </AuthLayout>
  );
}
