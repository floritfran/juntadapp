import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';

import { sliceAngleDegrees } from '@/domain/random/wheel';

import { useColors, type Colors } from '../theme';

interface Props {
  options: string[];
  rotation: SharedValue<number>;
  size: number;
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

export function Wheel({ options, rotation, size }: Props) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors, size), [colors, size]);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const slices = useMemo(() => {
    if (options.length === 0) {
      return [];
    }
    const angle = sliceAngleDegrees(options.length);
    const center = size / 2;
    const radius = center - 6;
    const labelRadius = radius * 0.6;
    const arcWidth = 2 * labelRadius * Math.sin(toRadians(angle) / 2);
    const labelFontSize = Math.min(13, Math.floor(arcWidth * 0.55));
    const maxChars = labelFontSize >= 7
      ? Math.max(1, Math.floor((2 * (radius - labelRadius) - 4) / (labelFontSize * 0.6)))
      : 0;
    return options.map((option, index) => {
      const start = -90 + index * angle;
      const end = start + angle;
      const x1 = center + radius * Math.cos(toRadians(start));
      const y1 = center + radius * Math.sin(toRadians(start));
      const x2 = center + radius * Math.cos(toRadians(end));
      const y2 = center + radius * Math.sin(toRadians(end));
      const mid = ((start + angle / 2) % 360 + 360) % 360;
      let textRotation = mid + 90;
      if (mid >= 90 && mid < 270) {
        textRotation += 180;
      }
      const isPrimary = index % 2 === 0;
      return {
        d: `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`,
        fill: isPrimary ? colors.primary : colors.primarySoft,
        fontSize: labelFontSize,
        label: labelFontSize < 7
          ? null
          : option.length > maxChars
            ? `${option.slice(0, maxChars - 1)}…`
            : option,
        labelX: center + labelRadius * Math.cos(toRadians(mid)),
        labelY: center + labelRadius * Math.sin(toRadians(mid)),
        textRotation,
        labelFill: isPrimary ? colors.onPrimary : colors.text,
      };
    });
  }, [options, size, colors]);

  return (
    <View style={styles.wrapper}>
      <Animated.View style={[styles.disc, animatedStyle]}>
        <Svg height={size} width={size} viewBox={`0 0 ${size} ${size}`}>
          {options.length === 0 ? (
            <Circle
              cx={size / 2}
              cy={size / 2}
              fill={colors.surfaceAlt}
              r={size / 2 - 6}
              stroke={colors.border}
              strokeWidth={2}
            />
          ) : (
            slices.map((slice, index) => (
              <Path d={slice.d} fill={slice.fill} key={index} stroke={colors.card} strokeWidth={2} />
            ))
          )}
          {slices.map((slice, index) => slice.label === null ? null : (
            <SvgText
              fill={slice.labelFill}
              fontSize={slice.fontSize}
              fontWeight="600"
              key={index}
              textAnchor="middle"
              transform={`rotate(${slice.textRotation} ${slice.labelX} ${slice.labelY})`}
              x={slice.labelX}
              y={slice.labelY + slice.fontSize * 0.35}
            >
              {slice.label}
            </SvgText>
          ))}
          <Circle
            cx={size / 2}
            cy={size / 2}
            fill="none"
            r={size / 2 - 6}
            stroke={colors.border}
            strokeWidth={2}
          />
        </Svg>
      </Animated.View>
      <View style={styles.pointer}>
        <Ionicons color={colors.primary} name="caret-down" size={30} />
      </View>
    </View>
  );
}

const makeStyles = (colors: Colors, size: number) => StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    alignSelf: 'center',
    height: size + 16,
    justifyContent: 'center',
    width: size,
  },
  disc: {
    borderRadius: size / 2,
    height: size,
    overflow: 'hidden',
    width: size,
  },
  pointer: {
    alignItems: 'center',
    left: size / 2 - 15,
    position: 'absolute',
    top: -6,
    width: 30,
  },
});
