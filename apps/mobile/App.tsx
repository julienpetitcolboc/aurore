import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { todayEmptyState, todayTitle } from './src/lib/today';

export default function App() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{todayTitle}</Text>
      <Text style={styles.emptyState}>{todayEmptyState}</Text>
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 96, backgroundColor: '#fff' },
  title: { fontSize: 34, fontWeight: 'bold' },
  emptyState: { marginTop: 12, fontSize: 16, color: '#666' },
});
