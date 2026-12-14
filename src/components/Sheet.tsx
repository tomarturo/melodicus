import { useRef, type ReactNode, type RefObject, type PointerEvent } from 'react';
import {
  Box,
  Drawer,
  DrawerContent,
  DrawerOverlay,
  Flex,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  chakra,
  useBreakpointValue,
  useMultiStyleConfig,
  type HTMLChakraProps,
  type ModalProps,
} from '@chakra-ui/react';
import { SPRING_DURATION, SPRING_EASING } from '../theme/motion';

interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  /** The actions, least important first, as in a dialog: Cancel, then Save. A sheet stacks them, main action on top. */
  footer?: ReactNode;
  /** Nearly the screen's full height on a phone, so a field at the top stays clear of the keyboard. */
  tall?: boolean;
  initialFocusRef?: RefObject<HTMLElement>;
  /** Props for the surface, such as as="form" and onSubmit. */
  contentProps?: HTMLChakraProps<'section'>;
  /** The dialog's width from tablet width up, for content that needs more room than the default. */
  size?: ModalProps['size'];
}

/** Past this share of its height, or flicked down faster than this (px/ms), a dragged sheet closes. */
const CLOSE_FRACTION = 1 / 3;
const CLOSE_VELOCITY = 0.5;

/**
 * Something the person opened: a task or content (docs/dialogs-and-sheets-plan.md).
 * A bottom sheet on a phone, floating clear of the screen's edges, that can be
 * dragged away by its handle or title; a dialog from tablet width up. Either
 * way it's Chakra's Modal underneath, so focus, Escape and scroll locking work
 * as in every other dialog.
 */
const Sheet = ({ isOpen, onClose, title, children, footer, tall = false, initialFocusRef, contentProps, size }: SheetProps) => {
  const isPhone = useBreakpointValue({ base: true, md: false }, { ssr: false }) ?? false;
  const styles = useMultiStyleConfig('Sheet', {});
  const surfaceRef = useRef<HTMLElement>(null);
  const drag = useRef<{ pointerId: number; y: number; at: number; dy: number } | null>(null);
  // A drag that sprang back isn't a tap on the handle.
  const moved = useRef(false);

  if (!isPhone) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} initialFocusRef={initialFocusRef} size={size} isCentered>
        <ModalOverlay />
        <ModalContent {...contentProps}>
          <ModalHeader>{title}</ModalHeader>
          <ModalCloseButton />
          <ModalBody pb={footer ? undefined : '6'}>{children}</ModalBody>
          {footer && <ModalFooter>{footer}</ModalFooter>}
        </ModalContent>
      </Modal>
    );
  }

  const setOffset = (dy: number, animate: boolean) => {
    const surface = surfaceRef.current;
    if (!surface) return;
    surface.style.transition = animate ? `transform ${SPRING_DURATION} ${SPRING_EASING}` : 'none';
    surface.style.transform = dy ? `translateY(${dy}px)` : '';
  };
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    drag.current = { pointerId: event.pointerId, y: event.clientY, at: performance.now(), dy: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    current.dy = Math.max(0, event.clientY - current.y);
    setOffset(current.dy, false);
  };
  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    drag.current = null;
    moved.current = current.dy > 4;
    const height = surfaceRef.current?.offsetHeight ?? 1;
    const velocity = current.dy / Math.max(1, performance.now() - current.at);
    if (current.dy > height * CLOSE_FRACTION || (current.dy > 24 && velocity > CLOSE_VELOCITY)) onClose();
    else setOffset(0, true);
  };
  const dragProps = { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} placement="bottom" initialFocusRef={initialFocusRef}>
      <DrawerOverlay />
      {/* The drawer only carries the sheet, which floats inside it clear of the
          screen's edges; taps around it reach the scrim. */}
      <DrawerContent
        bg="transparent"
        boxShadow="none"
        maxH="none"
        px="4"
        pt="calc(16px + env(safe-area-inset-top))"
        pb="calc(16px + env(safe-area-inset-bottom))"
        pointerEvents="none"
        aria-label={typeof title === 'string' ? title : undefined}
      >
        <chakra.section
          ref={surfaceRef}
          __css={styles.surface}
          h={tall ? 'calc(100dvh - 32px - env(safe-area-inset-top) - env(safe-area-inset-bottom))' : undefined}
          {...contentProps}
        >
          <chakra.button
            type="button"
            aria-label="Close"
            __css={styles.handle}
            onClick={() => {
              if (!moved.current) onClose();
              moved.current = false;
            }}
            {...dragProps}
          />
          <Box as="header" __css={styles.header} {...dragProps}>
            {title}
          </Box>
          <Box __css={styles.body} pb={footer ? undefined : '6'}>
            {children}
          </Box>
          {footer && <Flex __css={styles.footer}>{footer}</Flex>}
        </chakra.section>
      </DrawerContent>
    </Drawer>
  );
};

export default Sheet;
