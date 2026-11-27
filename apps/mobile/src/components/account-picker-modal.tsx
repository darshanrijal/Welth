import { SafeAreaView } from "@/components/Styled_SAV";
import { formatMoney } from "@/lib/format";
import { Ionicons } from "@expo/vector-icons";
import type { Account } from "@repo/server/router";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

export const ACCOUNT_ICONS: Record<
  Account["type"],
  React.ComponentProps<typeof Ionicons>["name"]
> = {
  CASH: "wallet",
  BANK: "business",
  CREDIT_CARD: "card",
  SAVINGS: "trending-up",
};

export const ACCOUNT_LABELS: Record<Account["type"], string> = {
  CASH: "Cash",
  BANK: "Bank account",
  CREDIT_CARD: "Credit card",
  SAVINGS: "Savings",
};

type AccountPickerModalProps = {
  visible: boolean;
  accounts: Account[];
  selectedId: string;
  currency: string;
  onSelect: (accountId: string) => void;
  onClose: () => void;
};

export function AccountPickerModal({
  visible,
  accounts,
  selectedId,
  currency,
  onSelect,
  onClose,
}: AccountPickerModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/50">
        <Pressable
          className="flex-1"
          accessibilityRole="button"
          accessibilityLabel="Close account picker"
          onPress={onClose}
        />

        <SafeAreaView
          className="bg-card rounded-t-[32px] px-5 pt-3 pb-4"
          edges={["bottom"]}
        >
          <View className="mb-5 h-1 w-10 self-center rounded-full bg-black/10" />

          <View className="flex-row items-start justify-between">
            <View className="flex-1 pr-4">
              <Text className="text-foreground text-xl font-bold">
                Choose account
              </Text>
              <Text className="text-subtle mt-1 text-sm">
                The balance updates when you save.
              </Text>
            </View>

            <Pressable
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close account picker"
              onPress={onClose}
              className="bg-sidebar h-9 w-9 items-center justify-center rounded-full"
            >
              <Ionicons name="close" size={18} color="#5B7468" />
            </Pressable>
          </View>

          {accounts.length === 0 ? (
            <View className="bg-sidebar mt-6 items-center rounded-2xl px-5 py-8">
              <Ionicons name="wallet-outline" size={26} color="#8AA396" />
              <Text className="text-foreground mt-3 text-sm font-semibold">
                No accounts yet
              </Text>
              <Text className="text-muted mt-1 text-center text-xs">
                Finish onboarding to create your first account.
              </Text>
            </View>
          ) : (
            <ScrollView
              className="mt-5"
              style={{ maxHeight: 380 }}
              showsVerticalScrollIndicator={false}
            >
              <View className="gap-2">
                {accounts.map((account) => {
                  const selected = account.id === selectedId;

                  return (
                    <Pressable
                      key={account.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${account.name}, ${formatMoney(
                        account.balance,
                        currency,
                      )}`}
                      onPress={() => {
                        onSelect(account.id);
                        onClose();
                      }}
                      className={
                        selected
                          ? "border-primary bg-primary-soft flex-row items-center rounded-2xl border px-4 py-3.5"
                          : "border-border bg-card flex-row items-center rounded-2xl border px-4 py-3.5"
                      }
                    >
                      <View
                        className={
                          selected
                            ? "bg-primary h-11 w-11 items-center justify-center rounded-full"
                            : "bg-sidebar h-11 w-11 items-center justify-center rounded-full"
                        }
                      >
                        <Ionicons
                          name={ACCOUNT_ICONS[account.type]}
                          size={20}
                          color={selected ? "#FFFFFF" : "#0F9D6E"}
                        />
                      </View>

                      <View className="ml-3 flex-1">
                        <View className="flex-row items-center gap-2">
                          <Text
                            className="text-foreground text-sm font-semibold"
                            numberOfLines={1}
                          >
                            {account.name}
                          </Text>
                          {account.isDefault ? (
                            <View className="bg-primary-soft rounded-full px-2 py-0.5">
                              <Text className="text-accent text-[10px] font-bold tracking-wide uppercase">
                                Default
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text className="text-muted mt-0.5 text-xs">
                          {ACCOUNT_LABELS[account.type]} ·{" "}
                          {formatMoney(account.balance, currency)}
                        </Text>
                      </View>

                      {selected ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={22}
                          color="#16A34A"
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
}
