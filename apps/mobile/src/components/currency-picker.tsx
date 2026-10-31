import { SafeAreaView } from "@/components/Styled_SAV";
import { cn } from "cn";
import cc from "currency-codes";
import getSymbol from "currency-symbol-map";
import { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

export type CurrencyEntry = { code: string; name: string; symbol: string };

export const AllCurrencies: CurrencyEntry[] = cc
  .codes()
  .map((code) => ({
    code,
    name: cc.code(code)?.currency ?? "NPR",
    symbol: getSymbol(code) ?? code,
  }))
  .filter((c) => c.symbol !== c.code)
  .sort((a, b) => a.code.localeCompare(b.code));

const fallbackCurrency = AllCurrencies[0];

export function getCurrency(code: string): CurrencyEntry {
  return (
    AllCurrencies.find((c) => c.code === code) ??
    AllCurrencies.find((c) => c.code === fallbackCurrency.code) ??
    fallbackCurrency
  );
}

type CurrencyPickerProps = {
  value: string;
  onChange: (currency: CurrencyEntry) => void;
  disabled?: boolean;
};

export function CurrencyPicker({
  value,
  onChange,
  disabled = false,
}: CurrencyPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = getCurrency(value);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) {
      return AllCurrencies;
    }

    return AllCurrencies.filter(
      (currency) =>
        currency.code.toLowerCase().includes(search) ||
        currency.name.toLowerCase().includes(search) ||
        currency.symbol.toLowerCase().includes(search),
    );
  }, [query]);

  const close = () => {
    setIsOpen(false);
    setQuery("");
  };

  const select = (currency: CurrencyEntry) => {
    onChange(currency);
    close();
  };

  return (
    <>
      <Pressable
        className="border-border bg-card flex-row items-center justify-between rounded-2xl border px-4 py-3"
        accessibilityRole="button"
        accessibilityLabel={`Currency, ${selected.name}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setIsOpen(true)}
      >
        <View className="flex-row items-center gap-3">
          <View className="bg-primary-soft h-10 w-10 items-center justify-center rounded-full">
            <Text className="text-accent text-base font-semibold">
              {selected.symbol}
            </Text>
          </View>
          <View>
            <Text className="text-foreground text-base font-semibold">
              {selected.code}
            </Text>
            <Text className="text-muted text-xs">{selected.name}</Text>
          </View>
        </View>

        <Text className="text-primary-hover text-sm font-semibold">Change</Text>
      </Pressable>

      <Modal
        visible={isOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={close}
      >
        <SafeAreaView
          className="bg-background flex-1"
          edges={["top", "bottom"]}
        >
          <View className="border-border flex-row items-center justify-between border-b px-5 py-4">
            <Text className="text-foreground text-lg font-semibold">
              Select currency
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close currency picker"
              onPress={close}
              hitSlop={12}
            >
              <Text className="text-primary-hover text-base font-semibold">
                Done
              </Text>
            </Pressable>
          </View>

          <View className="px-5 pt-4">
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search currencies"
              placeholderTextColor="#8AA396"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              className="bg-input text-foreground h-12 rounded-xl px-4 text-base"
              accessibilityLabel="Search currencies"
            />
          </View>

          <FlatList
            data={filtered}
            keyExtractor={(item) => item.code}
            keyboardShouldPersistTaps="handled"
            className="flex-1"
            contentContainerClassName="px-5 py-4"
            ListEmptyComponent={
              <Text className="text-muted py-10 text-center text-sm">
                No currencies match “{query}”.
              </Text>
            }
            renderItem={({ item }) => {
              const isSelected = item.code === selected.code;

              return (
                <Pressable
                  className={cn(
                    "flex-row items-center justify-between rounded-xl px-4 py-3",
                    isSelected && "bg-primary-soft",
                  )}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => select(item)}
                >
                  <View className="flex-row items-center gap-3">
                    <Text className="text-foreground w-8 text-base font-semibold">
                      {item.symbol}
                    </Text>
                    <View className="flex-1">
                      <Text className="text-foreground text-base font-medium">
                        {item.code}
                      </Text>
                      <Text className="text-muted text-xs">{item.name}</Text>
                    </View>
                  </View>

                  {isSelected ? (
                    <Text className="text-primary-hover text-base font-semibold">
                      ✓
                    </Text>
                  ) : null}
                </Pressable>
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}
