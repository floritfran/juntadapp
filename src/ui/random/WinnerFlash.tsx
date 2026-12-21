import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { radius, useColors, type Colors } from '../theme';

const WINNER_SIZE = 112;

export type FingerPoint = { id: number; x: number; y: number };

interface Props {
  flash: SharedValue<number>;
  winner: FingerPoint;
}

export function WinnerFlash({ flash, winner }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const overlayStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
  const winnerStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + flash.value * 2.5 }] }));
  const iconStyle = useAnimatedStyle(() => ({ opacity: 1 - flash.value }));

  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.flash, overlayStyle]} />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.winner,
          winnerStyle,
          { left: winner.x - WINNER_SIZE / 2, top: winner.y - WINNER_SIZE / 2 },
        ]}
      >
        <Animated.View style={iconStyle}>
          <Ionicons color={colors.onPrimary} name="checkmark" size={48} />
        </Animated.View>
      </Animated.View>
    </>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  flash: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  winner: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderColor: colors.card,
    borderRadius: WINNER_SIZE / 2,
    borderWidth: 4,
    height: WINNER_SIZE,
    justifyContent: 'center',
    position: 'absolute',
    width: WINNER_SIZE,
  },
});
