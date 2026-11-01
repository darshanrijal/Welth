import { BudgetModal } from "@/components/budget-modal";
import { getCurrency } from "@/components/currency-picker";
import { ExpensePieChart, type PieSlice } from "@/components/expense-pie-chart";
import { SafeAreaView } from "@/components/Styled_SAV";
import { SwipeToDeleteRow } from "@/components/swipeable-row";
import { QUICK_ACTIONS } from "@/constants";
import { useAccountQuery } from "@/hooks/use-account-query";
import { useBudgetQuery } from "@/hooks/use-budget-query";
import { useDeleteTransaction } from "@/hooks/use-transaction-mutation";
import { useTransactionsQuery } from "@/hooks/use-transactions-query";
import { authClient } from "@/lib/auth-client";
import { formatMoney } from "@/lib/format";
import { CATEGORIES, type CategoryKey } from "@repo/constants";
import { format, isSameMonth, isToday, isYesterday } from "date-fns";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo, useState } from "react";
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

function formatTransactionDate(date: Date) {
  if (isToday(date)) {
    return "Today";
  }

  if (isYesterday(date)) {
    return "Yesterday";
  }

  return format(date, "MMM d");
}

function getCategory(category: string) {
  return CATEGORIES[category as CategoryKey] ?? CATEGORIES.other;
}

export default function Index() {
  const { data: session, isPending: sessionPending } = authClient.useSession();

  const {
    data: accounts = [],
    isPending: accountsLoading,
    isRefetching: accountsRefetching,
    refetch: refetchAccounts,
  } = useAccountQuery();

  const {
    data: transactions = [],
    isPending: transactionsLoading,
    isRefetching: transactionsRefetching,
    refetch: refetchTransactions,
  } = useTransactionsQuery({});

  const { data: budget, refetch: refetchBudget } = useBudgetQuery();
  const { mutate: deleteTransaction } = useDeleteTransaction();
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);

  const loading = sessionPending || accountsLoading || transactionsLoading;
  const refetching = accountsRefetching || transactionsRefetching;

  const now = new Date();
  const greeting =
    now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 18
        ? "Good afternoon"
        : "Good evening";

  const onRefresh = () => {
    refetchAccounts();
    refetchBudget();
    refetchTransactions();
  };

  const totalBalance = useMemo(
    () => accounts.reduce((sum, account) => sum + account.balance, 0),
    [accounts],
  );

  const monthTransactions = useMemo(() => {
    const current = new Date();

    return transactions.filter((transaction) =>
      isSameMonth(current, transaction.date),
    );
  }, [transactions]);

  const monthIncome = useMemo(
    () =>
      monthTransactions
        .filter((transaction) => transaction.type === "INCOME")
        .reduce((sum, transaction) => sum + transaction.amount, 0),
    [monthTransactions],
  );

  const monthExpense = useMemo(
    () =>
      monthTransactions
        .filter((transaction) => transaction.type === "EXPENSE")
        .reduce((sum, transaction) => sum + transaction.amount, 0),
    [monthTransactions],
  );

  const recentTransactions = useMemo(
    () => transactions.slice(0, 5),
    [transactions],
  );

  const expenseBreakdown = useMemo(() => {
    const totals: Partial<Record<CategoryKey, number>> = {};

    monthTransactions
      .filter((transaction) => transaction.type === "EXPENSE")
      .forEach((transaction) => {
        const category = transaction.category as CategoryKey;
        totals[category] = (totals[category] ?? 0) + transaction.amount;
      });

    return Object.entries(totals)
      .filter((entry): entry is [CategoryKey, number] => entry[1] > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([category, amount]) => {
        const config = getCategory(category);

        return {
          category,
          label: config.label,
          icon: config.icon,
          amount,
          color: config.color,
        };
      });
  }, [monthTransactions]);

  const pieSlices = useMemo(() => {
    const slices: PieSlice[] = expenseBreakdown.slice(0, 4).map((item) => ({
      key: item.category as string,
      label: item.label,
      amount: item.amount,
      color: item.color,
    }));

    const rest = expenseBreakdown
      .slice(4)
      .reduce((sum, item) => sum + item.amount, 0);

    if (rest > 0) {
      slices.push({
        key: "other-categories",
        label: "Other categories",
        amount: rest,
        color: "#BDC3C7",
      });
    }

    return slices;
  }, [expenseBreakdown]);

  if (loading) {
    return (
      <View className="bg-background flex-1 items-center justify-center">
        <ActivityIndicator color="#16A34A" />
      </View>
    );
  }

  if (!session) {
    return null;
  }

  const currency = session.user.currency;
  const currencyInfo = getCurrency(currency);
  const firstName = session.user.name?.trim().split(/\s+/)[0] || "there";
  const initial = firstName.charAt(0).toUpperCase();
  const monthLabel = format(now, "MMMM");

  const budgetAmount = budget?.amount ?? 0;
  const hasBudget = budgetAmount > 0;
  const budgetPercent =
    hasBudget && monthExpense > 0 ? (monthExpense / budgetAmount) * 100 : 0;
  const budgetBarWidth = Math.min(budgetPercent, 100);
  const isOverBudget = hasBudget && monthExpense > budgetAmount;
  const isNearBudget = hasBudget && !isOverBudget && budgetPercent >= 75;

  const budgetStateLabel = isOverBudget
    ? "Over budget"
    : isNearBudget
      ? "Almost there"
      : "On track";

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-10"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refetching}
            onRefresh={onRefresh}
            tintColor="#16A34A"
            colors={["#16A34A"]}
          />
        }
      >
        <View className="flex-row items-center justify-between pt-2">
          <View>
            <Text className="text-subtle text-sm">{greeting},</Text>
            <Text className="text-foreground text-2xl font-bold">
              {firstName}
            </Text>
          </View>

          <Pressable
            className="bg-primary-soft h-12 w-12 items-center justify-center overflow-hidden rounded-full"
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            onPress={() => router.navigate("/(app)/(tabs)/profile")}
          >
            {session.user.image ? (
              <Image
                source={{ uri: session.user.image }}
                style={styles.avatarImage}
                contentFit="cover"
              />
            ) : (
              <Text className="text-accent text-lg font-bold">{initial}</Text>
            )}
          </Pressable>
        </View>

        <View className="bg-foreground mt-5 overflow-hidden rounded-3xl p-5">
          <View style={styles.heroGlowTop} />
          <View style={styles.heroGlowBottom} />

          <View className="flex-row items-center justify-between">
            <Text className="text-[11px] font-semibold tracking-widest text-white/60 uppercase">
              Total balance
            </Text>
            <View className="rounded-full bg-white/10 px-3 py-1">
              <Text className="text-[11px] font-medium text-white/70">
                {monthLabel}
              </Text>
            </View>
          </View>

          <Text
            className="mt-3 text-4xl font-bold tracking-tight text-white tabular-nums"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {formatMoney(totalBalance, currency)}
          </Text>
          <Text className="mt-1 text-xs text-white/50">
            {accounts.length === 0
              ? "No accounts yet"
              : `Across ${accounts.length} ${
                  accounts.length === 1 ? "account" : "accounts"
                }`}
          </Text>

          <View className="mt-6 flex-row gap-3">
            <View className="flex-1 rounded-2xl bg-white/10 p-3.5">
              <View className="flex-row items-center gap-1.5">
                <View className="bg-primary h-1.5 w-1.5 rounded-full" />
                <Text className="text-[11px] font-medium text-white/60">
                  Income
                </Text>
              </View>
              <Text
                className="mt-1.5 text-base font-semibold text-white tabular-nums"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                +{formatMoney(monthIncome, currency)}
              </Text>
            </View>

            <View className="flex-1 rounded-2xl bg-white/10 p-3.5">
              <View className="flex-row items-center gap-1.5">
                <View className="bg-error h-1.5 w-1.5 rounded-full" />
                <Text className="text-[11px] font-medium text-white/60">
                  Expenses
                </Text>
              </View>
              <Text
                className="mt-1.5 text-base font-semibold text-white tabular-nums"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                -{formatMoney(monthExpense, currency)}
              </Text>
            </View>
          </View>

          {hasBudget ? (
            <Pressable
              className="mt-3 rounded-2xl bg-white/10 p-3.5"
              accessibilityRole="button"
              accessibilityLabel={`Monthly budget, ${formatMoney(
                monthExpense,
                currency,
              )} of ${formatMoney(budgetAmount, currency)} spent. Tap to edit.`}
              onPress={() => setBudgetModalOpen(true)}
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-[11px] font-semibold tracking-wider text-white/60 uppercase">
                  Monthly budget
                </Text>
                <View className="flex-row items-center gap-2">
                  <Text
                    className={
                      isOverBudget
                        ? "text-error text-[11px] font-medium"
                        : isNearBudget
                          ? "text-warning text-[11px] font-medium"
                          : "text-[11px] font-medium text-white/70"
                    }
                  >
                    {budgetStateLabel}
                  </Text>
                  <Text
                    className={
                      isOverBudget
                        ? "text-error text-[11px] font-semibold tabular-nums"
                        : isNearBudget
                          ? "text-warning text-[11px] font-semibold tabular-nums"
                          : "text-[11px] font-semibold text-white/80 tabular-nums"
                    }
                  >
                    {Math.round(budgetPercent)}%
                  </Text>
                </View>
              </View>

              <View className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
                <View
                  className={
                    isOverBudget
                      ? "bg-error h-full rounded-full"
                      : isNearBudget
                        ? "bg-warning h-full rounded-full"
                        : "bg-primary h-full rounded-full"
                  }
                  style={{ width: `${budgetBarWidth}%` }}
                />
              </View>

              <View className="mt-2 flex-row items-center justify-between">
                <Text className="text-[11px] text-white/70 tabular-nums">
                  {formatMoney(monthExpense, currency)} of{" "}
                  {formatMoney(budgetAmount, currency)} spent
                </Text>
                <Text className="text-[11px] text-white/50 tabular-nums">
                  {isOverBudget
                    ? `${formatMoney(
                        monthExpense - budgetAmount,
                        currency,
                      )} over`
                    : `${formatMoney(
                        budgetAmount - monthExpense,
                        currency,
                      )} left`}
                </Text>
              </View>
            </Pressable>
          ) : (
            <Pressable
              className="mt-3 flex-row items-center justify-between rounded-2xl border border-dashed border-white/25 bg-white/5 p-3.5"
              accessibilityRole="button"
              accessibilityLabel="Set a monthly budget"
              onPress={() => setBudgetModalOpen(true)}
            >
              <View className="flex-1 pr-3">
                <Text className="text-xs font-semibold text-white">
                  Set a monthly budget
                </Text>
                <Text className="mt-0.5 text-[11px] leading-4 text-white/50">
                  Track how much you can spend this month
                </Text>
              </View>
              <View className="h-8 w-8 items-center justify-center rounded-full bg-white/10">
                <Text className="text-base font-semibold text-white">＋</Text>
              </View>
            </Pressable>
          )}
        </View>

        <View className="mt-5 flex-row gap-3">
          {QUICK_ACTIONS.map((action) => (
            <Pressable
              key={action.mode}
              className="bg-card border-border flex-1 items-center rounded-2xl border px-2 py-4"
              accessibilityRole="button"
              accessibilityLabel={action.label}
              onPress={() =>
                router.navigate({
                  pathname: "/(app)/(tabs)/add-transaction",
                  params: { mode: action.mode, t: String(Date.now()) },
                })
              }
            >
              <View
                className="h-10 w-10 items-center justify-center rounded-full"
                style={{ backgroundColor: `${action.color}18` }}
              >
                <Text className="text-base">{action.emoji}</Text>
              </View>
              <Text
                className="text-foreground mt-2 text-center text-xs leading-4 font-semibold"
                numberOfLines={2}
              >
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          className="border-border bg-card mt-5 flex-row items-center rounded-3xl border p-4"
          accessibilityRole="button"
          accessibilityLabel="Ask AI anything about your transactions"
          onPress={() => router.navigate("/(app)/(tabs)/assistant")}
        >
          <View className="bg-primary-soft h-11 w-11 items-center justify-center rounded-full">
            <Text className="text-lg">✨</Text>
          </View>

          <View className="ml-3 flex-1">
            <View className="flex-row items-center gap-2">
              <Text className="text-foreground text-sm font-semibold">
                Ask AI about your money
              </Text>
              <View className="bg-primary-soft rounded-full px-2 py-0.5">
                <Text className="text-accent text-[10px] font-bold tracking-wide uppercase">
                  AI
                </Text>
              </View>
            </View>
            <Text className="text-subtle mt-0.5 text-xs leading-4">
              “How much did I spend on food?” — get instant answers about your
              transactions.
            </Text>
          </View>

          <Text className="text-muted ml-2 text-xl">›</Text>
        </Pressable>

        <View className="bg-card border-border mt-5 rounded-3xl border p-5">
          <View className="flex-row items-center justify-between">
            <Text className="text-foreground text-base font-semibold">
              Spending breakdown
            </Text>
            <Text className="text-muted text-xs">{monthLabel}</Text>
          </View>

          {expenseBreakdown.length === 0 ? (
            <View className="bg-sidebar mt-4 items-center rounded-2xl px-4 py-6">
              <Text className="text-2xl">☕</Text>
              <Text className="text-subtle mt-2 text-center text-sm">
                No spending recorded this month yet.
              </Text>
            </View>
          ) : (
            <>
              <View className="mt-4 items-center">
                <ExpensePieChart slices={pieSlices} currency={currency} />
              </View>

              <View className="mt-5 gap-3.5">
                {pieSlices.map((slice) => {
                  const percentage =
                    monthExpense > 0
                      ? Math.round((slice.amount / monthExpense) * 100)
                      : 0;
                  const icon =
                    slice.key === "other-categories"
                      ? "🧾"
                      : getCategory(slice.key).icon;

                  return (
                    <View key={slice.key} className="flex-row items-center">
                      <View
                        className="h-9 w-9 items-center justify-center rounded-full"
                        style={{ backgroundColor: `${slice.color}1A` }}
                      >
                        <Text className="text-sm">{icon}</Text>
                      </View>

                      <View className="ml-3 flex-1">
                        <Text className="text-foreground text-sm font-medium">
                          {slice.label}
                        </Text>
                        <Text className="text-muted mt-0.5 text-xs">
                          {percentage}% of spending
                        </Text>
                      </View>

                      <Text className="text-foreground text-sm font-semibold tabular-nums">
                        {formatMoney(slice.amount, currency)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </View>

        <View className="mt-6 pb-20">
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-foreground text-lg font-semibold">
              Recent activity
            </Text>

            {recentTransactions.length > 0 ? (
              <Pressable
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="See all transactions"
                onPress={() => router.navigate("/(app)/(tabs)/transactions")}
              >
                <Text className="text-primary-hover text-sm font-semibold">
                  See all
                </Text>
              </Pressable>
            ) : null}
          </View>

          {recentTransactions.length === 0 ? (
            <View className="bg-card border-border items-center rounded-3xl border px-6 py-8">
              <Text className="text-2xl">🌱</Text>
              <Text className="text-foreground mt-3 text-base font-semibold">
                No activity yet
              </Text>
              <Text className="text-subtle mt-1 text-center text-sm leading-5">
                Add your first transaction and it will show up here.
              </Text>
              <Pressable
                className="bg-primary mt-4 rounded-full px-5 py-2.5"
                accessibilityRole="button"
                accessibilityLabel="Add transaction"
                onPress={() =>
                  router.navigate({
                    pathname: "/(app)/(tabs)/add-transaction",
                    params: { mode: "manual", t: String(Date.now()) },
                  })
                }
              >
                <Text className="text-primary-foreground text-sm font-semibold">
                  Add transaction
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="bg-card border-border overflow-hidden rounded-3xl border">
              {recentTransactions.map((transaction, index) => {
                const category = getCategory(transaction.category);
                const isIncome = transaction.type === "INCOME";

                return (
                  <SwipeToDeleteRow
                    key={transaction.id}
                    onDelete={() => {
                      Alert.alert(
                        "Delete this transaction",
                        "Are you sure you want to delete this transaction? This action cannot be reversed.",
                        [
                          { text: "Cancel", style: "cancel" },
                          {
                            text: "Delete",
                            style: "destructive",
                            isPreferred: true,
                            onPress: () =>
                              deleteTransaction({
                                transactionId: transaction.id,
                                accountId: transaction.moneyAccountId,
                                amount: transaction.amount,
                                type: transaction.type,
                              }),
                          },
                        ],
                      );
                    }}
                  >
                    <View
                      className={
                        index === 0
                          ? "flex-row items-center px-4 py-3.5"
                          : "border-border flex-row items-center border-t px-4 py-3.5"
                      }
                      style={{ zIndex: 100 }}
                    >
                      <View
                        className="h-10 w-10 items-center justify-center rounded-full"
                        style={{ backgroundColor: `${category.color}1A` }}
                      >
                        <Text className="text-base">{category.icon}</Text>
                      </View>

                      <View className="ml-3 flex-1">
                        <Text
                          className="text-foreground text-sm font-medium"
                          numberOfLines={1}
                        >
                          {transaction.description || category.label}
                        </Text>
                        <Text className="text-muted mt-0.5 text-xs">
                          {category.label} ·{" "}
                          {formatTransactionDate(transaction.date)}
                        </Text>
                      </View>

                      <Text
                        className={
                          isIncome
                            ? "text-success text-sm font-semibold tabular-nums"
                            : "text-error text-sm font-semibold tabular-nums"
                        }
                      >
                        {isIncome ? "+" : "-"}
                        {formatMoney(transaction.amount, currency)}
                      </Text>
                    </View>
                  </SwipeToDeleteRow>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <BudgetModal
        visible={budgetModalOpen}
        currentAmount={budget?.amount}
        currency={currency}
        currencySymbol={currencyInfo.symbol}
        monthExpense={monthExpense}
        onClose={() => setBudgetModalOpen(false)}
        onSaved={refetchBudget}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F6FBF8",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  heroGlowTop: {
    position: "absolute",
    top: -90,
    right: -70,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "rgba(52, 211, 153, 0.22)",
  },
  heroGlowBottom: {
    position: "absolute",
    bottom: -110,
    left: -60,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: "rgba(34, 197, 94, 0.16)",
  },
  glassButton: {
    height: 56,
    borderRadius: 28,
    alignSelf: "stretch",
  },
  glassPressable: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 20,
  },
});
