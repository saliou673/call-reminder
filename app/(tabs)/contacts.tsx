import { StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, Spacing } from '../../constants/theme';

export default function ContactsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>Répertoire des contacts</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.base,
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: 16,
    color: Colors.textSecondary,
  },
});
