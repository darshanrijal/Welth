import {
  ACCOUNT_ICONS,
  ACCOUNT_LABELS,
} from "@/components/account-picker-modal";
import { AddAccountModal } from "@/components/add-account-modal";
import { CurrencyPicker } from "@/components/currency-picker";
import { SafeAreaView } from "@/components/Styled_SAV";
import { useAccountQuery } from "@/hooks/use-account-query";
import { useSetDefaultAccount } from "@/hooks/use-account-mutation";
import { authClient } from "@/lib/auth-client";
import { formatMoney } from "@/lib/format";
import { Ionicons } from "@expo/vector-icons";
import type { Account } from "@repo/server/router";
import { Image } from "expo-image";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

export default function Profile() {
  const {
    data: session,
    isPending: sessionPending,
    refetch: refetchSession,
  } = authClient.useSession();
  const {
    data: accounts = [],
    isPending: accountsPending,
    isRefetching: accountsRefetching,
    error: accountsError,
    refetch: refetchAccounts,
  } = useAccountQuery();
  const setDefaultAccount = useSetDefaultAccount();

  const [addAccountOpen, setAddAccountOpen] = useState(false);
  const [currencySaving, setCurrencySaving] = useState(false);
  const [currencyError, setCurrencyError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  if (sessionPending || accountsPending) {
    return (
      <View className="bg-background flex-1 items-center justify-center">
        <ActivityIndicator color="#16A34A" />
      </View>
    );
  }

  if (!session) {
    return null;
  }

  const user = session.user;
  const currency = user.currency ?? "NPR";
  const displayName = user.name?.trim() || "Welth user";
  const initial = displayName.charAt(0).toUpperCase();

  const onRefresh = () => {
    refetchAccounts();
    refetchSession();
  };

  const handleCurrencyChange = async (entry: { code: string }) => {
    if (entry.code === currency || currencySaving) {
      return;
    }

    setCurrencyError(null);
    setCurrencySaving(true);

    try {
      const result = await authClient.updateUser({ currency: entry.code });
      if (result?.error) {
        throw new Error(
          result.error.message ?? "Couldn't update your currency.",
        );
      }
      await refetchSession({ query: { disableCookieCache: true } });
    } catch (error) {
      setCurrencyError(
        error instanceof Error
          ? error.message
          : "Couldn't update your currency. Please try again.",
      );
    } finally {
      setCurrencySaving(false);
    }
  };

  const handleSetDefault = (account: Account) => {
    if (account.isDefault || setDefaultAccount.isPending) {
      return;
    }

    setDefaultAccount.mutate(
      { accountId: account.id },
      {
        onError: (error) => {
          Alert.alert(
            "Couldn't set default",
            error.message || "Please try again in a moment.",
          );
        },
      },
    );
  };

  const handleSignOut = async () => {
    if (signingOut) {
      return;
    }

    setSigningOut(true);
    const result = await authClient.signOut({ callbackURL: "/auth" });

    if (result?.error) {
      Alert.alert(
        "Couldn't sign out",
        result.error.message ?? "Please try again in a moment.",
      );
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView className="bg-background flex-1" edges={["top"]}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-32"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={accountsRefetching}
            onRefresh={onRefresh}
            tintColor="#16A34A"
            colors={["#16A34A"]}
          />
        }
      >
        <View className="bg-card border-border mt-4 items-center rounded-3xl border px-5 py-7">
          <View className="bg-primary-soft h-24 w-24 items-center justify-center overflow-hidden rounded-full">
            {user.image ? (
              <Image
                source={{ uri: user.image }}
                style={styles.avatarImage}
                contentFit="cover"
                accessibilityLabel="Profile photo"
              />
            ) : (
              <Text className="text-accent text-3xl font-bold">{initial}</Text>
            )}
          </View>

          <Text className="text-foreground mt-4 text-xl font-bold">
            {displayName}
          </Text>
          <Text className="text-subtle mt-1 text-center text-sm" selectable>
            {user.email}
          </Text>
          <View className="bg-sidebar mt-4 rounded-full px-3 py-1">
            <Text className="text-subtle text-xs">Signed in with Google</Text>
          </View>
        </View>

        <View className="mt-7">
          <View className="mb-3 flex-row items-end justify-between">
            <View>
              <Text className="text-foreground text-lg font-semibold">
                Accounts
              </Text>
              <Text className="text-muted mt-0.5 text-xs">
                {accounts.length === 0
                  ? "No accounts yet"
                  : `${accounts.length} ${
                      accounts.length === 1 ? "account" : "accounts"
                    } · tap one to make it default`}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add account"
              hitSlop={8}
              onPress={() => setAddAccountOpen(true)}
              className="bg-primary h-9 flex-row items-center gap-1.5 rounded-full px-3.5"
            >
              <Ionicons name="add" size={17} color="#FFFFFF" />
              <Text className="text-primary-foreground text-sm font-semibold">
                Add
              </Text>
            </Pressable>
          </View>

          {accountsError && accounts.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading accounts"
              onPress={() => refetchAccounts()}
              className="bg-error-soft mb-3 rounded-xl px-4 py-3"
            >
              <Text className="text-error text-sm" selectable>
                Couldn&apos;t refresh accounts. Tap to retry.
              </Text>
            </Pressable>
          ) : null}

          {accountsError && accounts.length === 0 ? (
            <View className="bg-card border-border items-center rounded-3xl border px-6 py-8">
              <Ionicons name="cloud-offline-outline" size={30} color="#EF4444" />
              <Text className="text-foreground mt-3 text-base font-semibold">
                Couldn&apos;t load accounts
              </Text>
              <Text className="text-subtle mt-1 text-center text-sm">
                Check your connection and try again.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retry loading accounts"
                onPress={() => refetchAccounts()}
                className="bg-primary mt-4 rounded-full px-5 py-2.5"
              >
                <Text className="text-primary-foreground text-sm font-semibold">
                  Try again
                </Text>
              </Pressable>
            </View>
          ) : accounts.length === 0 ? (
            <View className="bg-card border-border items-center rounded-3xl border px-6 py-8">
              <Ionicons name="wallet-outline" size={30} color="#8AA396" />
              <Text className="text-foreground mt-3 text-base font-semibold">
                No accounts yet
              </Text>
              <Text className="text-subtle mt-1 text-center text-sm">
                Add a wallet or bank account to start tracking your money.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add your first account"
                onPress={() => setAddAccountOpen(true)}
                className="bg-primary mt-4 rounded-full px-5 py-2.5"
              >
                <Text className="text-primary-foreground text-sm font-semibold">
                  Add account
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="gap-2">
              {accounts.map((account) => {
                const pending =
                  setDefaultAccount.isPending &&
                  setDefaultAccount.variables?.accountId === account.id;

                return (
                  <Pressable
                    key={account.id}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected: account.isDefault,
                      disabled: setDefaultAccount.isPending,
                      busy: pending,
                    }}
                    accessibilityLabel={`${account.name}, ${
                      ACCOUNT_LABELS[account.type]
                    }, ${formatMoney(account.balance, currency)}${
                      account.isDefault ? ", default account" : ", tap to set default"
                    }`}
                    disabled={setDefaultAccount.isPending}
                    onPress={() => handleSetDefault(account)}
                    className={
                      account.isDefault
                        ? "border-primary bg-primary-soft flex-row items-center rounded-2xl border px-4 py-3.5"
                        : "border-border bg-card flex-row items-center rounded-2xl border px-4 py-3.5"
                    }
                  >
                    <View
                      className={
                        account.isDefault
                          ? "bg-primary h-11 w-11 items-center justify-center rounded-full"
                          : "bg-sidebar h-11 w-11 items-center justify-center rounded-full"
                      }
                    >
                      <Ionicons
                        name={ACCOUNT_ICONS[account.type]}
                        size={20}
                        color={account.isDefault ? "#FFFFFF" : "#0F9D6E"}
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
                          <View className="bg-primary rounded-full px-2 py-0.5">
                            <Text className="text-primary-foreground text-[10px] font-bold tracking-wide uppercase">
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

                    {pending ? (
                      <ActivityIndicator color="#16A34A" />
                    ) : account.isDefault ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={22}
                        color="#16A34A"
                      />
                    ) : (
                      <Text className="text-primary-hover text-xs font-semibold">
                        Set default
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        <View className="mt-7">
          <Text className="text-foreground mb-3 text-lg font-semibold">
            Preferences
          </Text>
          <Text className="text-subtle mb-2 text-sm">Display currency</Text>
          <CurrencyPicker
            value={currency}
            onChange={handleCurrencyChange}
            disabled={currencySaving}
          />
          {currencySaving ? (
            <View className="mt-2 flex-row items-center gap-2">
              <ActivityIndicator color="#16A34A" />
              <Text className="text-muted text-xs">Saving currency…</Text>
            </View>
          ) : null}
          {currencyError ? (
            <Text className="text-error mt-2 text-sm" selectable>
              {currencyError}
            </Text>
          ) : null}
        </View>

        <View className="mt-7">
          <Text className="text-foreground mb-3 text-lg font-semibold">
            Account
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            accessibilityState={{ disabled: signingOut, busy: signingOut }}
            disabled={signingOut}
            onPress={handleSignOut}
            className="bg-error-soft flex-row items-center justify-center gap-2 rounded-2xl px-4 py-3.5"
          >
            {signingOut ? (
              <ActivityIndicator color="#EF4444" />
            ) : (
              <>
                <Ionicons name="log-out-outline" size={18} color="#EF4444" />
                <Text className="text-error text-sm font-semibold">
                  Sign out
                </Text>
              </>
            )}
          </Pressable>
          <Text className="text-muted mt-3 text-center text-xs leading-5">
            Your name and photo come from Google and can&apos;t be changed here.
          </Text>
        </View>
      </ScrollView>

      {addAccountOpen ? (
        <AddAccountModal
          visible={addAccountOpen}
          currency={currency}
          isFirstAccount={accounts.length === 0}
          onClose={() => setAddAccountOpen(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  avatarImage: {
    width: "100%",
    height: "100%",
  },
});
