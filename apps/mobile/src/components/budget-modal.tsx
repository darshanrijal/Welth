import { SafeAreaView } from "@/components/Styled_SAV";
import { formatMoney } from "@/lib/format";
import { useTRPC } from "@/lib/trpc";
import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

type BudgetModalProps = {
  visible: boolean;
  currentAmount?: number | null;
  currency: string;
  currencySymbol: string;
  monthExpense: number;
  onClose: () => void;
  onSaved?: () => void;
};

function sanitizeAmount(value: string) {
  return value.replace(/[^\d.,]/g, "");
}

function parseAmount(value: string) {
  const parsed = Number(value.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function roundUpToTen(value: number) {
  return Math.ceil(value / 10) * 10;
}

export function BudgetModal({
  visible,
  currentAmount,
  currency,
  currencySymbol,
  monthExpense,
  onClose,
  onSaved,
}: BudgetModalProps) {
  const trpc = useTRPC();

  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const [previousProps, setPreviousProps] = useState({
    visible,
    currentAmount,
  });

  const hasBudget = (currentAmount ?? 0) > 0;

  // Track keyboard visibility to handle the bottom safe area.
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";

    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSubscription = Keyboard.addListener(showEvent, () => {
      setKeyboardVisible(true);
    });

    const hideSubscription = Keyboard.addListener(hideEvent, () => {
      setKeyboardVisible(false);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  // Reset the form whenever the modal opens or the budget changes.
  if (
    previousProps.visible !== visible ||
    previousProps.currentAmount !== currentAmount
  ) {
    setPreviousProps({ visible, currentAmount });

    if (visible) {
      setAmount(
        currentAmount && currentAmount > 0 ? String(currentAmount) : "",
      );
      setError(null);
    }
  }

  const { mutate, isPending } = useMutation(
    trpc.budget.upsertBudget.mutationOptions({
      onSuccess: () => {
        onSaved?.();
        onClose();
      },
      onError: (mutationError) => {
        setError(
          mutationError.message || "Couldn't save your budget. Try again.",
        );
      },
    }),
  );

  const parsedAmount = parseAmount(amount);
  const isValid = parsedAmount > 0;

  const suggestion =
    monthExpense > 0
      ? roundUpToTen(monthExpense) === parsedAmount
        ? null
        : roundUpToTen(monthExpense)
      : null;

  const handleSave = () => {
    if (!isValid || isPending) {
      if (!isValid) {
        setError("Enter an amount greater than zero.");
      }
      return;
    }

    setError(null);
    Keyboard.dismiss();
    mutate({ amount: parsedAmount });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent={false}
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/45">
        <KeyboardAvoidingView
          className="flex-1 justify-end"
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          {/* Backdrop */}
          <Pressable
            className="flex-1"
            accessibilityRole="button"
            accessibilityLabel="Close budget dialog"
            onPress={onClose}
          />

          {/* Bottom sheet */}
          <SafeAreaView
            className="bg-card rounded-t-3xl px-5 pt-3 pb-5"
            edges={keyboardVisible ? [] : ["bottom"]}
          >
            <View className="mb-4 h-1 w-10 self-center rounded-full bg-black/10" />

            <Text className="text-foreground text-xl font-bold">
              {hasBudget ? "Edit monthly budget" : "Set a monthly budget"}
            </Text>

            <Text className="text-subtle mt-1 text-sm leading-5">
              {hasBudget
                ? `You've spent ${formatMoney(monthExpense, currency)} this month.`
                : "Choose how much you want to spend each month and we'll track it for you."}
            </Text>

            {/* Amount input */}
            <View className="bg-background border-border relative mt-5 justify-center rounded-2xl border">
              <Text className="text-foreground absolute left-4 z-10 text-lg font-semibold">
                {currencySymbol}
              </Text>

              <TextInput
                value={amount}
                onChangeText={(value) => {
                  setAmount(sanitizeAmount(value));
                  setError(null);
                }}
                placeholder="0"
                placeholderTextColor="#8AA396"
                keyboardType="decimal-pad"
                inputMode="decimal"
                autoFocus={visible}
                accessibilityLabel="Monthly budget amount"
                returnKeyLabel="Save"
                onSubmitEditing={handleSave}
                editable={!isPending}
                style={{
                  height: 60,
                  paddingLeft: 48,
                  paddingRight: 76,
                  paddingVertical: 0,
                  textAlignVertical: "center",
                  includeFontPadding: false,
                  transform: [{ translateY: -5 }],
                }}
                className="text-foreground text-lg font-semibold tabular-nums"
                selectionColorClassName="accent-primary"
              />

              <Text className="text-muted absolute right-4 text-sm font-medium">
                {currency}
              </Text>
            </View>

            {/* Suggested budget */}
            {suggestion ? (
              <Pressable
                className="bg-primary-soft mt-3 self-start rounded-full px-3.5 py-1.5"
                accessibilityRole="button"
                accessibilityLabel={`Use ${formatMoney(suggestion, currency)}`}
                onPress={() => {
                  setAmount(String(suggestion));
                  setError(null);
                }}
              >
                <Text className="text-accent text-xs font-semibold">
                  Match this month&apos;s spending ·{" "}
                  {formatMoney(suggestion, currency)}
                </Text>
              </Pressable>
            ) : null}

            {/* Error */}
            {error ? (
              <Text className="text-error mt-3 text-sm">{error}</Text>
            ) : null}

            {/* Actions */}
            <View className="mt-5 flex-row gap-3">
              <Pressable
                className="border-border flex-1 items-center rounded-2xl border py-3.5"
                accessibilityRole="button"
                accessibilityLabel="Cancel"
                disabled={isPending}
                onPress={onClose}
              >
                <Text className="text-foreground text-base font-semibold">
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                className={cn(
                  "bg-primary flex-1 items-center rounded-2xl py-3.5",
                  (!isValid || isPending) && "opacity-50",
                )}
                accessibilityRole="button"
                accessibilityLabel={
                  hasBudget ? "Save budget" : "Set monthly budget"
                }
                accessibilityState={{ disabled: !isValid || isPending }}
                disabled={!isValid || isPending}
                onPress={handleSave}
              >
                {isPending ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text className="text-primary-foreground text-base font-semibold">
                    {hasBudget ? "Save budget" : "Set budget"}
                  </Text>
                )}
              </Pressable>
            </View>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
