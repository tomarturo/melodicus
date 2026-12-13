import { Button, Flex, Icon } from '@chakra-ui/react';
import { Trash } from '@phosphor-icons/react';
import ConnectedButtonGroup from '../../../components/ConnectedButtonGroup';
import type { ButtonSize } from '../../../theme/shape';

interface LoopEditActionsProps {
  /** A saved loop can be deleted; a new one is only cancelled. */
  canDelete: boolean;
  isSaving: boolean;
  size: ButtonSize;
  onDelete: () => void;
  onCancel: () => void;
  onSave: () => void;
}

/** Edit mode's row: Delete (a saved loop only), then Cancel and Save, connected, sharing the rest of the width. */
const LoopEditActions = ({ canDelete, isSaving, size, onDelete, onCancel, onSave }: LoopEditActionsProps) => (
  <Flex gap="2" align="center" px="4" pt="1">
    {canDelete && (
      <Button
        variant="dangerTonal"
        size={size}
        flexShrink={0}
        pl="3.5"
        pr="4.5"
        fontSize="16px"
        leftIcon={<Icon as={Trash} boxSize="20px" />}
        iconSpacing="1.5"
        isDisabled={isSaving}
        onClick={onDelete}
      >
        Delete
      </Button>
    )}
    <ConnectedButtonGroup size={size} flex="1" minW="0">
      <Button variant="pill" flex="1 1 0" fontSize="16px" isDisabled={isSaving} onClick={onCancel}>
        Cancel
      </Button>
      <Button variant="loud" flex="1 1 0" fontSize="16px" isLoading={isSaving} loadingText="Saving" onClick={onSave}>
        Save
      </Button>
    </ConnectedButtonGroup>
  </Flex>
);

export default LoopEditActions;
