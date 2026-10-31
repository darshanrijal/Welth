import { CurrencyPicker, getCurrency } from "@/components/currency-picker";
import { SafeAreaView } from "@/components/Styled_SAV";
import { authClient } from "@/lib/auth-client";
import { useTRPC } from "@/lib/trpc";
import { zodResolver } from "@hookform/resolvers/zod";
import { type OnboardingValues, onboardingSchema } from "@repo/schemas";
import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

const logoSource = require("@/assets/images/finance-logo.png");

function sanitizeAmount(value: string) {
  return value.replace(/[^\d.,]/g, "");
}

export default function Onboarding() {
  const trpc = useTRPC();
  const { data: session, refetch: refetchSession } = authClient.useSession();

  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      startingBalance: "",
      currency: session?.user.currency ?? "NPR",
    },
    mode: "onBlur",
  });

  const currencyCode = useWatch({ control: form.control, name: "currency" });
  const selectedCurrency = getCurrency(currencyCode ?? "NPR");

  const { mutate: completeOnboarding, isPending } = useMutation(
    trpc.onboarding.complete.mutationOptions({
      onSuccess: async () => {
        try {
          await refetchSession({ query: { disableCookieCache: true } });
          router.replace("/(app)/(tabs)");
        } catch {
          Alert.alert(
            "Setup complete",
            "Your account is ready. Please reopen the app to continue.",
          );
        }
      },
      onError: (error) => {
        Alert.alert(
          "Couldn't finish setup",
          error.message || "Please try again in a moment.",
        );
      },
    }),
  );

  const onSubmit = (values: OnboardingValues) => {
    completeOnboarding(values);
  };

  const balanceError = form.formState.errors.startingBalance?.message;

  return (
    <SafeAreaView className="bg-background flex-1" edges={["top"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerClassName="grow px-6 pb-10"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="mt-8">
            <Image
              source={logoSource}
              style={{ width: 64, height: 64, borderRadius: 18 }}
              contentFit="contain"
              accessibilityLabel="Welth logo"
            />

            <Text className="text-foreground mt-6 text-3xl font-bold">
              {"Let's set up your wallet"}
            </Text>
            <Text className="text-subtle mt-2 text-base leading-6">
              Pick the currency you use and add how much you have right now. You
              can change this later.
            </Text>
          </View>

          <View className="mt-10 gap-6">
            <View>
              <Text className="text-foreground mb-2 text-sm font-semibold">
                Currency
              </Text>

              <Controller
                control={form.control}
                name="currency"
                render={({ field }) => (
                  <CurrencyPicker
                    value={field.value}
                    onChange={(currency) => field.onChange(currency.code)}
                    disabled={isPending}
                  />
                )}
              />
            </View>

            <View>
              <Text className="text-foreground mb-2 text-sm font-semibold">
                Starting balance
              </Text>

              <View
                className={cn(
                  "bg-card border-border flex-row items-center rounded-2xl border px-4",
                  balanceError && "border-error",
                )}
              >
                <Text className="text-muted mr-3 text-lg leading-none">
                  {selectedCurrency.symbol}
                </Text>

                <Controller
                  control={form.control}
                  name="startingBalance"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={(text) => onChange(sanitizeAmount(text))}
                      onBlur={onBlur}
                      placeholder="0.00"
                      placeholderTextColor="#8AA396"
                      keyboardType="decimal-pad"
                      inputMode="decimal"
                      editable={!isPending}
                      className="text-foreground h-15 flex-1 text-lg leading-none tabular-nums"
                      accessibilityLabel="Starting balance"
                      selectionColorClassName="accent-primary"
                    />
                  )}
                />
              </View>

              {balanceError ? (
                <Text className="text-error mt-2 text-sm">{balanceError}</Text>
              ) : (
                <Text className="text-muted mt-2 text-xs">
                  The total across your accounts today. Use{" "}
                  {selectedCurrency.code} ({selectedCurrency.name}).
                </Text>
              )}
            </View>
          </View>

          <View className="mt-auto pt-10">
            <Pressable
              className={cn(
                "bg-primary h-14 flex-row items-center justify-center rounded-full",
                isPending && "opacity-60",
              )}
              accessibilityRole="button"
              accessibilityLabel="Start tracking"
              accessibilityState={{ busy: isPending, disabled: isPending }}
              disabled={isPending}
              onPress={() => form.handleSubmit(onSubmit)()}
            >
              {isPending ? (
                <ActivityIndicator colorClassName="accent-primary-foreground" />
              ) : (
                <Text className="text-primary-foreground text-base font-semibold">
                  Start tracking
                </Text>
              )}
            </Pressable>

            <Text className="text-muted mt-4 text-center text-xs leading-5">
              Your data is private and only visible to you.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
