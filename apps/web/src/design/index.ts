// The component library (openspec refactor-architecture, decisions 3 and 18). Every feature builds its views from
// these pieces instead of re-making a button, a field or a window; each one renders the app's existing classes (`btn`,
// `icon-btn`, `field`, `seg-group`, `modal`…), so the look and the e2e selectors stay the same. In layers, each one
// importing only the layers above it (checked by scripts/check-source.mjs): tokens/ (tokens.css, base.css) →
// primitives/ (one element, no application logic) → composites/ (several primitives and a behaviour) → game/ (what
// the activities share); cls.ts and hooks.ts serve them all. Their styles sit next to them (one file per piece,
// imported in the order of app/styles.ts), on the tokens of tokens/tokens.css. Features import this file only, and its exports are in the order of the layers (cls.ts, hooks.ts…, then primitives/, composites/, game/), each in the order of its path.
// Dev: `pnpm dev`, then http://localhost:23173/?kit shows every piece, light and dark.
export { useNow } from './clock';
export { cls, cssVars } from './cls';
export {
  escapeTaken,
  useCopy,
  useDismiss,
  useEscape,
  useFileDrop,
  useFullscreen,
  useKeyed,
  useMedia,
  type FileDropOptions,
} from './hooks';
export { useLongPress } from './long-press';
export { usePointerDrag, type PointerDragHandlers, type PointerDragOptions, type PointerPoint } from './pointer-drag';
export { Avatar, type AvatarProps, type AvatarSize } from './primitives/Avatar';
export { Badge, type BadgeProps, type BadgeSize, type BadgeTone } from './primitives/Badge';
export {
  Button,
  LinkButton,
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
  type LinkButtonProps,
} from './primitives/Button';
export { Checkbox, type CheckboxProps } from './primitives/Checkbox';
export { Chip, type ChipProps } from './primitives/Chip';
export { Counter, type CounterProps, type CounterTone } from './primitives/Counter';
export { Crown, type CrownProps } from './primitives/Crown';
export { CrownRating, type CrownRatingProps } from './primitives/CrownRating';
export { Divider, type DividerProps } from './primitives/Divider';
export { Dot, type DotProps } from './primitives/Dot';
export { Equalizer, type EqualizerProps } from './primitives/Equalizer';
export { FileInput, type FileInputProps } from './primitives/FileInput';
export { Glass, type GlassProps } from './primitives/Glass';
export { Icon, type IconName, type IconProps } from './primitives/Icon';
export { IconButton, type IconButtonProps } from './primitives/IconButton';
export { Meter, type MeterProps, type MeterTone } from './primitives/Meter';
export { Pressable, type PressableProps } from './primitives/Pressable';
export { QrCode, type QrCodeProps } from './primitives/QrCode';
export { Range, type RangeProps } from './primitives/Range';
export { Select, type SelectOption, type SelectProps } from './primitives/Select';
export { Stack, type StackGap, type StackProps } from './primitives/Stack';
export { Switch, type SwitchProps } from './primitives/Switch';
export { TextInput, type TextInputProps } from './primitives/TextInput';
export { Thumb, type ThumbProps } from './primitives/Thumb';
export { Timestamp, type TimestampProps } from './primitives/Timestamp';
export { VisuallyHidden } from './primitives/VisuallyHidden';
export { VolumeGauge, type VolumeGaugeProps } from './primitives/VolumeGauge';
export {
  AppFrame,
  type AppFrameAction,
  type AppFrameProps,
  type FrameLayout,
  type FrameWidth,
} from './composites/AppFrame';
export { Breadcrumb, type BreadcrumbProps } from './composites/Breadcrumb';
export { Choice, type ChoiceProps } from './composites/Choice';
export { ColorPicker, type ColorPickerProps } from './composites/ColorPicker';
export { ConfirmDialog, type ConfirmDialogProps } from './composites/ConfirmDialog';
export { ContextMenu, type ContextMenuProps } from './composites/ContextMenu';
export { Countdown, type CountdownProps } from './composites/Countdown';
export { Drawer, DrawerBody, DrawerHeading, type DrawerProps } from './composites/Drawer';
export { DropZone, type DropZoneProps } from './composites/DropZone';
export { Elapsed, type ElapsedProps } from './composites/Elapsed';
export { EmptyState, type EmptyStateProps } from './composites/EmptyState';
export { Field, type FieldProps } from './composites/Field';
export { Floating, type FloatingProps } from './composites/Floating';
export { GlassToneButton, GlassToneProvider, type GlassTone, type GlassToneButtonProps } from './composites/GlassTone';
export { HoverTip } from './composites/HoverTip';
export { ImageGrid, type ImageGridItem, type ImageGridProps } from './composites/ImageGrid';
export { InlineEdit, type InlineEditProps } from './composites/InlineEdit';
export { InputGroup, type InputGroupProps } from './composites/InputGroup';
export { Lightbox, type LightboxProps } from './composites/Lightbox';
export { List, ListRow, type ListProps, type ListRowProps } from './composites/List';
export { LoadingState, type LoadingStateProps } from './composites/LoadingState';
export { Marquee, type MarqueeProps } from './composites/Marquee';
export { FloatingMenu, Menu, MenuItem, MenuSection, type FloatingMenuProps, type MenuProps } from './composites/Menu';
export { MenuButton, type MenuButtonProps } from './composites/MenuButton';
export { MenuSub, type MenuSubProps } from './composites/MenuSub';
export { MiniPlayer, type MiniPlayerProps } from './composites/MiniPlayer';
export { Modal, ModalButtons, type ModalProps, type ModalSize } from './composites/Modal';
export { Note, type NoteProps, type NoteTone } from './composites/Note';
export { NumberStepper, type NumberStepperProps } from './composites/NumberStepper';
export { PageCard, type PageCardProps } from './composites/PageCard';
export { Panel, PanelHead, type PanelHeadProps, type PanelProps, type PanelTone } from './composites/Panel';
export { Popover, type PopoverProps } from './composites/Popover';
export { Reader, type ReaderProps } from './composites/Reader';
export { RenameDialog, type RenameDialogProps } from './composites/RenameDialog';
export { RichInput, type RichInputHandle, type RichInputProps, type RichPicture } from './composites/RichInput';
export { RichSelect, type RichOption, type RichSelectProps } from './composites/RichSelect';
export { CustomEmoji, RichText, type RichTextProps } from './composites/RichText';
export { ScrollArea, revealIn, type RevealAlign, type ScrollAreaProps } from './composites/ScrollArea';
export { SearchField, type SearchFieldProps, type SearchShortcut } from './composites/SearchField';
export { Segmented, type SegmentedOption, type SegmentedProps } from './composites/Segmented';
export { Slider, type SliderProps } from './composites/Slider';
export { SortHandle, moveItem, useSortable, type SortableOptions, type SortHandleProps } from './composites/Sortable';
export {
  SuggestList,
  useSuggestList,
  type SuggestListProps,
  type SuggestListState,
  type SuggestShown,
} from './composites/SuggestList';
export { Swatches, type SwatchesProps } from './composites/Swatches';
export { Tabs, type TabItem, type TabsProps } from './composites/Tabs';
export { Tilt, type TiltProps } from './composites/Tilt';
export { Timer, type TimerProps } from './composites/Timer';
export { Toast, Toaster, type ToastItem, type ToastProps, type ToasterProps } from './composites/Toast';
export { Toolbar, type ToolbarProps } from './composites/Toolbar';
export { UnitInput, type UnitInputProps } from './composites/UnitInput';
export { Who } from './composites/Who';
export { toolbarRows } from './composites/toolbar-rows';
export { Announce, type AnnounceProps } from './game/Announce';
export { Felt, type FeltProps } from './game/Felt';
export { HostNext, type HostNextProps } from './game/HostNext';
export { PlayerName, type PlayerNameProps } from './game/PlayerName';
export { PlayerRow, type PlayerRowProps } from './game/PlayerRow';
export { Presence, type PresenceInfo, type PresenceProps } from './game/Presence';
export {
  ResultsPanel,
  ResultSteps,
  ScoreRow,
  type ResultsPanelProps,
  type ResultStep,
  type ScoreRowProps,
} from './game/ResultsPanel';
export { RulesModal, RulesSection, type RulesModalProps } from './game/RulesModal';
export { StageActions, StageWord } from './game/StageControls';
export { StageHead, type StageHeadProps, type StageHeadVariant } from './game/StageHead';
export { StageLayout, type StageLayoutProps } from './game/StageLayout';
