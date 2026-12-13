import { useRef } from 'react';
import { Button, Icon, IconButton, Radio, RadioGroup, Text, VStack, useDisclosure } from '@chakra-ui/react';
import { Minus, Plus } from '@phosphor-icons/react';
import ConnectedButtonGroup from '../../../components/ConnectedButtonGroup';
import Sheet from '../../../components/Sheet';
import type { ButtonSize } from '../../../theme/shape';

/** The speeds on offer, slowest first. */
export const PLAYBACK_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

interface SpeedControlProps {
  rate: number;
  size: ButtonSize;
  onChange: (rate: number) => void;
}

/** Speed as a connected group: slower, the speed (tap to pick one), faster. */
const SpeedControl = ({ rate, size, onChange }: SpeedControlProps) => {
  const sheet = useDisclosure();
  const index = PLAYBACK_RATES.indexOf(rate);
  return (
    <>
      <ConnectedButtonGroup size={size} variant="pill" role="group" aria-label="Playback speed">
        <IconButton
          aria-label="Slower"
          icon={<Icon as={Minus} boxSize="20px" />}
          isDisabled={index <= 0}
          onClick={() => onChange(PLAYBACK_RATES[index - 1]!)}
        />
        <Button
          aria-label={`Speed ${rate}×. Choose a speed`}
          aria-haspopup="dialog"
          minW="76px"
          fontWeight="650"
          sx={{ '--rest-width': '76px', fontVariantNumeric: 'tabular-nums' }}
          onClick={sheet.onOpen}
        >
          {rate}×
        </Button>
        <IconButton
          aria-label="Faster"
          icon={<Icon as={Plus} boxSize="20px" />}
          isDisabled={index === PLAYBACK_RATES.length - 1}
          onClick={() => onChange(PLAYBACK_RATES[index + 1]!)}
        />
      </ConnectedButtonGroup>
      <SpeedSheet isOpen={sheet.isOpen} onClose={sheet.onClose} rate={rate} onChange={onChange} />
    </>
  );
};

interface SpeedSheetProps {
  isOpen: boolean;
  onClose: () => void;
  rate: number;
  onChange: (rate: number) => void;
}

/**
 * Every speed as a radio button. A tap applies it and closes the sheet. The
 * arrow keys only move the speed, so the sheet stays open for them; Enter or
 * Escape closes it.
 */
const SpeedSheet = ({ isOpen, onClose, rate, onChange }: SpeedSheetProps) => {
  const checked = useRef<HTMLInputElement>(null);
  const byPointer = useRef(false);
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="Playback speed" initialFocusRef={checked}>
      <RadioGroup
        value={String(rate)}
        onChange={(value) => onChange(Number(value))}
        onPointerDown={() => (byPointer.current = true)}
        onKeyDown={(event) => {
          byPointer.current = false;
          if (event.key === 'Enter') onClose();
        }}
        // A tap on the speed already picked has no change, but still closes.
        onClick={() => byPointer.current && onClose()}
        mx="-3"
      >
        <VStack spacing="0" align="stretch">
          {PLAYBACK_RATES.map((option) => (
            <Radio key={option} variant="row" value={String(option)} ref={option === rate ? checked : undefined}>
              {option}×
              {option === 1 && ' '}
              {option === 1 && (
                <Text as="span" ms="2" fontWeight="400" color="m3.onSurfaceVariant">
                  Normal
                </Text>
              )}
            </Radio>
          ))}
        </VStack>
      </RadioGroup>
    </Sheet>
  );
};

export default SpeedControl;
