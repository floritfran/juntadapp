import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';

import { pickWinnerFinger } from '@/domain/random/fingers';

import { successHaptic } from '../haptics';
import { WinnerFlash, type FingerPoint } from './WinnerFlash';
import { fontSize, radius, spacing, useColors, type Colors } from '../theme';

const COUNTDOWN_SECONDS = 5;
const TICK_MS = 100;
const FINGER_SIZE = 88;
const FLASH_DURATION = 900;

type Finger = FingerPoint;
type Phase = 'idle' | 'counting' | 'done';

export function FingerPicker() {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [fingers, setFingers] = useState<Finger[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const [winner, setWinner] = useState<Finger | null>(null);
  const fingersRef = useRef<Finger[]>([]);
  const phaseRef = useRef<Phase>('idle');
  const deadlineRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const flash = useSharedValue(0);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const reset = () => {
    clearTimer();
    flash.value = 0;
    fingersRef.current = [];
    phaseRef.current = 'idle';
    setFingers([]);
    setWinner(null);
    setSecondsLeft(COUNTDOWN_SECONDS);
    setPhase('idle');
  };

  const finish = () => {
    clearTimer();
    const selected = pickWinnerFinger(fingersRef.current);
    if (selected === null) {
      reset();
      return;
    }
    setWinner(selected);
    phaseRef.current = 'done';
    setPhase('done');
    flash.value = 1;
    flash.value = withTiming(0, { duration: FLASH_DURATION, easing: Easing.out(Easing.cubic) });
    successHaptic();
  };

  const startCountdown = () => {
    phaseRef.current = 'counting';
    setPhase('counting');
    setSecondsLeft(COUNTDOWN_SECONDS);
    deadlineRef.current = Date.now() + COUNTDOWN_SECONDS * 1000;
    clearTimer();
    timerRef.current = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) {
        finish();
      }
    }, TICK_MS);
  };

  useEffect(() => () => clearTimer(), [clearTimer]);

  const syncTouches = (event: GestureResponderEvent) => {
    const active = event.nativeEvent.touches.map((touch) => ({
      id: touch.identifier,
      x: touch.locationX,
      y: touch.locationY,
    }));
    fingersRef.current = active;
    setFingers(active);
  };

  const onTouchStart = (event: GestureResponderEvent) => {
    if (phaseRef.current === 'done') {
      reset();
    }
    syncTouches(event);
    if (phaseRef.current === 'idle' && fingersRef.current.length > 0) {
      startCountdown();
    }
  };

  const onTouchEnd = (event: GestureResponderEvent) => {
    if (phaseRef.current !== 'counting') {
      return;
    }
    syncTouches(event);
    if (fingersRef.current.length === 0) {
      reset();
    }
  };

  const title = phase === 'counting' ? 'Elegiendo en…' : phase === 'done' ? '¡Elegido!' : 'Dedos en pantalla';
  const hint = phase === 'counting'
    ? `${fingers.length} ${fingers.length === 1 ? 'dedo' : 'dedos'} · podés sumarte`
    : phase === 'done'
      ? 'El círculo marca el dedo ganador'
      : 'Todos ponen un dedo. El conteo arranca con el primero.';

  return (
    <View style={styles.wrapper}>
      <View
        collapsable={false}
        onTouchCancel={onTouchEnd}
        onTouchEnd={onTouchEnd}
        onTouchMove={phase === 'counting' ? syncTouches : undefined}
        onTouchStart={onTouchStart}
        pointerEvents="box-only"
        style={styles.pad}
      >
        <View style={styles.center}>
          <Ionicons color={colors.primary} name={phase === 'done' ? 'checkmark-circle' : 'hand-left-outline'} size={52} />
          <Text style={styles.title}>{title}</Text>
          {phase === 'counting' ? <Text style={styles.countdown}>{secondsLeft}</Text> : null}
          <Text style={styles.hint}>{hint}</Text>
        </View>
        {phase === 'done' && winner ? <WinnerFlash flash={flash} winner={winner} /> : null}
        {phase !== 'done' ? fingers.map((finger) => (
          <View
            key={finger.id}
            style={[styles.finger, { left: finger.x - FINGER_SIZE / 2, top: finger.y - FINGER_SIZE / 2 }]}
          />
        )) : null}
      </View>
      {phase === 'done' ? (
        <Pressable accessibilityRole="button" onPress={reset} style={({ pressed }) => [styles.reset, pressed && styles.pressed]}>
          <Text style={styles.resetLabel}>Volver a elegir</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const makeStyles = (colors: Colors) => StyleSheet.create({
  wrapper: {
    flex: 1,
    gap: spacing.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xxl + 16,
  },
  pad: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderWidth: 1,
    flex: 1,
    minHeight: 360,
    overflow: 'hidden',
  },
  center: {
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.sm,
    maxWidth: 280,
    paddingTop: '35%',
    pointerEvents: 'none',
  },
  title: {
    color: colors.text,
    fontSize: fontSize.xl,
    fontWeight: '700',
    textAlign: 'center',
  },
  countdown: {
    color: colors.primary,
    fontSize: 76,
    fontWeight: '700',
    lineHeight: 84,
  },
  hint: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    textAlign: 'center',
  },
  finger: {
    backgroundColor: colors.primary,
    borderColor: colors.card,
    borderRadius: FINGER_SIZE / 2,
    borderWidth: 3,
    height: FINGER_SIZE,
    opacity: 0.85,
    position: 'absolute',
    width: FINGER_SIZE,
  },
  reset: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    justifyContent: 'center',
    minHeight: 48,
  },
  resetLabel: {
    color: colors.primary,
    fontSize: fontSize.lg,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.75,
  },
});
