import { useCallback, useState } from "react";
import { AccessibilityInfo, BackHandler, ScrollView, Text, View } from "react-native";
import Animated, { Easing, FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, useFocusEffect } from "expo-router";
import { ArrowRight, ChevronLeft, LogIn, Mail, User } from "lucide-react-native";
import Banner from "@/components/Banner";
import Button from "@/components/Button";
import Card from "@/components/Card";
import IconButton from "@/components/IconButton";
import KeyboardAvoider from "@/components/KeyboardAvoider";
import Logo from "@/components/Logo";
import SlowNote from "@/components/SlowNote";
import TextField from "@/components/TextField";
import GoogleSignIn from "@/components/auth/GoogleSignIn";
import NewPasswordFields, { useNewPassword } from "@/components/auth/NewPasswordFields";
import ReviewAnswers from "@/components/auth/ReviewAnswers";
import type { ReviewSection } from "@/components/auth/ReviewAnswers";
import AboutQuestions from "@/components/profile/AboutQuestions";
import HealthQuestions from "@/components/profile/HealthQuestions";
import type { SetChoice } from "@/components/profile/HealthQuestions";
import LifestyleQuestions from "@/components/profile/LifestyleQuestions";
import { useAuth } from "@/lib/AuthContext";
import { authError } from "@/lib/authHelpers";
import { CKD_STAGE_DESCRIPTIONS } from "@/lib/ckdLimits";
import { parseAge, parseEgfr, parseEmail, parseHeightCm, parseWeightKg } from "@/lib/parseInput";
import {
  ACTIVITY_LEVELS, DIETARY_PREFERENCES, GENDERS, NO_CHOICES, YES_NO, choicesToProfile, labelOf,
} from "@/lib/profileInput";
import type { Choices } from "@/lib/profileInput";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/lib/theme";
import { useField } from "@/lib/useField";

const ACCOUNT = 0;
const ABOUT = 1;
const HEALTH = 2;
const LIFESTYLE = 3;
const REVIEW = 4;

const OPTIONAL = "Leave anything blank if you are not sure. You can add it later.";
const STEPS = [
  { title: "Create your account", subtitle: "You will use this email and password to log in." },
  { title: "About you", subtitle: OPTIONAL },
  { title: "Health profile", subtitle: OPTIONAL },
  { title: "Diet & lifestyle", subtitle: OPTIONAL },
  { title: "Check your answers", subtitle: "Your account is made when you tap the button at the end." },
];

// Occasional screen, so a short fade is fine. Reanimated skips it when the phone asks for less motion.
const stepIn = FadeIn.duration(200).easing(Easing.bezier(0.23, 1, 0.32, 1));

export default function Register() {
  const { signUpWithEmail } = useAuth();
  const { colors } = useTheme();
  const [step, setStep] = useState(ACCOUNT);
  /** Set after the first look at the review, so a change there goes straight back to it. */
  const [reviewed, setReviewed] = useState(false);

  const [fullName, setFullName] = useState("");
  const email = useField(parseEmail);
  const password = useNewPassword();
  const age = useField(parseAge);
  const weight = useField(parseWeightKg);
  const height = useField(parseHeightCm);
  const egfr = useField(parseEgfr);
  const [choices, setChoices] = useState<Choices>(NO_CHOICES);
  const setChoice: SetChoice = (key, value) => setChoices((c) => ({ ...c, [key]: value }));

  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const goTo = useCallback((next: number) => {
    setError("");
    setStep(next);
    if (next === REVIEW) setReviewed(true);
    AccessibilityInfo.announceForAccessibility(`Step ${next + 1} of ${STEPS.length}. ${STEPS[next].title}`);
  }, []);

  // Android back goes to the previous step instead of throwing the answers away.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (loading) return true;
        if (done || step === ACCOUNT) return false;
        goTo(step - 1);
        return true;
      });
      return () => sub.remove();
    }, [step, done, loading, goTo])
  );

  const checks: Record<number, () => boolean> = {
    [ACCOUNT]: () => [email.check(), password.check()].every(Boolean),
    [ABOUT]: () => [age.check(), weight.check(), height.check()].every(Boolean),
    [HEALTH]: () => egfr.check(),
  };

  const isBlank =
    (step === ABOUT && !age.text.trim() && !weight.text.trim() && !height.text.trim() && !choices.gender) ||
    (step === HEALTH && !choices.ckdStage && choices.hasDiabetes == null && choices.hasHypertension == null && !egfr.text.trim()) ||
    (step === LIFESTYLE && !choices.activityLevel && !choices.dietaryPreference && !choices.foodAllergies.trim());

  const handleNext = () => {
    if (checks[step] && !checks[step]()) {
      AccessibilityInfo.announceForAccessibility("Some answers need fixing.");
      return;
    }
    goTo(reviewed ? REVIEW : step + 1);
  };

  const handleSubmit = async () => {
    setError("");
    setLoading(true);
    try {
      await signUpWithEmail(email.value!, password.password.text, {
        full_name: fullName.trim() || null,
        age: age.value,
        weight_kg: weight.value,
        height_cm: height.value,
        latest_egfr: egfr.value,
        ...choicesToProfile(choices),
      });
      // With a session the account is ready and AuthGate opens Home. Without one the email must be confirmed.
      const { data } = await supabase.auth.getSession();
      if (!data.session) setDone(true);
    } catch (e) {
      const { kind, message } = authError(e);
      if (kind === "exists" || kind === "password" || kind === "email") goTo(ACCOUNT);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  if (done) return <CheckEmail email={email.value ?? ""} />;

  const yesNo = (v: boolean | null) => labelOf(YES_NO, v);
  const withUnit = (v: number | null, unit: string) => (v == null ? null : `${v} ${unit}`);
  const review: ReviewSection[] = [
    {
      title: "Account",
      step: ACCOUNT,
      rows: [
        { label: "Full name", value: fullName.trim() || null },
        { label: "Email", value: email.value },
      ],
    },
    {
      title: "About you",
      step: ABOUT,
      rows: [
        { label: "Weight", value: withUnit(weight.value, "kg") },
        { label: "Height", value: withUnit(height.value, "cm") },
        { label: "Age", value: withUnit(age.value, "years") },
        { label: "Gender", value: labelOf(GENDERS, choices.gender) },
      ],
    },
    {
      title: "Health profile",
      step: HEALTH,
      rows: [
        { label: "CKD stage", value: choices.ckdStage ? CKD_STAGE_DESCRIPTIONS[choices.ckdStage] : null },
        { label: "Latest eGFR", value: withUnit(egfr.value, "mL/min") },
        { label: "Diabetes", value: yesNo(choices.hasDiabetes) },
        { label: "High blood pressure", value: yesNo(choices.hasHypertension) },
      ],
    },
    {
      title: "Diet & lifestyle",
      step: LIFESTYLE,
      rows: [
        { label: "Activity", value: labelOf(ACTIVITY_LEVELS, choices.activityLevel) },
        { label: "Dietary preference", value: labelOf(DIETARY_PREFERENCES, choices.dietaryPreference) },
        { label: "Food allergies", value: choices.foodAllergies.trim() || null },
      ],
    },
  ];

  const { title, subtitle } = STEPS[step];

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoider>
        <View className="px-4 pt-2 w-full max-w-md self-center">
          <View className="flex-row items-center min-h-touch">
            {step > ACCOUNT ? (
              <IconButton
                icon={ChevronLeft}
                accessibilityLabel="Previous step"
                onPress={() => goTo(step - 1)}
                disabled={loading}
                className="-ml-2 mr-2"
              />
            ) : null}
            <Text className="text-caption font-bold text-muted-foreground">
              Step {step + 1} of {STEPS.length}
            </Text>
          </View>
          <View
            className="flex-row mt-2"
            accessible
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 1, max: STEPS.length, now: step + 1 }}
          >
            {STEPS.map((s, i) => (
              <View
                key={s.title}
                className={`flex-1 h-2 rounded-full ${i <= step ? "bg-primary" : "bg-border"} ${
                  i < STEPS.length - 1 ? "mr-2" : ""
                }`}
              />
            ))}
          </View>
        </View>

        {/* The key starts each step at the top of the page. */}
        <ScrollView
          key={step}
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
          className="px-4"
        >
          <Animated.View entering={stepIn}>
            <View className="w-full max-w-md self-center">
              <View className="my-6">
                <Text className="text-display font-bold text-foreground" accessibilityRole="header">
                  {title}
                </Text>
                <Text className="text-body text-muted-foreground mt-2">{subtitle}</Text>
              </View>

              {error && step !== REVIEW ? <Banner tone="danger" message={error} /> : null}

              {step === ACCOUNT ? (
                <Card>
                  <TextField
                    label="Full name (optional)"
                    icon={User}
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="e.g. Tan Ah Kow"
                    hint="Shown on your profile."
                    autoCapitalize="words"
                    autoComplete="name"
                  />
                  <TextField
                    label="Email"
                    icon={Mail}
                    placeholder="you@example.com"
                    hint="You log in with this. We also use it to reset your password."
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    autoCorrect={false}
                    {...email.props}
                  />
                  <NewPasswordFields state={password} />
                  {reviewed ? null : <GoogleSignIn onError={setError} onBusy={setGoogleBusy} />}
                </Card>
              ) : null}

              {step === ABOUT ? (
                <AboutQuestions weight={weight} height={height} age={age} choices={choices} onChange={setChoice} />
              ) : null}

              {step === HEALTH ? <HealthQuestions choices={choices} onChange={setChoice} egfr={egfr} /> : null}
              {step === LIFESTYLE ? <LifestyleQuestions choices={choices} onChange={setChoice} /> : null}
              {step === REVIEW ? <ReviewAnswers sections={review} onEdit={goTo} /> : null}

              <View className="mt-4">
                {step === REVIEW ? (
                  <>
                    {error ? <Banner tone="danger" message={error} /> : null}
                    <Button onPress={handleSubmit} loading={loading} loadingLabel="Creating your account…">
                      Create account
                    </Button>
                    <SlowNote active={loading} />
                  </>
                ) : isBlank && !reviewed ? (
                  <Button variant="outline" onPress={handleNext} disabled={googleBusy}>
                    Skip for now
                  </Button>
                ) : (
                  <Button onPress={handleNext} disabled={googleBusy}>
                    <Text className="text-body font-bold text-primary-foreground mr-2">
                      {reviewed ? "Back to my answers" : "Next"}
                    </Text>
                    <ArrowRight size={20} color={colors.primaryForeground} />
                  </Button>
                )}
              </View>

              {step === ACCOUNT ? (
                <View className="items-center mt-6">
                  <Text className="text-body text-muted-foreground">Already have an account?</Text>
                  <Link href="/(auth)/login" asChild>
                    <Button variant="ghost" disabled={googleBusy}>
                      Log in
                    </Button>
                  </Link>
                </View>
              ) : null}
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}

function CheckEmail({ email }: { email: string }) {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingVertical: 32 }} className="px-4">
        <View className="w-full max-w-md self-center">
          <Card padded={false} className="p-6 items-center">
            <View className="mb-6">
              <Logo size={80} />
            </View>
            <Text className="text-display font-bold text-foreground text-center" accessibilityRole="header">
              Check your email
            </Text>
            <Text className="text-body text-muted-foreground text-center mt-4" accessibilityLiveRegion="polite">
              Open the link we sent to <Text className="font-bold text-foreground">{email}</Text> to confirm your account,
              then log in.
            </Text>
            <Text className="text-body text-muted-foreground text-center mt-3">
              No email after a few minutes? Look in your spam folder. If you already had an account with this email, just
              log in.
            </Text>
            <Link href="/(auth)/login" asChild>
              <Button icon={LogIn} className="self-stretch mt-8">
                Go to log in
              </Button>
            </Link>
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
