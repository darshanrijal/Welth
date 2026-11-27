import { AccountPickerModal } from "@/components/account-picker-modal";
import { getCurrency } from "@/components/currency-picker";
import { SafeAreaView } from "@/components/Styled_SAV";
import { VoiceCaptureModal } from "@/components/voice-capture-modal";
import { useAccountQuery } from "@/hooks/use-account-query";
import { useCreateTransaction } from "@/hooks/use-transaction-mutation";
import { authClient } from "@/lib/auth-client";
import { formatMoney } from "@/lib/format";
import { useTRPC } from "@/lib/trpc";
import { Ionicons } from "@expo/vector-icons";
import { zodResolver } from "@hookform/resolvers/zod";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import {
  CATEGORIES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type CategoryKey,
} from "@repo/constants";
import {
  createTransactionSchema,
  type CreateTransactionValues,
} from "@repo/schemas";
import type { ExtractedTransaction } from "@repo/server/router";
import { useMutation } from "@tanstack/react-query";
import { format, isToday, isYesterday } from "date-fns";
import { CameraView, type FlashMode, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

type Mode = "manual" | "scan" | "voice";
type InputMethod = "MANUAL" | "RECIPT_SCAN" | "VOICE";
type PrefillSource = "receipt" | "voice";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

const MODE_OPTIONS: { value: Mode; label: string; icon: IoniconName }[] = [
  { value: "manual", label: "Manual", icon: "create-outline" },
  { value: "scan", label: "Scan", icon: "scan-outline" },
  { value: "voice", label: "Voice", icon: "mic-outline" },
];

const MODE_COPY: Record<Mode, { title: string; subtitle: string }> = {
  manual: {
    title: "Add transaction",
    subtitle: "Log it in a few taps — we’ll keep the rest tidy.",
  },
  scan: {
    title: "Scan a receipt",
    subtitle: "Point at the receipt and we’ll read the total for you.",
  },
  voice: {
    title: "Voice entry",
    subtitle: "Say what you spent. We’ll fill in the details.",
  },
};

const CAPTURE_HEIGHT = 340;

function getDefaultValues(accountId = ""): CreateTransactionValues {
  return {
    type: "EXPENSE",
    amount: "",
    category: "food",
    accountId,
    description: "",
    date: new Date(),
  };
}

function isMode(value: string | undefined): value is Mode {
  return value === "manual" || value === "scan" || value === "voice";
}

function categoriesFor(type: "EXPENSE" | "INCOME") {
  return type === "INCOME" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

function sanitizeAmount(value: string) {
  const cleaned = value.replace(/,/g, "").replace(/[^\d.]/g, "");
  const [whole, ...decimals] = cleaned.split(".");

  if (decimals.length === 0) {
    return whole;
  }

  return `${whole}.${decimals.join("").slice(0, 2)}`;
}

function parseExtractedDate(value: string | null) {
  if (!value) {
    return null;
  }

  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDateLabel(date: Date) {
  if (isToday(date)) {
    return `Today, ${format(date, "MMM d")}`;
  }

  if (isYesterday(date)) {
    return `Yesterday, ${format(date, "MMM d")}`;
  }

  return format(date, "EEE, MMM d");
}

export default function AddTransaction() {
  const params = useLocalSearchParams<{ mode?: string; t?: string }>();
  const isFocused = useIsFocused();
  const trpc = useTRPC();

  const { data: session } = authClient.useSession();
  const { data: accounts = [], isPending: accountsLoading } = useAccountQuery();
  const createTransaction = useCreateTransaction();

  const [mode, setMode] = useState<Mode>(() =>
    isMode(params.mode) ? params.mode : "manual",
  );
  const [lastParamKey, setLastParamKey] = useState(
    () => params.t ?? params.mode,
  );
  const [voiceOpen, setVoiceOpen] = useState(() => params.mode === "voice");
  const [accountPickerOpen, setAccountPickerOpen] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [prefill, setPrefill] = useState<{
    source: PrefillSource;
    transcript: string | null;
  } | null>(null);
  const [inputMethod, setInputMethod] = useState<InputMethod>("MANUAL");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  const paramKey = params.t ?? params.mode;
  if (paramKey !== lastParamKey) {
    setLastParamKey(paramKey);

    if (isMode(params.mode)) {
      setMode(params.mode);
      setCameraReady(false);
      setVoiceOpen(params.mode === "voice");
    }
  }

  const form = useForm<CreateTransactionValues>({
    resolver: zodResolver(createTransactionSchema),
    defaultValues: getDefaultValues(
      accounts.find((account) => account.isDefault)?.id ?? accounts[0]?.id,
    ),
    mode: "onTouched",
  });

  const {
    control,
    formState: { errors },
    getValues,
    handleSubmit,
    reset,
    setValue,
  } = form;

  const type = useWatch({ control, name: "type" });
  const amount = useWatch({ control, name: "amount" });
  const category = useWatch({ control, name: "category" });
  const description = useWatch({ control, name: "description" });
  const date = useWatch({ control, name: "date" });
  const selectedAccountId = useWatch({ control, name: "accountId" });

  useEffect(() => {
    if (accounts.length === 0) {
      return;
    }

    const current = getValues("accountId");
    if (current && accounts.some((account) => account.id === current)) {
      return;
    }

    const preferred =
      accounts.find((account) => account.isDefault) ?? accounts[0];
    setValue("accountId", preferred.id);
  }, [accounts, getValues, setValue]);

  const selectedAccount =
    accounts.find((account) => account.id === selectedAccountId) ??
    accounts.find((account) => account.isDefault) ??
    accounts[0];

  const currency = session?.user.currency ?? "NPR";
  const currencyInfo = getCurrency(currency);
  const categories = categoriesFor(type);
  const submitting = createTransaction.isPending;

  const extractReceipt = useMutation(
    trpc.ai.extractFromReceipt.mutationOptions(),
  );

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [capturing, setCapturing] = useState(false);
  const [captured, setCaptured] = useState<{
    uri: string;
    base64: string;
  } | null>(null);
  const [flash, setFlash] = useState<FlashMode>("off");
  const [scanError, setScanError] = useState<string | null>(null);

  const scanProgress = useSharedValue(0);

  useEffect(() => {
    const cameraActive =
      mode === "scan" && isFocused && !captured && !extractReceipt.isPending;

    if (cameraActive) {
      scanProgress.value = withRepeat(
        withTiming(1, { duration: 2400 }),
        -1,
        false,
      );
    } else {
      cancelAnimation(scanProgress);
      scanProgress.value = 0;
    }

    return () => cancelAnimation(scanProgress);
  }, [mode, isFocused, captured, extractReceipt.isPending, scanProgress]);

  const laserStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: interpolate(
          scanProgress.value,
          [0, 1],
          [0, CAPTURE_HEIGHT - 80],
        ),
      },
    ],
  }));

  const changeType = (nextType: "EXPENSE" | "INCOME") => {
    setValue("type", nextType, { shouldValidate: true });

    if (CATEGORIES[category].type !== nextType) {
      setValue("category", categoriesFor(nextType)[0].key, {
        shouldValidate: true,
      });
    }
  };

  const selectMode = (nextMode: Mode) => {
    Keyboard.dismiss();
    setMode(nextMode);
    setCameraReady(false);

    if (nextMode === "voice") {
      setVoiceOpen(true);
    }
  };

  const openVoice = () => {
    Keyboard.dismiss();
    setVoiceOpen(true);
  };

  const applyExtracted = (
    result: ExtractedTransaction,
    source: PrefillSource,
  ) => {
    const nextType = result.type ?? getValues("type");
    const nextCategoryKey = result.category as CategoryKey | null;
    const nextCategory =
      nextCategoryKey && CATEGORIES[nextCategoryKey]?.type === nextType
        ? nextCategoryKey
        : categoriesFor(nextType)[0].key;
    const nextDate = parseExtractedDate(result.date);
    const fallbackAccount =
      getValues("accountId") ||
      accounts.find((account) => account.isDefault)?.id ||
      accounts[0]?.id ||
      "";

    reset({
      type: nextType,
      amount:
        result.amount !== null && result.amount !== undefined
          ? String(result.amount)
          : getValues("amount"),
      category: nextCategory,
      accountId: fallbackAccount,
      description: result.description ?? getValues("description") ?? "",
      date: nextDate ?? new Date(),
    });

    setInputMethod(source === "receipt" ? "RECIPT_SCAN" : "VOICE");
    setPrefill({ source, transcript: result.transcript });
    setMode("manual");
    setVoiceOpen(false);
    setScanError(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => undefined,
    );
  };

  const takePhoto = async () => {
    if (!cameraRef.current || capturing || !cameraReady) {
      return;
    }

    setCapturing(true);
    setScanError(null);

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.5,
        base64: true,
      });

      const base64 =
        photo?.base64 ??
        (photo?.uri?.includes(",") ? photo.uri.split(",")[1] : undefined);

      if (!photo?.uri || !base64) {
        throw new Error("The camera didn’t return an image. Try again.");
      }

      setCaptured({ uri: photo.uri, base64 });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
        () => undefined,
      );
    } catch (captureError) {
      setScanError(
        captureError instanceof Error
          ? captureError.message
          : "Couldn’t take that photo. Please try again.",
      );
    } finally {
      setCapturing(false);
    }
  };

  const readReceipt = () => {
    if (!captured) {
      return;
    }

    setScanError(null);
    extractReceipt.mutate(
      { base64Image: captured.base64, mimeType: "image/jpeg" },
      {
        onSuccess: (result) => {
          setCaptured(null);
          applyExtracted(result, "receipt");
        },
        onError: (error) => {
          setScanError(
            error.message ||
              "We couldn’t read that receipt. Try a clearer photo.",
          );
        },
      },
    );
  };

  const onSubmit = handleSubmit((values) => {
    const accountId = values.accountId || selectedAccount?.id;

    if (!accountId) {
      setSubmitError("Create an account before saving a transaction.");
      return;
    }

    setSubmitError(null);

    createTransaction.mutate(
      {
        ...values,
        accountId,
        amount: values.amount.replace(/,/g, ""),
        description: values.description?.trim() || undefined,
        inputMethod,
      },
      {
        onSuccess: () => {
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success,
          ).catch(() => undefined);
          reset(getDefaultValues(selectedAccount?.id));
          setInputMethod("MANUAL");
          setPrefill(null);
          setSubmitError(null);
          router.navigate("/(app)/(tabs)/transactions");
        },
        onError: (error) => {
          setSubmitError(
            error.message || "Couldn’t save that transaction. Try again.",
          );
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Error,
          ).catch(() => undefined);
        },
      },
    );
  });

  const onDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS !== "ios") {
      setDatePickerOpen(false);
    }

    if (event.type === "set" && selected) {
      setValue("date", selected, { shouldValidate: true });
    }
  };

  const canSave =
    !submitting &&
    !accountsLoading &&
    accounts.length > 0 &&
    amount.replace(/\D/g, "").length > 0;

  const copy = MODE_COPY[mode];

  return (
    <SafeAreaView className="bg-background flex-1" edges={["top"]}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-5 pb-32"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View className="flex-row items-start justify-between pt-2">
            <View className="flex-1 pr-4">
              <Text className="text-accent text-[11px] font-bold tracking-[2px] uppercase">
                New entry
              </Text>
              <Text className="text-foreground mt-1 text-2xl font-bold">
                {copy.title}
              </Text>
              <Text className="text-subtle mt-1 text-sm leading-5">
                {copy.subtitle}
              </Text>
            </View>

            <View className="bg-primary-soft h-11 w-11 items-center justify-center rounded-2xl">
              <Ionicons
                name={
                  mode === "scan" ? "scan" : mode === "voice" ? "mic" : "add"
                }
                size={22}
                color="#0F9D6E"
              />
            </View>
          </View>

          <View
            className="bg-input mt-5 flex-row rounded-2xl p-1"
            accessibilityRole="tablist"
          >
            {MODE_OPTIONS.map((option) => {
              const selected = mode === option.value;

              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${option.label} entry`}
                  onPress={() => selectMode(option.value)}
                  className={
                    selected
                      ? "bg-card flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2.5"
                      : "flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2.5"
                  }
                  style={selected ? styles.segmentShadow : undefined}
                >
                  <Ionicons
                    name={option.icon}
                    size={16}
                    color={selected ? "#0F9D6E" : "#8AA396"}
                  />
                  <Text
                    className={
                      selected
                        ? "text-accent text-xs font-bold"
                        : "text-muted text-xs font-semibold"
                    }
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {mode === "manual" ? (
            <>
              {prefill ? (
                <View className="border-primary/25 bg-primary-soft mt-4 flex-row items-start rounded-2xl border p-3.5">
                  <View className="bg-primary h-9 w-9 items-center justify-center rounded-full">
                    <Ionicons
                      name={prefill.source === "receipt" ? "scan" : "mic"}
                      size={17}
                      color="#FFFFFF"
                    />
                  </View>

                  <View className="ml-3 flex-1">
                    <Text className="text-foreground text-sm font-semibold">
                      {prefill.source === "receipt"
                        ? "Receipt scanned"
                        : "Voice note transcribed"}
                    </Text>
                    <Text
                      className="text-subtle mt-0.5 text-xs leading-4"
                      numberOfLines={prefill.transcript ? 3 : 2}
                    >
                      {prefill.transcript
                        ? `“${prefill.transcript}”`
                        : "We filled in what we could find. Check the details before saving."}
                    </Text>
                  </View>

                  <Pressable
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Dismiss AI result"
                    onPress={() => setPrefill(null)}
                  >
                    <Ionicons name="close" size={18} color="#5B7468" />
                  </Pressable>
                </View>
              ) : null}

              <View className="bg-foreground mt-4 overflow-hidden rounded-3xl p-5">
                <View style={styles.amountGlow} />

                <View className="flex-row items-center justify-between">
                  <Text className="text-[11px] font-semibold tracking-widest text-white/55 uppercase">
                    Amount
                  </Text>

                  <View className="flex-row rounded-full bg-white/10 p-0.5">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: type === "EXPENSE" }}
                      accessibilityLabel="Expense"
                      onPress={() => changeType("EXPENSE")}
                      className={
                        type === "EXPENSE"
                          ? "rounded-full bg-white px-3 py-1.5"
                          : "rounded-full px-3 py-1.5"
                      }
                    >
                      <Text
                        className={
                          type === "EXPENSE"
                            ? "text-foreground text-[11px] font-bold"
                            : "text-[11px] font-semibold text-white/60"
                        }
                      >
                        Expense
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: type === "INCOME" }}
                      accessibilityLabel="Income"
                      onPress={() => changeType("INCOME")}
                      className={
                        type === "INCOME"
                          ? "rounded-full bg-white px-3 py-1.5"
                          : "rounded-full px-3 py-1.5"
                      }
                    >
                      <Text
                        className={
                          type === "INCOME"
                            ? "text-foreground text-[11px] font-bold"
                            : "text-[11px] font-semibold text-white/60"
                        }
                      >
                        Income
                      </Text>
                    </Pressable>
                  </View>
                </View>

                <View className="mt-2 flex-row items-center">
                  <Text className="mt-2 mr-1 text-2xl font-semibold text-white/55">
                    {currencyInfo.symbol}
                  </Text>

                  <Controller
                    control={control}
                    name="amount"
                    render={({ field }) => (
                      <TextInput
                        value={field.value}
                        onChangeText={(value) =>
                          field.onChange(sanitizeAmount(value))
                        }
                        onBlur={field.onBlur}
                        placeholder="0"
                        placeholderTextColor="rgba(255,255,255,0.22)"
                        keyboardType="decimal-pad"
                        inputMode="decimal"
                        accessibilityLabel="Transaction amount"
                        selectionColorClassName="accent-primary"
                        className="flex-1 text-5xl font-bold tracking-tight text-white tabular-nums"
                        style={styles.amountInput}
                        maxLength={14}
                      />
                    )}
                  />
                </View>

                <View className="mt-1 flex-row items-center gap-1.5">
                  <View
                    className={
                      type === "INCOME"
                        ? "bg-primary h-1.5 w-1.5 rounded-full"
                        : "bg-error h-1.5 w-1.5 rounded-full"
                    }
                  />
                  <Text className="text-xs text-white/50">
                    {type === "INCOME" ? "Money coming in" : "Money going out"}
                  </Text>
                </View>

                {errors.amount?.message ? (
                  <Text className="text-error mt-2 text-xs font-medium">
                    {errors.amount.message}
                  </Text>
                ) : null}
              </View>

              <View className="bg-card border-border mt-4 rounded-3xl border p-4">
                <FieldLabel icon="wallet-outline" label="Account" />

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Account, ${
                    selectedAccount?.name ?? "none selected"
                  }`}
                  onPress={() => setAccountPickerOpen(true)}
                  disabled={accountsLoading}
                  className="border-border bg-sidebar mt-2.5 flex-row items-center rounded-2xl border px-3.5 py-3"
                >
                  <View className="bg-primary-soft h-9 w-9 items-center justify-center rounded-full">
                    <Ionicons name="wallet" size={17} color="#0F9D6E" />
                  </View>

                  <View className="ml-3 flex-1">
                    <Text className="text-foreground text-sm font-semibold">
                      {accountsLoading
                        ? "Loading accounts…"
                        : (selectedAccount?.name ?? "Choose an account")}
                    </Text>
                    <Text className="text-muted mt-0.5 text-xs">
                      {selectedAccount
                        ? `${accounts.length} ${
                            accounts.length === 1 ? "account" : "accounts"
                          } available · ${formatMoney(
                            selectedAccount.balance,
                            currency,
                          )}`
                        : "No accounts found"}
                    </Text>
                  </View>

                  <Ionicons name="chevron-forward" size={17} color="#8AA396" />
                </Pressable>

                {errors.accountId?.message ? (
                  <Text className="text-error mt-2 text-xs font-medium">
                    {errors.accountId.message}
                  </Text>
                ) : null}

                <View className="bg-border my-4 h-px" />

                <FieldLabel icon="pricetag-outline" label="Category" />

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={{ gap: 8, paddingVertical: 10 }}
                >
                  {categories.map((item) => {
                    const selected = category === item.key;

                    return (
                      <Pressable
                        key={item.key}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={item.label}
                        onPress={() =>
                          setValue("category", item.key, {
                            shouldValidate: true,
                          })
                        }
                        className={
                          selected
                            ? "flex-row items-center gap-1.5 rounded-full border px-3 py-2"
                            : "border-border bg-sidebar flex-row items-center gap-1.5 rounded-full border px-3 py-2"
                        }
                        style={
                          selected
                            ? {
                                borderColor: item.color,
                                backgroundColor: `${item.color}1F`,
                              }
                            : undefined
                        }
                      >
                        <Text className="text-sm">{item.icon}</Text>
                        <Text
                          className={
                            selected
                              ? "text-foreground text-xs font-bold"
                              : "text-subtle text-xs font-medium"
                          }
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {errors.category?.message ? (
                  <Text className="text-error mt-1 text-xs font-medium">
                    {errors.category.message}
                  </Text>
                ) : null}

                <View className="bg-border my-4 h-px" />

                <FieldLabel icon="calendar-outline" label="Date" />

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Date, ${format(date, "MMMM d, yyyy")}`}
                  disabled={Platform.OS === "web"}
                  onPress={() => setDatePickerOpen(true)}
                  className="border-border bg-sidebar mt-2.5 flex-row items-center rounded-2xl border px-3.5 py-3"
                >
                  <View className="bg-primary-soft h-9 w-9 items-center justify-center rounded-full">
                    <Ionicons name="calendar" size={17} color="#0F9D6E" />
                  </View>

                  <Text className="text-foreground ml-3 flex-1 text-sm font-semibold">
                    {formatDateLabel(date)}
                  </Text>

                  <Ionicons name="chevron-forward" size={17} color="#8AA396" />
                </Pressable>

                <View className="mt-2 flex-row gap-2">
                  {[
                    { label: "Today", offset: 0 },
                    { label: "Yesterday", offset: -1 },
                  ].map((option) => {
                    const optionDate = new Date();
                    optionDate.setDate(optionDate.getDate() + option.offset);
                    const selected = isToday(optionDate)
                      ? isToday(date)
                      : isYesterday(date);

                    return (
                      <Pressable
                        key={option.label}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() =>
                          setValue("date", optionDate, {
                            shouldValidate: true,
                          })
                        }
                        className={
                          selected
                            ? "bg-primary-soft rounded-full px-3 py-1.5"
                            : "bg-input rounded-full px-3 py-1.5"
                        }
                      >
                        <Text
                          className={
                            selected
                              ? "text-accent text-[11px] font-bold"
                              : "text-subtle text-[11px] font-semibold"
                          }
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View className="bg-border my-4 h-px" />

                <View className="flex-row items-center justify-between">
                  <FieldLabel
                    icon="document-text-outline"
                    label="Note (optional)"
                  />
                  <Text className="text-muted text-[10px] tabular-nums">
                    {description?.length ?? 0}/120
                  </Text>
                </View>

                <Controller
                  control={control}
                  name="description"
                  render={({ field }) => (
                    <TextInput
                      value={field.value ?? ""}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      placeholder="What was this for?"
                      placeholderTextColor="#8AA396"
                      maxLength={120}
                      returnKeyType="done"
                      accessibilityLabel="Transaction note"
                      className="bg-sidebar text-foreground mt-2 rounded-2xl px-3.5 py-3 text-sm"
                    />
                  )}
                />
              </View>

              {submitError ? (
                <View className="bg-error-soft mt-4 flex-row items-start rounded-2xl px-4 py-3">
                  <Ionicons name="alert-circle" size={17} color="#EF4444" />
                  <Text className="text-error ml-2 flex-1 text-xs leading-5">
                    {submitError}
                  </Text>
                </View>
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save transaction"
                disabled={!canSave}
                onPress={() => onSubmit()}
                className="bg-primary mt-4 flex-row items-center justify-center gap-2 rounded-2xl py-4"
                style={({ pressed }) => ({
                  opacity: !canSave ? 0.45 : pressed ? 0.85 : 1,
                })}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons
                      name={type === "INCOME" ? "arrow-down" : "arrow-up"}
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text className="text-primary-foreground text-base font-bold">
                      Save {type === "INCOME" ? "income" : "expense"}
                    </Text>
                  </>
                )}
              </Pressable>

              <View className="mt-3 flex-row items-center justify-center gap-1.5">
                <Ionicons name="lock-closed" size={12} color="#8AA396" />
                <Text className="text-muted text-[11px]">
                  {selectedAccount
                    ? `This updates ${selectedAccount.name}’s balance.`
                    : "Choose an account to continue."}
                </Text>
              </View>
            </>
          ) : null}

          {mode === "scan" ? (
            <View className="mt-4">
              {captured ? (
                <View
                  className="border-border overflow-hidden rounded-3xl border bg-black"
                  style={{ height: CAPTURE_HEIGHT + 60 }}
                >
                  <Image
                    source={{ uri: captured.uri }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />

                  <View className="absolute inset-x-0 top-0 flex-row items-center justify-between bg-black/45 px-4 py-3">
                    <View className="flex-row items-center gap-2">
                      <Ionicons
                        name="checkmark-circle"
                        size={17}
                        color="#4ADE80"
                      />
                      <Text className="text-xs font-semibold text-white">
                        Receipt ready
                      </Text>
                    </View>

                    <Pressable
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel="Retake receipt photo"
                      onPress={() => setCaptured(null)}
                    >
                      <Text className="text-xs font-semibold text-white/80">
                        Retake
                      </Text>
                    </Pressable>
                  </View>

                  <View className="absolute inset-x-0 bottom-0 flex-row gap-2 bg-black/60 p-3">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Retake photo"
                      disabled={extractReceipt.isPending}
                      onPress={() => setCaptured(null)}
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-white/25 py-3"
                    >
                      <Ionicons name="camera-reverse" size={16} color="#fff" />
                      <Text className="text-sm font-semibold text-white">
                        Retake
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Scan receipt with AI"
                      disabled={extractReceipt.isPending}
                      onPress={readReceipt}
                      className="bg-primary flex-1 flex-row items-center justify-center gap-2 rounded-xl py-3"
                    >
                      {extractReceipt.isPending ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <>
                          <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                          <Text className="text-primary-foreground text-sm font-bold">
                            Read receipt
                          </Text>
                        </>
                      )}
                    </Pressable>
                  </View>

                  {extractReceipt.isPending ? (
                    <View className="absolute inset-0 items-center justify-center bg-black/65 px-8">
                      <ActivityIndicator size="large" color="#34D399" />
                      <Text className="mt-4 text-base font-semibold text-white">
                        Reading your receipt…
                      </Text>
                      <Text className="mt-1 text-center text-xs leading-5 text-white/60">
                        Finding the merchant, date and total.
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : (
                <View className="border-border bg-card overflow-hidden rounded-3xl border">
                  <View className="flex-row items-center justify-between px-4 py-3.5">
                    <View className="flex-row items-center gap-2.5">
                      <View className="bg-primary-soft h-9 w-9 items-center justify-center rounded-full">
                        <Ionicons name="scan" size={17} color="#0F9D6E" />
                      </View>
                      <View>
                        <Text className="text-foreground text-sm font-semibold">
                          Receipt scanner
                        </Text>
                        <Text className="text-muted mt-0.5 text-xs">
                          Keep the whole receipt in frame
                        </Text>
                      </View>
                    </View>

                    <View className="bg-primary-soft rounded-full px-2.5 py-1">
                      <Text className="text-accent text-[10px] font-bold tracking-wide uppercase">
                        AI
                      </Text>
                    </View>
                  </View>

                  {!cameraPermission ? (
                    <View
                      className="bg-sidebar items-center justify-center"
                      style={{ height: CAPTURE_HEIGHT }}
                    >
                      <ActivityIndicator color="#0F9D6E" />
                      <Text className="text-muted mt-3 text-sm">
                        Preparing camera…
                      </Text>
                    </View>
                  ) : !cameraPermission.granted ? (
                    <View
                      className="bg-sidebar items-center justify-center px-8"
                      style={{ height: CAPTURE_HEIGHT }}
                    >
                      <View className="bg-primary-soft h-16 w-16 items-center justify-center rounded-full">
                        <Ionicons name="camera" size={28} color="#0F9D6E" />
                      </View>
                      <Text className="text-foreground mt-4 text-center text-base font-semibold">
                        Camera access needed
                      </Text>
                      <Text className="text-subtle mt-1 text-center text-xs leading-5">
                        Allow camera access to scan receipts. Photos never leave
                        this transaction.
                      </Text>
                      {cameraPermission.canAskAgain ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Allow camera access"
                          onPress={requestCameraPermission}
                          className="bg-primary mt-4 rounded-full px-5 py-2.5"
                        >
                          <Text className="text-primary-foreground text-sm font-bold">
                            Allow camera
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : !isFocused ? (
                    <View
                      className="bg-sidebar items-center justify-center"
                      style={{ height: CAPTURE_HEIGHT }}
                    >
                      <Ionicons
                        name="camera-outline"
                        size={26}
                        color="#8AA396"
                      />
                      <Text className="text-muted mt-2 text-sm">
                        Camera paused
                      </Text>
                    </View>
                  ) : (
                    <View
                      className="bg-black"
                      style={{ height: CAPTURE_HEIGHT }}
                    >
                      <CameraView
                        ref={cameraRef}
                        facing="back"
                        mode="picture"
                        flash={flash}
                        enableTorch={flash === "on"}
                        onCameraReady={() => setCameraReady(true)}
                        onMountError={(event) =>
                          setScanError(
                            event.message || "The camera couldn't start.",
                          )
                        }
                        style={StyleSheet.absoluteFill}
                      />

                      <View className="absolute inset-x-0 top-0 z-10 flex-row items-start justify-between gap-3 px-4 pt-3">
                        <View className="flex-row items-center gap-2 rounded-full bg-black/35 px-3 py-1.5">
                          <View className="h-1.5 w-1.5 rounded-full bg-green-400" />
                          <Text className="text-[11px] font-medium text-white/90">
                            Align receipt inside the frame
                          </Text>
                        </View>

                        <Pressable
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={
                            flash === "on" ? "Turn flash off" : "Turn flash on"
                          }
                          accessibilityState={{ selected: flash === "on" }}
                          onPress={() =>
                            setFlash((current) =>
                              current === "on" ? "off" : "on",
                            )
                          }
                          className="h-9 w-9 items-center justify-center rounded-full bg-black/40"
                        >
                          <Ionicons
                            name={flash === "on" ? "flash" : "flash-off"}
                            size={17}
                            color={flash === "on" ? "#FDE68A" : "#FFFFFF"}
                          />
                        </Pressable>
                      </View>

                      <View
                        pointerEvents="none"
                        className="absolute inset-0 items-center justify-center"
                      >
                        <View className="h-56 w-48">
                          <View style={[styles.corner, styles.cornerTopLeft]} />
                          <View
                            style={[styles.corner, styles.cornerTopRight]}
                          />
                          <View
                            style={[styles.corner, styles.cornerBottomLeft]}
                          />
                          <View
                            style={[styles.corner, styles.cornerBottomRight]}
                          />
                        </View>
                      </View>

                      <Animated.View
                        pointerEvents="none"
                        style={[styles.laser, laserStyle]}
                      />

                      <View
                        pointerEvents="box-none"
                        className="absolute inset-x-0 bottom-0 items-center pt-3 pb-6"
                      >
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Capture receipt"
                          disabled={capturing || !cameraReady}
                          onPress={takePhoto}
                          className="h-16 w-16 items-center justify-center rounded-full border-4 border-white/80"
                          style={{
                            opacity: cameraReady ? 1 : 0.6,
                            shadowColor: "#000",
                            shadowOpacity: 0.35,
                            shadowRadius: 10,
                            shadowOffset: { width: 0, height: 2 },
                            elevation: 4,
                          }}
                        >
                          <View className="bg-card h-12 w-12 items-center justify-center rounded-full">
                            {capturing ? (
                              <ActivityIndicator color="#0F9D6E" />
                            ) : (
                              <View className="bg-primary h-9 w-9 rounded-full" />
                            )}
                          </View>
                        </Pressable>
                      </View>
                    </View>
                  )}

                  <View className="bg-sidebar flex-row items-start gap-2 px-4 py-3">
                    <Ionicons
                      name="sparkles-outline"
                      size={14}
                      color="#8AA396"
                    />
                    <Text className="text-muted flex-1 text-[11px] leading-4">
                      We’ll extract the merchant, date and total. You can edit
                      everything before saving.
                    </Text>
                  </View>
                </View>
              )}

              {scanError ? (
                <View className="bg-error-soft mt-3 flex-row items-start rounded-2xl px-4 py-3">
                  <Ionicons name="alert-circle" size={17} color="#EF4444" />
                  <Text className="text-error ml-2 flex-1 text-xs leading-5">
                    {scanError}
                  </Text>
                </View>
              ) : null}

              <View className="mt-3 flex-row items-center justify-center gap-1.5">
                <Ionicons name="lock-closed" size={12} color="#8AA396" />
                <Text className="text-muted text-[11px]">
                  Your receipt is processed securely and never stored.
                </Text>
              </View>
            </View>
          ) : null}

          {mode === "voice" ? (
            <View className="mt-4">
              <View className="border-border bg-card items-center overflow-hidden rounded-3xl border px-6 py-8">
                <View style={styles.voiceGlow} />

                <View className="h-28 w-28 items-center justify-center">
                  <View className="bg-primary-soft/60 absolute h-28 w-28 rounded-full" />
                  <View className="bg-primary-soft absolute h-20 w-20 rounded-full" />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Start voice entry"
                    onPress={openVoice}
                    className="bg-primary h-16 w-16 items-center justify-center rounded-full"
                  >
                    <Ionicons name="mic" size={27} color="#FFFFFF" />
                  </Pressable>
                </View>

                <Text className="text-foreground mt-4 text-lg font-bold">
                  Speak it, don’t type it
                </Text>
                <Text className="text-subtle mt-1 max-w-70 text-center text-sm leading-5">
                  Tell us the amount and what it was for. We’ll create the
                  transaction and let you review it.
                </Text>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Record a voice note"
                  onPress={openVoice}
                  className="bg-primary mt-5 flex-row items-center justify-center gap-2 rounded-full px-5 py-3"
                >
                  <Ionicons name="mic" size={17} color="#FFFFFF" />
                  <Text className="text-primary-foreground text-sm font-bold">
                    Start recording
                  </Text>
                </Pressable>

                <Text className="text-muted mt-2 text-[11px]">
                  Up to 60 seconds · Review before saving
                </Text>
              </View>

              <View className="border-border bg-card mt-4 rounded-3xl border p-4">
                <Text className="text-foreground text-sm font-semibold">
                  Try saying
                </Text>

                <View className="mt-3 gap-2">
                  {[
                    "“I spent 450 on groceries yesterday.”",
                    "“Got 5,000 freelance payment today.”",
                    "“Paid 320 for an Uber this morning.”",
                  ].map((example) => (
                    <View
                      key={example}
                      className="bg-sidebar flex-row items-start gap-2.5 rounded-xl px-3 py-2.5"
                    >
                      <Ionicons
                        name="chatbubble-ellipses-outline"
                        size={14}
                        color="#8AA396"
                      />
                      <Text className="text-subtle flex-1 text-xs leading-5">
                        {example}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              <View className="mt-3 flex-row items-center justify-center gap-1.5">
                <Ionicons name="lock-closed" size={12} color="#8AA396" />
                <Text className="text-muted text-[11px]">
                  Audio is only used to fill in this transaction.
                </Text>
              </View>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <AccountPickerModal
        visible={accountPickerOpen}
        accounts={accounts}
        selectedId={selectedAccount?.id ?? ""}
        currency={currency}
        onSelect={(accountId) =>
          setValue("accountId", accountId, { shouldValidate: true })
        }
        onClose={() => setAccountPickerOpen(false)}
      />

      <VoiceCaptureModal
        visible={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        onExtracted={(result) => applyExtracted(result, "voice")}
      />

      {datePickerOpen && Platform.OS === "android" ? (
        <DateTimePicker
          value={date}
          mode="date"
          display="default"
          maximumDate={new Date()}
          onChange={onDateChange}
        />
      ) : null}

      {Platform.OS === "ios" ? (
        <Modal
          visible={datePickerOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setDatePickerOpen(false)}
        >
          <View className="flex-1 justify-end bg-black/50">
            <Pressable
              className="flex-1"
              accessibilityRole="button"
              accessibilityLabel="Close date picker"
              onPress={() => setDatePickerOpen(false)}
            />

            <SafeAreaView
              className="bg-card rounded-t-3xl px-5 pt-3 pb-2"
              edges={["bottom"]}
            >
              <View className="mb-2 h-1 w-10 self-center rounded-full bg-black/10" />

              <View className="flex-row items-center justify-between py-2">
                <Text className="text-foreground text-lg font-bold">
                  Transaction date
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Done selecting date"
                  onPress={() => setDatePickerOpen(false)}
                >
                  <Text className="text-accent text-sm font-bold">Done</Text>
                </Pressable>
              </View>

              <DateTimePicker
                value={date}
                mode="date"
                display="spinner"
                maximumDate={new Date()}
                themeVariant="light"
                onChange={onDateChange}
              />
            </SafeAreaView>
          </View>
        </Modal>
      ) : null}
    </SafeAreaView>
  );
}

function FieldLabel({ icon, label }: { icon: IoniconName; label: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <Ionicons name={icon} size={15} color="#0F9D6E" />
      <Text className="text-foreground text-sm font-semibold">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  amountGlow: {
    position: "absolute",
    top: -90,
    right: -60,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: "rgba(52, 211, 153, 0.18)",
  },
  amountInput: {
    height: 64,
    paddingVertical: 0,
    textAlignVertical: "center",
    includeFontPadding: false,
  },
  segmentShadow: {
    shadowColor: "#0B1F16",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  laser: {
    position: "absolute",
    left: 26,
    right: 26,
    top: 42,
    height: 2,
    borderRadius: 2,
    backgroundColor: "rgba(52, 211, 153, 0.9)",
    shadowColor: "#34D399",
    shadowOpacity: 0.9,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  corner: {
    position: "absolute",
    width: 26,
    height: 26,
    borderColor: "rgba(255,255,255,0.9)",
  },
  cornerTopLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 2.5,
    borderLeftWidth: 2.5,
    borderTopLeftRadius: 8,
  },
  cornerTopRight: {
    top: 0,
    right: 0,
    borderTopWidth: 2.5,
    borderRightWidth: 2.5,
    borderTopRightRadius: 8,
  },
  cornerBottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 2.5,
    borderLeftWidth: 2.5,
    borderBottomLeftRadius: 8,
  },
  cornerBottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 2.5,
    borderRightWidth: 2.5,
    borderBottomRightRadius: 8,
  },
  voiceGlow: {
    position: "absolute",
    top: -70,
    right: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "rgba(52, 211, 153, 0.14)",
  },
});
