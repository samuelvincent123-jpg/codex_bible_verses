import { Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  cornerRadius,
  font,
  foregroundStyle,
  lineLimit,
  multilineTextAlignment,
  padding,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { WidgetVersePayload } from '../types';

const VerseWidgetView = (
  props: WidgetVersePayload,
  environment: WidgetEnvironment
) => {
  'widget';

  const isCompact = environment.widgetFamily === 'systemSmall';

  return (
    <VStack
      modifiers={[
        padding({ all: isCompact ? 12 : 16 }),
        background('#f3ead8'),
        cornerRadius(22),
      ]}>
      <Text
        modifiers={[
          font({ size: isCompact ? 11 : 12, weight: 'semibold', design: 'rounded' }),
          foregroundStyle('#725429'),
          lineLimit(1),
        ]}>
        Recovery Version
      </Text>
      <Text
        modifiers={[
          font({ size: isCompact ? 15 : 17, weight: 'bold', design: 'serif' }),
          foregroundStyle('#20160d'),
          lineLimit(isCompact ? 5 : 6),
        ]}>
        {props.text}
      </Text>
      <Text
        modifiers={[
          font({ size: 12, weight: 'semibold', design: 'rounded' }),
          foregroundStyle('#8d6d43'),
          multilineTextAlignment('leading'),
          lineLimit(2),
        ]}>
        {props.reference}
      </Text>
    </VStack>
  );
};

export default createWidget('VerseWidget', VerseWidgetView);
