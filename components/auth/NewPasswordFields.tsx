import { Text, View } from "react-native";
import { Check, Circle, Lock } from "lucide-react-native";
import TextField from "@/components/TextField";
import { PASSWORD_MIN, parseNewPassword } from "@/lib/authHelpers";
import type { Parsed } from "@/lib/parseInput";
import { useTheme } from "@/lib/theme";
import { useField } from "@/lib/useField";

/** State for choosing a password, used by sign up and by the reset screen. */
export function useNewPassword() {
  const password = useField(parseNewPassword);
  const confirm = useField((t): Parsed<string> => {
    if (!t) return { ok: false, error: "Type the password again." };
    return t === password.text ? { ok: true, value: t } : { ok: false, error: "This does not match the password above." };
  });
  return {
    password,
    confirm,
    check: () => {
      const a = password.check();
      const b = confirm.check();
      return a && b;
    },
  };
}

/** Both password boxes, with the rules ticking off while typing. */
export default function NewPasswordFields({
  state: { password, confirm },
  label = "Password",
}: {
  state: ReturnType<typeof useNewPassword>;
  label?: string;
}) {
  const matches = !!confirm.text && confirm.text === password.text;
  return (
    <>
      <TextField
        label={label}
        icon={Lock}
        placeholder="Choose a password"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="password-new"
        textContentType="newPassword"
        containerClassName="mb-2"
        {...password.props}
      />
      <Rule met={password.text.length >= PASSWORD_MIN} label={`At least ${PASSWORD_MIN} characters`} />
      <TextField
        label="Type it again"
        icon={Lock}
        placeholder="Same password"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="password-new"
        textContentType="newPassword"
        containerClassName="mt-3 mb-2"
        {...confirm.props}
      />
      <Rule met={matches} label="Both passwords match" />
    </>
  );
}

function Rule({ met, label }: { met: boolean; label: string }) {
  const { colors } = useTheme();
  const Icon = met ? Check : Circle;
  return (
    <View className="flex-row items-center mb-2" accessible accessibilityLabel={`${label}: ${met ? "done" : "not yet"}`}>
      <Icon size={16} color={met ? colors.primary : colors.mutedForeground} />
      <Text className={`flex-1 text-caption ml-2 ${met ? "text-primary font-bold" : "text-muted-foreground"}`}>{label}</Text>
    </View>
  );
}
