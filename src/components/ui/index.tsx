import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StatusBarBackdrop } from '@/components/status-bar-backdrop';
import { useLanguage } from '@/i18n/language';
import { radius, spacing, useTheme } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type Variant = 'body' | 'title' | 'heading' | 'label' | 'caption';

export function Txt({ variant = 'body', muted, style, ...rest }: TextProps & { variant?: Variant; muted?: boolean }) {
  const theme = useTheme();
  const { direction } = useLanguage();
  return (
    <Text
      {...rest}
      style={[styles[variant], { color: muted ? theme.muted : theme.text, writingDirection: direction }, style]}
    />
  );
}

/** A chevron that points "onward" in both layout directions. */
export function Chevron({ color, size = 18 }: { color?: string; size?: number }) {
  const theme = useTheme();
  const { isRTL } = useLanguage();
  return <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={size} color={color ?? theme.muted} />;
}

/** Scrolling page. Tab roots draw their own large title; stack pages use the native header. */
export function Screen({ title, children, tab = false }: { title?: string; children: ReactNode; tab?: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const page = (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.screen,
        { paddingTop: tab && Platform.OS === 'android' ? insets.top + spacing.md : spacing.md },
        { paddingBottom: tab ? spacing.xxl : insets.bottom + spacing.xxl },
      ]}>
      {title ? (
        <Txt variant="title" accessibilityRole="header">
          {title}
        </Txt>
      ) : null}
      {children}
    </ScrollView>
  );
  if (!tab) return page;
  return (
    <>
      {page}
      <StatusBarBackdrop color={theme.background} />
    </>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, style]}>
      {children}
    </View>
  );
}

export function Section({ label, hint, children }: { label?: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      {label ? (
        <Txt variant="label" muted style={styles.sectionLabel}>
          {label}
        </Txt>
      ) : null}
      {children}
      {hint ? (
        <Txt variant="caption" muted style={styles.sectionLabel}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

export function Divider() {
  const theme = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: theme.border }} />;
}

export function Row({
  icon,
  label,
  hint,
  value,
  onPress,
  selected,
}: {
  icon?: IconName;
  label: string;
  /** A second, quieter line under the label. */
  hint?: string;
  value?: string;
  onPress?: () => void;
  /** Shows a check mark instead of a chevron, for pick lists. */
  selected?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={selected === undefined ? undefined : { selected }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surfaceAlt }]}>
      {icon ? <Ionicons name={icon} size={22} color={theme.accent} /> : null}
      <View style={styles.rowLabel}>
        <Txt>{label}</Txt>
        {hint ? (
          <Txt variant="caption" muted>
            {hint}
          </Txt>
        ) : null}
      </View>
      {value ? (
        <Txt muted numberOfLines={1} style={styles.rowValue}>
          {value}
        </Txt>
      ) : null}
      {selected !== undefined ? (
        // The empty box keeps rows aligned; Android draws a "transparent" glyph in black.
        <View style={{ width: 20 }}>
          {selected ? <Ionicons name="checkmark" size={20} color={theme.accent} /> : null}
        </View>
      ) : onPress ? (
        <Chevron />
      ) : null}
    </Pressable>
  );
}

export function SwitchRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Txt style={styles.rowLabel}>{label}</Txt>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: theme.accent, false: theme.border }}
        thumbColor={Platform.OS === 'android' ? '#FFFFFF' : undefined}
      />
    </View>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: theme.surfaceAlt }]}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && { backgroundColor: theme.surface }]}>
            <Txt
              variant="label"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ color: active ? theme.accent : theme.muted }}>
              {option.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({
  label,
  display,
  onStep,
}: {
  label: string;
  display: string;
  onStep: (direction: 1 | -1) => void;
}) {
  const theme = useTheme();
  const button = (direction: 1 | -1) => (
    <Pressable
      onPress={() => onStep(direction)}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${direction > 0 ? '+' : '−'}`}
      style={({ pressed }) => [styles.stepButton, { backgroundColor: theme.surfaceAlt, opacity: pressed ? 0.6 : 1 }]}>
      <Ionicons name={direction > 0 ? 'add' : 'remove'} size={20} color={theme.accent} />
    </Pressable>
  );
  return (
    <View style={styles.row}>
      <Txt style={styles.rowLabel}>{label}</Txt>
      {button(-1)}
      <Txt style={styles.stepValue}>{display}</Txt>
      {button(1)}
    </View>
  );
}

export function Button({
  label,
  icon,
  onPress,
  kind = 'primary',
  disabled,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  kind?: 'primary' | 'secondary';
  disabled?: boolean;
}) {
  const theme = useTheme();
  const primary = kind === 'primary';
  const color = primary ? theme.onAccent : theme.accent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: primary ? theme.accent : theme.accentSoft, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
      ]}>
      {icon ? <Ionicons name={icon} size={20} color={color} /> : null}
      <Text style={[styles.buttonLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 16, lineHeight: 22 },
  title: { fontSize: 32, lineHeight: 42, fontWeight: '700' },
  heading: { fontSize: 19, lineHeight: 28, fontWeight: '700' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 19 },
  screen: { paddingHorizontal: spacing.lg, gap: spacing.xl },
  card: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  sectionLabel: { paddingHorizontal: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 54,
  },
  rowLabel: { flex: 1 },
  rowValue: { maxWidth: '50%' },
  segmented: { flexDirection: 'row', borderRadius: radius.sm, padding: 3, gap: 3 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 8 },
  stepButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 52, textAlign: 'center', fontVariant: ['tabular-nums'], fontWeight: '600' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 50,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
  },
  buttonLabel: { fontSize: 16, fontWeight: '700' },
});
