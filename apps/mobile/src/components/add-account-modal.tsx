import {
  ACCOUNT_ICONS,
  ACCOUNT_LABELS,
} from "@/components/account-picker-modal";
import { getCurrency } from "@/components/currency-picker";
import { SafeAreaView } from "@/components/Styled_SAV";
import { useCreateAccount } from "@/hooks/use-account-mutation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Ionicons } from "@expo/vector-icons";
import {
  type CreateAccountValues,
  createAccountSchema,
} from "@repo/schemas";
import { cn } from "cn";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

type AccountType = CreateAccountValues["type"];

const ACCOUNT_TYPES: AccountType[] = [
  "CASH",
  "BANK",
  "CREDIT_CARD",
  "SAVINGS",
];

type AddAccountModalProps = {
  visible: boolean;
  currency: string;
  isFirstAccount: boolean;
  onClose: () => void;
  onCreated?: () => void;
};

function sanitizeAmount(value: string) {
  return value.replace(/[^\d.,]/g, "");
}

export function AddAccountModal({
  visible,
  currency,
  isFirstAccount,
  onClose,
  onCreated,
}: AddAccountModalProps) {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const createAccount = useCreateAccount();

  const form = useForm<CreateAccountValues>({
    resolver: zodResolver(createAccountSchema),
    defaultValues: { name: "", type: "CASH", balance: "0" },
    mode: "onBlur",
  });

  const selectedType = useWatch({ control: form.control, name: "type" });
  const currencySymbol = getCurrency(currency).symbol;
  const nameError = form.formState.errors.name?.message;
  const balanceError = form.formState.errors.balance?.message;

  const requestClose = () => {
    if (!createAccount.isPending) onClose();
  };

  const onSubmit = (values: CreateAccountValues) => {
    setSubmitError(null);
    createAccount.mutate(values, {
      onSuccess: () => {
        form.reset();
        onCreated?.();
        onClose();
      },
      onError: (error) => {
        setSubmitError(
          error.message || "Couldn't create the account. Please try again.",
        );
      },
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={requestClose}
    >
      <View className="flex-1 justify-end bg-black/50">
        <Pressable
          className="flex-1"
          accessibilityRole="button"
          accessibilityLabel="Close add account"
          disabled={createAccount.isPending}
          onPress={requestClose}
        />

        <SafeAreaView
          className="bg-card rounded-t-[32px] px-5 pt-3 pb-4"
          edges={["bottom"]}
        >
          <KeyboardAvoidingView
            behavior={process.env.EXPO_OS === "ios" ? "padding" : "height"}
          >
            <View className="mb-5 h-1 w-10 self-center rounded-full bg-black/10" />

            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-4">
                <Text className="text-foreground text-xl font-bold">
                  Add account
                </Text>
                <Text className="text-subtle mt-1 text-sm">
                  Track another wallet, bank, or card.
                </Text>
              </View>

              <Pressable
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Close add account"
                disabled={createAccount.isPending}
                onPress={requestClose}
                className="bg-sidebar h-9 w-9 items-center justify-center rounded-full"
              >
                <Ionicons name="close" size={18} color="#5B7468" />
              </Pressable>
            </View>

            <ScrollView
              className="mt-5"
              style={{ maxHeight: 430 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View className="gap-5 pb-2">
                <View>
                  <Text className="text-foreground mb-2 text-sm font-semibold">
                    Account name
                  </Text>
                  <Controller
                    control={form.control}
                    name="name"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        placeholder="e.g. Everyday wallet"
                        placeholderTextColor="#8AA396"
                        autoCapitalize="words"
                        autoCorrect={false}
                        editable={!createAccount.isPending}
                        className={cn(
                          "bg-input text-foreground h-12 rounded-xl px-4 text-base",
                          nameError && "border-error border",
                        )}
                        accessibilityLabel="Account name"
                      />
                    )}
                  />
                  {nameError ? (
                    <Text className="text-error mt-1.5 text-xs">
                      {nameError}
                    </Text>
                  ) : null}
                </View>

                <View>
                  <Text className="text-foreground mb-2 text-sm font-semibold">
                    Account type
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {ACCOUNT_TYPES.map((type) => {
                      const selected = selectedType === type;

                      return (
                        <Pressable
                          key={type}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={ACCOUNT_LABELS[type]}
                          disabled={createAccount.isPending}
                          onPress={() => form.setValue("type", type)}
                          className={cn(
                            "flex-row items-center gap-2 rounded-full px-3.5 py-2.5",
                            selected ? "bg-primary" : "bg-input",
                          )}
                        >
                          <Ionicons
                            name={ACCOUNT_ICONS[type]}
                            size={16}
                            color={selected ? "#FFFFFF" : "#0F9D6E"}
                          />
                          <Text
                            className={cn(
                              "text-sm font-medium",
                              selected
                                ? "text-primary-foreground"
                                : "text-subtle",
                            )}
                          >
                            {ACCOUNT_LABELS[type]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View>
                  <Text className="text-foreground mb-2 text-sm font-semibold">
                    Starting balance
                  </Text>
                  <View
                    className={cn(
                      "bg-input flex-row items-center rounded-xl px-4",
                      balanceError && "border-error border",
                    )}
                  >
                    <Text className="text-muted mr-3 text-base leading-none">
                      {currencySymbol}
                    </Text>
                    <Controller
                      control={form.control}
                      name="balance"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <TextInput
                          value={value}
                          onChangeText={(text) => onChange(sanitizeAmount(text))}
                          onBlur={onBlur}
                          placeholder="0.00"
                          placeholderTextColor="#8AA396"
                          keyboardType="decimal-pad"
                          inputMode="decimal"
                          editable={!createAccount.isPending}
                          className="text-foreground h-12 flex-1 text-base leading-none tabular-nums"
                          accessibilityLabel="Starting balance"
                        />
                      )}
                    />
                  </View>
                  {balanceError ? (
                    <Text className="text-error mt-1.5 text-xs">
                      {balanceError}
                    </Text>
                  ) : isFirstAccount ? (
                    <Text className="text-muted mt-1.5 text-xs">
                      Your first account will be set as default automatically.
                    </Text>
                  ) : null}
                </View>

                {submitError ? (
                  <Text className="text-error text-sm" selectable>
                    {submitError}
                  </Text>
                ) : null}
              </View>
            </ScrollView>

            <Pressable
              className={cn(
                "bg-primary mt-4 h-13 flex-row items-center justify-center rounded-full",
                createAccount.isPending && "opacity-60",
              )}
              accessibilityRole="button"
              accessibilityLabel="Create account"
              accessibilityState={{
                busy: createAccount.isPending,
                disabled: createAccount.isPending,
              }}
              disabled={createAccount.isPending}
              onPress={() => form.handleSubmit(onSubmit)()}
            >
              {createAccount.isPending ? (
                <ActivityIndicator colorClassName="accent-primary-foreground" />
              ) : (
                <Text className="text-primary-foreground text-base font-semibold">
                  Create account
                </Text>
              )}
            </Pressable>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
