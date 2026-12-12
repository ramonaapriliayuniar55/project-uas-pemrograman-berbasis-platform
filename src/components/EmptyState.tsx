import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import type { IconName } from '../lib/category';
import { colors, themed } from '../lib/theme';
import { Button } from './Button';

type Props = {
  icon: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ icon, title, message, actionLabel, onAction }: Props) {
  return (
    <View style={styles.wrap}>
      <Ionicons name={icon} size={56} color={colors.muted} />
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && onAction ? <Button title={actionLabel} variant="secondary" onPress={onAction} style={styles.action} /> : null}
    </View>
  );
}

const styles = themed(() => ({
  wrap: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 12, textAlign: 'center' },
  message: { fontSize: 14, color: colors.muted, marginTop: 6, textAlign: 'center', lineHeight: 20 },
  action: { marginTop: 20, alignSelf: 'stretch' },
}));
