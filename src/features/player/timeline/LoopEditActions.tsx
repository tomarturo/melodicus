import { Button, Flex, Icon } from '@chakra-ui/react';
import { Trash } from '@phosphor-icons/react';
import ConnectedButtonGroup from '../../../components/ConnectedButtonGroup';
import type { ButtonSize } from '../../../theme/shape';

interface LoopEditActionsProps {
  /** A saved loop can be deleted; a new one is only cancelled. */
  canDelete: boolean;
  isSaving: boolean;
  size: ButtonSize;
  /** Tablets and up: Cancel and Save keep a set width, at the end of the row, rather than sharing all of it. */
  wide: boolean;
  onDelete: () => void;
  onCancel: () => void;
  onSave: () => void;
}

/**
 * Edit mode's row: Delete (a saved loop only), then Cancel and Save,
 * connected. On a phone they share the rest of the width; wider, they sit at
 * the end at a set width.
 */
const LoopEditActions = ({ canDelete, isSaving, size, wide, onDelete, onCancel, onSave }: LoopEditActionsProps) => {
  // A set width, not a flex basis: WebKit sizes the group from its buttons'
  // widths but ignores their flex bases, so Save would overflow it.
  const width = wide ? { flex: 'none', w: '160px' } : { flex: '1 1 0' };
  return (
    <Flex gap="2" align="center" px="4" pt="1">
      {canDelete && (
        <Button
          variant="dangerTonal"
          size={size}
          flexShrink={0}
          fontSize="16px"
          leftIcon={<Icon as={Trash} boxSize="20px" />}
          isDisabled={isSaving}
          onClick={onDelete}
        >
          Delete
        </Button>
      )}
      <ConnectedButtonGroup size={size} flex={wide ? 'none' : '1'} minW="0" ml={wide ? 'auto' : undefined}>
        <Button variant="pill" {...width} fontSize="16px" isDisabled={isSaving} onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="loud" {...width} fontSize="16px" isLoading={isSaving} loadingText="Saving" onClick={onSave}>
          Save
        </Button>
      </ConnectedButtonGroup>
    </Flex>
  );
};

export default LoopEditActions;
