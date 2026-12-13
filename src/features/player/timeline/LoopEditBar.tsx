import { Box, Button, Flex, Icon, Input, Text } from '@chakra-ui/react';
import { Trash } from '@phosphor-icons/react';
import ConnectedButtonGroup from '../../../components/ConnectedButtonGroup';
import { formatLoopRange } from '../../../utils/formatTime';
import type { EditSession } from '../loopSession';

interface LoopEditBarProps {
  edit: EditSession;
  isSaving: boolean;
  onRename: (name: string) => void;
  onDelete: () => void;
  onCancel: () => void;
  onSave: () => void;
}

/**
 * The loop being edited: its name, its bounds as they're dragged, and Delete
 * (not for a new loop), Cancel and Save.
 */
const LoopEditBar = ({ edit, isSaving, onRename, onDelete, onCancel, onSave }: LoopEditBarProps) => {
  const isNew = edit.sectionId === null;
  return (
    <Box px="4" pt="1">
      <Input
        aria-label="Loop name"
        placeholder={isNew ? 'Name the new loop' : 'Unnamed'}
        value={edit.draft.name}
        maxLength={40}
        autoComplete="off"
        variant="unstyled"
        fontSize="22px"
        fontWeight="700"
        lineHeight="1.2"
        py="2px"
        borderRadius="0"
        borderBottom="2px dashed"
        borderColor="m3.outlineVariant"
        _focusVisible={{ borderBottomStyle: 'solid', borderColor: 'm3.primary' }}
        _placeholder={{ color: 'm3.onSurfaceVariant' }}
        onChange={(event) => onRename(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
      />
      <Text mt="2px" fontSize="15px" color="m3.onSurfaceVariant" data-testid="loop-range" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {formatLoopRange(edit.draft.start_time, edit.draft.end_time)}
      </Text>
      <Flex gap="2" mt="3" align="center">
        {!isNew && (
          <Button
            variant="dangerTonal"
            h="48px"
            px="18px"
            pl="14px"
            fontSize="16px"
            leftIcon={<Icon as={Trash} boxSize="20px" />}
            iconSpacing="6px"
            borderRadius="24px"
            _active={{ borderRadius: '14px' }}
            isDisabled={isSaving}
            onClick={onDelete}
          >
            Delete
          </Button>
        )}
        <ConnectedButtonGroup height={48} flex="1" minW="0">
          <Button variant="pill" flex="1 1 0" minW="0" fontSize="16px" isDisabled={isSaving} onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="loud" flex="1 1 0" minW="0" fontSize="16px" isLoading={isSaving} loadingText="Saving" onClick={onSave}>
            Save
          </Button>
        </ConnectedButtonGroup>
      </Flex>
    </Box>
  );
};

export default LoopEditBar;
