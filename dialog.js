import { Alert, Platform } from 'react-native';

// Alert.alert je vo webovej verzii React Native prázdna funkcia,
// preto na webe používame dialógy prehliadača.
export const confirmAction = (title, message, onYes) => {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Nie', style: 'cancel' },
    { text: 'Áno', onPress: onYes },
  ]);
};

export const notify = (title, message) => {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
  else Alert.alert(title, message);
};
