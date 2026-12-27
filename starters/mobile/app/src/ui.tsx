import { Pressable, StyleSheet, Text, TextInput, type TextInputProps } from 'react-native';

export function Button({
  label,
  onPress,
  disabled,
  plain,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  plain?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, !plain && styles.solid, disabled && styles.disabled]}
    >
      <Text style={plain ? styles.plainLabel : styles.solidLabel}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <TextInput
      accessibilityLabel={label}
      placeholder={label}
      placeholderTextColor="#6b6b66"
      style={styles.field}
      {...props}
    />
  );
}

export function ErrorText({ message }: { message: string | null }) {
  return message ? (
    <Text accessibilityRole="alert" style={styles.error}>
      {message}
    </Text>
  ) : null;
}

const styles = StyleSheet.create({
  button: { minHeight: 48, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  solid: { backgroundColor: '#1c1c1a' },
  disabled: { opacity: 0.5 },
  solidLabel: { color: '#fff', fontSize: 16, fontWeight: '600' },
  plainLabel: { color: '#1c1c1a', fontSize: 15, textDecorationLine: 'underline' },
  field: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#d6d3cd',
    borderRadius: 10,
    backgroundColor: '#fff',
    fontSize: 16,
  },
  error: { color: '#b3261e', fontSize: 14 },
});
