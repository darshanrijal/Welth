import { SafeAreaView } from "@/components/Styled_SAV";
import { SwipeToDeleteRow } from "@/components/swipeable-row";
import {
  buildDailySeries,
  TransactionsChart,
} from "@/components/transaction-chart";
import { useAccountQuery } from "@/hooks/use-account-query";
import { useDeleteTransaction } from "@/hooks/use-transaction-mutation";
import { useTransactionsQuery } from "@/hooks/use-transactions-query";
import { authClient } from "@/lib/auth-client";
import { shareCsv, toCsv } from "@/lib/csv";
import { formatMoney } from "@/lib/format";
import { Ionicons } from "@expo/vector-icons";
import { CategoryKey, getCategoryConfig } from "@repo/constants";
import type { Account, Transaction } from "@repo/server/router";
import { format, isToday, isYesterday } from "date-fns";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";

type TypeFilter = "all" | Transaction["type"];

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "INCOME", label: "Income" },
  { value: "EXPENSE", label: "Expense" },
];

// Works whether the API hands back Date objects or ISO strings.
const toDate = (d: Transaction["date"]) => new Date(d);
// Works whether amount is a number or a numeric string.
const toNumber = (n: Transaction["amount"]) => Number(n);

// Defined outside the component so its identity is stable (keeps the
// `filtered` memo from recomputing on every render).
const getCategory = (t: Transaction) => t.category as CategoryKey;

type Props = {
  transactions: Transaction[];
  accounts: Account[];
  currency: string;
  getCategory: (t: Transaction) => CategoryKey;
  formatAmount: (amount: number) => string;
  formatDate: (date: Transaction["date"]) => string;
  onDelete: (transaction: Transaction) => void;
};

export default function Transactions() {
  const { data: accounts = [] } = useAccountQuery();
  const { data: transactions = [] } = useTransactionsQuery({});
  const currency = authClient.useSession().data?.user.currency ?? "NPR";
  const { mutate: deleteTransaction } = useDeleteTransaction();

  return (
    <TransactionsScreen
      accounts={accounts}
      currency={currency}
      formatAmount={(amt) => formatMoney(amt, currency)}
      formatDate={(date) => format(date, "MMM d")}
      getCategory={getCategory}
      transactions={transactions}
      onDelete={(t) =>
        deleteTransaction({
          transactionId: t.id,
          accountId: t.moneyAccountId,
          amount: t.amount,
          type: t.type,
        })
      }
    />
  );
}

function TransactionsScreen({
  transactions,
  accounts,
  currency,
  getCategory,
  formatAmount,
  onDelete,
}: Props) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<TypeFilter>("all");
  const [accountId, setAccountId] = useState<string>("all");
  const [exporting, setExporting] = useState(false);

  const accountName = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions
      .filter((t) => type === "all" || t.type === type)
      .filter((t) => accountId === "all" || t.moneyAccountId === accountId)
      .filter((t) => {
        if (!q) return true;
        return [
          t.description ?? "",
          getCategoryConfig(getCategory(t)).label,
          accountName.get(t.moneyAccountId) ?? "",
          String(t.amount),
        ].some((s) => s.toLowerCase().includes(q));
      })
      .sort((a, b) => toDate(b.date).getTime() - toDate(a.date).getTime());
  }, [transactions, type, accountId, query, accountName, getCategory]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filtered) {
      if (t.type === "INCOME") income += toNumber(t.amount);
      else expense += toNumber(t.amount);
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  const series = useMemo(() => buildDailySeries(filtered), [filtered]);

  const handleExport = async () => {
    if (filtered.length === 0 || exporting) return;
    setExporting(true);
    try {
      const pad = (n: number) => String(n).padStart(2, "0");
      const ymd = (d: Date) =>
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

      const csv = toCsv(
        [
          "Date",
          "Description",
          "Category",
          "Account",
          "Type",
          "Amount",
          "Currency",
        ],
        filtered.map((t) => [
          ymd(toDate(t.date)),
          t.description ?? "",
          getCategoryConfig(getCategory(t)).label,
          accountName.get(t.moneyAccountId) ?? "",
          t.type,
          toNumber(t.amount).toFixed(2),
          currency,
        ]),
      );
      await shareCsv(`transactions-${ymd(new Date())}.csv`, csv);
    } catch (e) {
      Alert.alert(
        "Export failed",
        e instanceof Error ? e.message : "Something went wrong.",
      );
    } finally {
      setExporting(false);
    }
  };

  const confirmDelete = (transaction: Transaction) => {
    Alert.alert(
      "Delete this transaction",
      "Are you sure you want to delete this transaction? This action cannot be reversed.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          isPreferred: true,
          onPress: () => onDelete(transaction),
        },
      ],
    );
  };

  const header = (
    <View className="gap-4 pb-4">
      {/* Title + export */}
      <View className="flex-row items-center justify-between px-4 pt-4">
        <Text className="text-foreground text-2xl font-bold">Transactions</Text>
        <Pressable
          onPress={handleExport}
          disabled={filtered.length === 0 || exporting}
          hitSlop={8}
          accessibilityLabel="Export transactions as CSV"
          className="bg-primary-soft h-10 w-10 items-center justify-center rounded-full"
          style={{ opacity: filtered.length === 0 ? 0.4 : 1 }}
        >
          {exporting ? (
            <ActivityIndicator color="#0F9D6E" />
          ) : (
            <Ionicons name="download-outline" size={20} color="#0F9D6E" />
          )}
        </Pressable>
      </View>

      {/* Search */}
      <View className="bg-input mx-4 h-11 flex-row items-center rounded-xl px-3">
        <Ionicons name="search" size={18} color="#8AA396" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search description, category, account…"
          placeholderTextColor="#8AA396"
          returnKeyType="search"
          autoCorrect={false}
          className="text-foreground ml-2 flex-1 text-sm"
        />
        {query.length > 0 && (
          <Pressable
            onPress={() => setQuery("")}
            hitSlop={8}
            accessibilityLabel="Clear search"
          >
            <Ionicons name="close-circle" size={18} color="#8AA396" />
          </Pressable>
        )}
      </View>

      {/* Type filter */}
      <View className="flex-row gap-2 px-4">
        {TYPE_OPTIONS.map((o) => (
          <Chip
            key={o.value}
            label={o.label}
            selected={type === o.value}
            onPress={() => setType(o.value)}
          />
        ))}
      </View>

      {/* Account filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
      >
        <Chip
          label="All accounts"
          selected={accountId === "all"}
          onPress={() => setAccountId("all")}
        />
        {accounts.map((a) => (
          <Chip
            key={a.id}
            label={a.name}
            selected={accountId === a.id}
            onPress={() => setAccountId(a.id)}
          />
        ))}
      </ScrollView>

      {/* Totals */}
      <View className="border-border bg-card mx-4 flex-row rounded-2xl border p-4">
        <Stat label="Income" value={`${totals.income}`} tone="success" />
        <Stat label="Expense" value={`${totals.expense}`} tone="error" />
        <Stat
          label="Net"
          value={`${totals.net < 0 ? "-" : ""}${formatAmount(Math.abs(totals.net))}`}
          tone={totals.net < 0 ? "error" : "success"}
        />
      </View>

      {/* Chart */}
      <View className="border-border bg-card mx-4 rounded-2xl border p-4">
        <Text className="text-foreground mb-3 text-sm font-semibold">
          Daily income vs expense
        </Text>
        <TransactionsChart data={series} formatAmount={formatAmount} />
      </View>

      <Text className="text-muted px-4 text-xs font-medium tracking-wide uppercase">
        {filtered.length}{" "}
        {filtered.length === 1 ? "transaction" : "transactions"}
      </Text>
    </View>
  );

  return (
    <SafeAreaView className="bg-background flex-1" edges={["top"]}>
      <Animated.FlatList
        data={filtered}
        keyExtractor={(t) => t.id}
        itemLayoutAnimation={LinearTransition}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: 128 }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View className="items-center px-8 py-16">
            <Text className="text-foreground text-base font-semibold">
              No transactions found
            </Text>
            <Text className="text-muted mt-1 text-center text-sm">
              Try a different search or clear a filter.
            </Text>
          </View>
        }
        renderItem={({ item: transaction }) => {
          const config = getCategoryConfig(getCategory(transaction));
          const isIncome = transaction.type === "INCOME";

          function formatTransactionDate(date: Date) {
            if (isToday(date)) {
              return "Today";
            }

            if (isYesterday(date)) {
              return "Yesterday";
            }

            return format(date, "MMM d");
          }

          return (
            <SwipeToDeleteRow onDelete={() => confirmDelete(transaction)}>
              <View
                className={"flex-row items-center px-4 py-3.5"}
                style={{ zIndex: 100 }}
              >
                <View
                  className="h-10 w-10 items-center justify-center rounded-full"
                  style={{ backgroundColor: `${config.color}1A` }}
                >
                  <Text className="text-base">{config.icon}</Text>
                </View>

                <View className="ml-3 flex-1">
                  <Text
                    className="text-foreground text-sm font-medium"
                    numberOfLines={1}
                  >
                    {transaction.description || config.label}
                  </Text>
                  <Text className="text-muted mt-0.5 text-xs">
                    {config.label} · {formatTransactionDate(transaction.date)}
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
        }}
      />
    </SafeAreaView>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={
        selected
          ? "bg-primary rounded-full px-3.5 py-2"
          : "bg-input rounded-full px-3.5 py-2"
      }
    >
      <Text
        className={
          selected
            ? "text-primary-foreground text-sm font-medium"
            : "text-subtle text-sm font-medium"
        }
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "success" | "error";
}) {
  return (
    <View className="flex-1">
      <Text className="text-muted text-xs">{label}</Text>
      <Text
        className={
          tone === "success"
            ? "text-success mt-0.5 text-sm font-semibold tabular-nums"
            : "text-error mt-0.5 text-sm font-semibold tabular-nums"
        }
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
    </View>
  );
}
