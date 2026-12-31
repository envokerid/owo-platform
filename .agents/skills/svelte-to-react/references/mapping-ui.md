<!-- SPDX-License-Identifier: EPL-2.0 -->

# Where every component of packages/ui goes

277 components: 76 shared, 41 merged, 27 primitive, 42 drop, 4 native, 7 app, 80 icon. `scripts/where.mjs` and the build read these tables, so a change here changes both. Change a row only when the code proves it wrong, and say so in your report.

| Kind | Meaning | Write a file? |
| --- | --- | --- |
| primitive | use the shadcn component directly, with the props of the last column | no |
| shared | a composition of its own | yes |
| merged | the named file covers it too | no, extend the named file |
| app | part of the app frame | yes |
| icon | an svg icon | yes, by script |
| hook | becomes a hook | yes |
| native | plain HTML and Tailwind | no |
| drop | nothing uses it. Evidence: no import and no tag in `packages`, `plugins`, `services`, `models`, `dev/prod` or `desktop` | no |

"Users" counts the files that import the Svelte component, counted on 2026-12-31. "Package" is the work package of step 2.

## Media

Base: `packages/ui/src/components`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `WorkspaceAvatar.svelte` | shared | `components/shared/workspace-avatar.tsx#WorkspaceAvatar` | avatar | 2 | 1 | logic stays in workspace.ts |
| `Blurhash.svelte` | shared | `components/shared/blurhash.tsx#Blurhash` | - | 1 | 1 | canvas |
| `Image.svelte` | shared | `components/shared/image.tsx#Image` | skeleton | 2 | 1 | native img with loading state |
| `Video.svelte` | shared | `components/shared/video.tsx#Video` | - | 2 | 1 | plyr; destroy it in the cleanup |
| `EmbeddedPDF.svelte` | shared | `components/shared/embedded-pdf.tsx#EmbeddedPdf` | - | 4 | 1 | logic stays in file-embed-utils.ts |
| `EmbeddedHTML.svelte` | merged | `components/shared/embedded-pdf.tsx#EmbeddedPdf` | - | 1 | 1 | kind html |
| `Html.svelte` | shared | `components/shared/html.tsx#Html` | - | 7 | 1 | the only place in components/shared that may set inner HTML; dompurify |

## Buttons, labels and small marks

Base: `packages/ui/src/components`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `Button.svelte` | primitive | `components/ui/button.tsx#Button` | button | 447 | 2 | kind regular → outline (default), primary → default, secondary, positive → success, negative and dangerous → destructive (the slightly lighter red of dangerous is given up), ghost and link → ghost, no-border, link-bordered and list → outline. The blue variant link is for text links. size inline → 2xs, x-small → xs, small → sm, medium → default, large → lg, x-large → xl. pressed and selected → aria-pressed. iconRight → an icon after the label. showTooltip → Hint around it. focusIndex, resetIconSize, shape, padding → drop |
| `ButtonBase.svelte` | primitive | `components/ui/button.tsx#Button` | button | 14 | 2 | only used through its wrappers; size large → 2xl, medium → xl, small → default, extra-small → xs, min → 2xs. tertiary → ghost |
| `ModernButton.svelte` | primitive | `components/ui/button.tsx#Button` | button | 45 | 2 | sizes as in ButtonBase |
| `ButtonIcon.svelte` | shared | `components/shared/icon-button.tsx#IconButton` | button, tooltip | 99 | 2 | an icon-only button always has a name: label is required and is also the tooltip |
| `ActionIcon.svelte` | merged | `components/shared/icon-button.tsx#IconButton` | - | 30 | 2 | variant ghost, size icon-2xs; action → onClick, keys → keys |
| `CircleButton.svelte` | merged | `components/shared/icon-button.tsx#IconButton` | - | 8 | 2 | add className='rounded-full'; ghost and primary → variant |
| `HeaderButton.svelte` | shared | `components/shared/header-button.tsx#HeaderButton` | button-group, dropdown-menu | 5 | 2 | main action and menu of further actions; permission checks stay with the caller |
| `ButtonWithDropdown.svelte` | shared | `components/shared/split-button.tsx#SplitButton` | button-group, dropdown-menu | 5 | 2 | dropdownItems → items |
| `SplitButton.svelte` | merged | `components/shared/split-button.tsx#SplitButton` | - | 4 | 2 | secondAction without items is a second button in the group |
| `ButtonGroup.svelte` | primitive | `components/ui/toggle-group.tsx#ToggleGroup` | toggle-group | 1 | 2 | items → ToggleGroupItem; with action buttons use button-group |
| `ButtonMenu.svelte` | shared | `components/shared/button-menu.tsx#ButtonMenu` | button, dropdown-menu | 14 | 2 | a button that shows the selected item and opens the choices |
| `StatusBarButton.svelte` | primitive | `components/ui/button.tsx#Button` | button | 4 | 2 | variant ghost, size xs, aria-pressed |
| `ToggleButton.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `Chip.svelte` | primitive | `components/ui/badge.tsx#Badge` | badge | 3 | 2 | variant outline; isRemovable → an IconButton inside |
| `StateTag.svelte` | primitive | `components/ui/badge.tsx#Badge` | badge | 9 | 2 | type → variant: positive → success, negative → destructive, regular → outline, primary → default, ghost → ghost |
| `StatusBadge.svelte` | merged | `components/shared/status-message.tsx#StatusMessage` | - | 1 | 2 | compact |
| `Status.svelte` | shared | `components/shared/status-message.tsx#StatusMessage` | alert | 19 | 2 | shows a platform Status with its severity |
| `Hotkey.svelte` | primitive | `components/ui/kbd.tsx#Kbd` | kbd | 2 | 2 | KeyShift, KeyOption and KeyCommand become the characters ⇧ ⌥ ⌘ |
| `HotkeyGroup.svelte` | primitive | `components/ui/kbd.tsx#KbdGroup` | kbd | 1 | 2 |  |
| `BooleanIcon.svelte` | shared | `components/shared/boolean-icon.tsx#BooleanIcon` | - | 3 | 2 | an icon with a translated name for true, false and unknown |
| `TooltipInstance.svelte` | shared | `components/shared/hint.tsx#Hint` | tooltip | 5 | 2 | replaces use:tooltip with a label: <Hint label={…}><Button/></Hint>. With a component → hover-card. The global instance is gone |
| `LinkWrapper.svelte` | shared | `components/shared/linkified-text.tsx#LinkifiedText` | - | 2 | 2 | finds links in a text with autolinker |
| `Link.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `Like.svelte` | drop | - | - | 0 | - | no import and no use in any package |

## Text, numbers and switches

Base: `packages/ui/src/components`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `EditBox.svelte` | shared | `components/shared/text-field.tsx#TextField` | input, textarea, field | 147 | 3 | format text-multiline → multiline. kind editbox → plain, default → outline, ghost → ghost, large-style → size lg. on:value and bind:value → value and onValueChange |
| `ModernEditbox.svelte` | merged | `components/shared/text-field.tsx#TextField` | - | 22 | 3 | label inside the box → label above; error → error |
| `StylishEdit.svelte` | merged | `components/shared/text-field.tsx#TextField` | - | 4 | 3 |  |
| `TextArea.svelte` | merged | `components/shared/text-field.tsx#TextField` | - | 6 | 3 | multiline |
| `TextAreaEditor.svelte` | shared | `components/shared/text-area-editor.tsx#TextAreaEditor` | textarea, button | 1 | 3 | a text with submit and cancel |
| `PlainTextEditor.svelte` | merged | `components/shared/text-field.tsx#TextField` | - | 2 | 3 | multiline, kind plain |
| `EditWithIcon.svelte` | shared | `components/shared/search-field.tsx#SearchField` | input-group | 25 | 3 | leading icon, clear button, loading |
| `SearchEdit.svelte` | merged | `components/shared/search-field.tsx#SearchField` | - | 13 | 3 |  |
| `SearchInput.svelte` | merged | `components/shared/search-field.tsx#SearchField` | - | 21 | 3 | collapsed → collapsible; delay → debounce |
| `SearchInputAdvanced.svelte` | shared | `components/shared/search-field-advanced.tsx#SearchFieldAdvanced` | input-group, dropdown-menu | 1 | 3 | with a scope; logic stays in SearchInputAdvanced.encoder.ts |
| `SearchPicker.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `NumberInput.svelte` | shared | `components/shared/number-field.tsx#NumberField` | number-field | 4 | 3 | add ui/number-field.tsx on Base UI NumberField in the style of ui/input-group; minValue, maxValue → min, max |
| `CodeForm.svelte` | shared | `components/shared/code-form.tsx#CodeForm` | input-otp | 2 | 3 | fields → one input-otp with groups |
| `CodeInput.svelte` | primitive | `components/ui/input-otp.tsx#InputOTPSlot` | input-otp | 2 | 3 |  |
| `CheckBox.svelte` | primitive | `components/ui/checkbox.tsx#Checkbox` | checkbox | 37 | 3 | bind:checked → checked and onCheckedChange. symbol minus → indeterminate. circle → className='rounded-full' |
| `ModernCheckbox.svelte` | shared | `components/shared/checkbox-field.tsx#CheckboxField` | checkbox, field | 2 | 3 | a checkbox with its label |
| `Toggle.svelte` | primitive | `components/ui/switch.tsx#Switch` | switch | 55 | 3 | on → checked, on:change → onCheckedChange |
| `ModernToggle.svelte` | shared | `components/shared/switch-field.tsx#SwitchField` | switch, field | 8 | 3 | a switch with label and description |
| `ToggleWithLabel.svelte` | merged | `components/shared/switch-field.tsx#SwitchField` | - | 9 | 3 |  |
| `MiniToggle.svelte` | merged | `components/shared/switch-field.tsx#SwitchField` | - | 5 | 3 | size sm |
| `RadioButton.svelte` | primitive | `components/ui/radio-group.tsx#RadioGroupItem` | radio-group | 6 | 3 | with Label from ui/label |
| `ModernRadioButton.svelte` | primitive | `components/ui/radio-group.tsx#RadioGroupItem` | radio-group | 1 | 3 | with Label from ui/label |
| `RadioGroup.svelte` | shared | `components/shared/radio-field.tsx#RadioField` | radio-group, field | 2 | 3 | items with labels; action of an item → onValueChange |

## Choices and menus

Base: `packages/ui/src/components`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `SelectPopup.svelte` | shared | `components/shared/select-popup.tsx#SelectPopup` | command | 50 | 4 | list to choose one value, with search and groups. FocusHandler, embedded, showShadow → drop |
| `DropdownLabels.svelte` | shared | `components/shared/select-field.tsx#SelectField` | button, popover, command | 39 | 4 | one select for all dropdowns. Items: label here → text. selected → value, on:selected → onValueChange, multiselect → multiple, enableSearch → searchable, showDropdownIcon → chevron |
| `DropdownLabelsIntl.svelte` | merged | `components/shared/select-field.tsx#SelectField` | - | 51 | 4 | an item has label (IntlString) or text, as in SelectPopup. autoSelect and shouldUpdateUndefined are dropped, see patterns.md, reactive statements |
| `Dropdown.svelte` | merged | `components/shared/select-field.tsx#SelectField` | - | 10 | 4 | items with icon |
| `DropdownRecord.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `DropdownLabelsPopup.svelte` | merged | `components/shared/select-popup.tsx#SelectPopup` | - | 6 | 4 | opened with showPopup from logic |
| `DropdownLabelsPopupIntl.svelte` | merged | `components/shared/select-popup.tsx#SelectPopup` | - | 8 | 4 | opened with showPopup from logic |
| `DropdownPopup.svelte` | merged | `components/shared/select-popup.tsx#SelectPopup` | - | 1 | 4 |  |
| `DropdownRecordPopup.svelte` | drop | - | - | 1 | - | only used by DropdownRecord, which is unused |
| `ModernPopup.svelte` | merged | `components/shared/select-popup.tsx#SelectPopup` | - | 9 | 4 | menu of actions → dropdown-menu |
| `ColorPopup.svelte` | merged | `components/shared/select-popup.tsx#SelectPopup` | - | 2 | 4 | the colour is the icon of the item |
| `Menu.svelte` | shared | `components/shared/action-menu.tsx#ActionMenu` | dropdown-menu | 32 | 4 | a list of Action objects, opened with showPopup at the pointer; submenus and shortcuts |
| `Submenu.svelte` | merged | `components/shared/action-menu.tsx#ActionMenu` | - | 7 | 4 | DropdownMenuSub |
| `NestedMenu.svelte` | merged | `components/shared/nested-select.tsx#NestedSelect` | - | 1 | 4 |  |
| `NestedDropdown.svelte` | shared | `components/shared/nested-select.tsx#NestedSelect` | button, dropdown-menu | 4 | 4 | choose from a tree |
| `NestedSelectPopup.svelte` | shared | `components/shared/nested-select-popup.tsx#NestedSelectPopup` | command, collapsible | 1 | 4 | choose several from a tree |
| `PopupMenu.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `ListView.svelte` | primitive | `components/ui/command.tsx#Command` | command | 24 | 4 | rows → CommandItem, category slot → CommandGroup heading. selection, list.select and arrow keys come with Command. Long lists: see patterns.md, long lists |
| `ListViewItem.svelte` | primitive | `components/ui/command.tsx#CommandItem` | command | 1 | 4 |  |
| `MouseSpeedTracker.svelte` | drop | - | - | 1 | - | only kept the pointer from changing the row while a menu scrolled; Command and DropdownMenu do that |
| `FilterButton.svelte` | shared | `components/shared/filter-button.tsx#FilterButton` | button, dropdown-menu | 1 | 4 | categories with submenus of options |
| `FilterCategoryPopup.svelte` | merged | `components/shared/filter-button.tsx#FilterButton` | - | 1 | 4 |  |
| `FilterOptionPopup.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `SelectBox.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `TimeZonesPopup.svelte` | shared | `components/shared/time-zones-popup.tsx#TimeZonesPopup` | command | 3 | 4 | timezones with search; logic for offsets to lib/time-zones.ts |
| `LanguageSelector.svelte` | shared | `components/shared/language-selector.tsx#LanguageSelector` | button, popover, command | 1 | 4 | logic stays in language-options.ts |
| `FocusHandler.svelte` | native | - | - | 47 | 4 | Tab order, roving focus and focus trap come from the browser and Base UI. Remove createFocusManager, focusIndex and registerFocus |

## Popups, dialogs and messages

Base: `packages/ui/src/components`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `Popup.svelte` | app | `app/popup-host.tsx#PopupHost` | dialog, popover | 9 | 5 | in the foundation; this package adds dock, fullsize, movable and the full screen instance |
| `PopupInstance.svelte` | merged | `app/popup-host.tsx#PopupHost` | - | 1 | 5 |  |
| `Dock.svelte` | app | `app/popup-dock.tsx#PopupDock` | - | 1 | 5 | shows the docked popup beside the page; dockStore |
| `Dialog.svelte` | shared | `components/shared/dialog-layout.tsx#DialogLayout` | dialog | 5 | 5 | frame for the content of a popup: title, utils, body, footer. maximize → full screen |
| `ModernDialog.svelte` | merged | `components/shared/form-dialog.tsx#FormDialog` | - | 6 | 5 |  |
| `Modal.svelte` | shared | `components/shared/form-dialog.tsx#FormDialog` | dialog, button | 33 | 5 | title, scrolling body, submit and cancel. okAction → onSubmit; type aside → sheet |
| `NotificationToast.svelte` | shared | `components/shared/notification-toast.tsx#NotificationToast` | toast | 13 | 5 | severity → type |
| `notifications/Notification.svelte` | merged | `app/notifications.tsx#Notifications` | - | 1 | 5 |  |
| `notifications/Notifications.svelte` | app | `app/notifications.tsx#Notifications` | toast | 2 | 5 | shows notificationsStore as toasts; addNotification in logic keeps working |
| `RootStatusComponent.svelte` | shared | `components/shared/root-status.tsx#RootStatus` | progress, button | 1 | 5 | progress of a long task in the status bar |
| `wizard/ModernWizardDialog.svelte` | shared | `components/shared/wizard-dialog.tsx#WizardDialog` | dialog, button | 2 | 5 | steps with next, back and submit |
| `wizard/ModernWizardBar.svelte` | merged | `components/shared/wizard-dialog.tsx#WizardDialog` | - | 1 | 5 |  |
| `wizard/Wizard.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `wizard/WizardStep.svelte` | drop | - | - | 1 | - | only used by Wizard, which is unused |
| `StepsDialog.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `Label.svelte` | shared | `components/shared/intl-label.tsx#IntlLabel` | - | 798 | 5 | in the foundation. In attributes (placeholder, aria-label, title): useTranslate |
| `Icon.svelte` | shared | `components/shared/icon.tsx#Icon` | - | 311 | 5 | in the foundation. Only for icons given as data; otherwise use the component from components/icons |
| `Component.svelte` | shared | `components/shared/component.tsx#Component` | - | 185 | 5 | in the foundation. appLoading → fallback; events → callback props in props |
| `ErrorPresenter.svelte` | shared | `components/shared/error-message.tsx#ErrorMessage` | alert, dialog | 3 | 5 | short text, details on click |
| `ErrorPopup.svelte` | merged | `components/shared/error-message.tsx#ErrorMessage` | - | 1 | 5 |  |
| `internal/ErrorComponent.svelte` | merged | `components/shared/error-boundary.tsx#ErrorBoundary` | - | 1 | 5 | in the foundation |

## Layout and navigation

Base: `packages/ui/src/components`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `Header.svelte` | shared | `components/shared/page-header.tsx#PageHeader` | - | 65 | 6 | slots → named props: title, description, search, actions, extra. Adaptive rows with container queries instead of measuring |
| `Breadcrumb.svelte` | merged | `components/shared/breadcrumbs.tsx#Breadcrumbs` | - | 45 | 6 | one item |
| `Breadcrumbs.svelte` | shared | `components/shared/breadcrumbs.tsx#Breadcrumbs` | breadcrumb | 13 | 6 | items as before |
| `NavItem.svelte` | shared | `components/shared/nav-item.tsx#NavItem` | collapsible | 22 | 6 | an entry of the navigation tree, with children, counter and actions |
| `NavGroup.svelte` | shared | `components/shared/nav-group.tsx#NavGroup` | collapsible | 10 | 6 | a group of the navigation tree; collapsed state with getTreeCollapsed |
| `Separator.svelte` | shared | `components/shared/resizable-panes.tsx#ResizablePanes` | resizable | 29 | 6 | the panes and their handles together; saved sizes from resize.ts and panel separators |
| `Scroller.svelte` | shared | `components/shared/scroller.tsx#Scroller` | scroll-area | 178 | 6 | fade at the edges, sticky headers, scroll buttons. Most uses need only ui/scroll-area |
| `ScrollerBar.svelte` | primitive | `components/ui/scroll-area.tsx#ScrollBar` | scroll-area | 7 | 6 | orientation horizontal |
| `ScrollBox.svelte` | primitive | `components/ui/scroll-area.tsx#ScrollArea` | scroll-area | 4 | 6 |  |
| `Section.svelte` | shared | `components/shared/section.tsx#Section` | - | 15 | 6 | title with icon, content |
| `SectionEmpty.svelte` | primitive | `components/ui/empty.tsx#Empty` | empty | 0 | 6 | unused, but the empty state of lists is ui/empty |
| `Grid.svelte` | native | - | - | 25 | 6 | <div className='grid grid-cols-2 gap-4'> |
| `Row.svelte` | native | - | - | 2 | 6 | <div className='col-span-full'> |
| `Tabs.svelte` | shared | `components/shared/model-tabs.tsx#ModelTabs` | tabs | 2 | 6 | tabs whose content is a component by id |
| `TabsControl.svelte` | primitive | `components/ui/tabs.tsx#Tabs` | tabs | 1 | 6 |  |
| `TabList.svelte` | shared | `components/shared/tab-list.tsx#TabList` | toggle-group | 7 | 6 | one or several selected items; small width → select |
| `ModernTab.svelte` | shared | `components/shared/document-tab.tsx#DocumentTab` | - | 4 | 6 | a tab that can be closed and pinned |
| `Switcher.svelte` | primitive | `components/ui/toggle-group.tsx#ToggleGroup` | toggle-group | 8 | 6 | type single |
| `SwitcherBase.svelte` | primitive | `components/ui/toggle-group.tsx#ToggleGroupItem` | toggle-group | 1 | 6 |  |
| `ModeSelector.svelte` | shared | `components/shared/mode-selector.tsx#ModeSelector` | tabs | 8 | 6 | modes of a page |
| `AccordionItem.svelte` | primitive | `components/ui/accordion.tsx#AccordionItem` | accordion | 3 | 6 | counter and actions beside the trigger, not inside it |
| `Expandable.svelte` | shared | `components/shared/expandable.tsx#Expandable` | collapsible | 11 | 6 | title, tools and content |
| `ExpandCollapse.svelte` | primitive | `components/ui/collapsible.tsx#CollapsibleContent` | collapsible | 8 | 6 |  |
| `Fold.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `Chevron.svelte` | native | - | - | 9 | 6 | IconChevronDown with className 'transition-transform data-open:rotate-180' in the trigger |
| `ShowMore.svelte` | shared | `components/shared/show-more.tsx#ShowMore` | button | 12 | 6 | shortens tall content; useElementSize |
| `Lazy.svelte` | shared | `components/shared/lazy.tsx#Lazy` | skeleton | 10 | 6 | renders when it becomes visible; logic stays in lazy.ts |
| `Panel.svelte` | shared | `components/shared/side-panel.tsx#SidePanel` | resizable, sheet | 7 | 6 | header, body and aside of an opened document |
| `PanelInstance.svelte` | app | `app/panel-host.tsx#PanelHost` | - | 2 | 6 | shows the document of panelstore; logic stays in panelup.ts |
| `HighlightedText.svelte` | shared | `components/shared/highlighted-text.tsx#HighlightedText` | - | 2 | 6 | logic stays in search.ts |

## Dates and times

Base: `packages/ui/src/components`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `calendar/DatePresenter.svelte` | shared | `components/shared/date-field.tsx#DateField` | button, popover, calendar | 22 | 7 | shows and edits a date; the other presenters use it |
| `calendar/DateRangePresenter.svelte` | shared | `components/shared/date-range-field.tsx#DateRangeField` | button, popover, calendar | 17 | 7 |  |
| `calendar/DateTimePresenter.svelte` | merged | `components/shared/date-field.tsx#DateField` | - | 1 | 7 | withTime |
| `calendar/DateTimeRangePresenter.svelte` | merged | `components/shared/date-range-field.tsx#DateRangeField` | - | 2 | 7 | withTime |
| `calendar/DueDatePresenter.svelte` | shared | `components/shared/due-date-field.tsx#DueDateField` | button, popover, calendar | 7 | 7 | colour and text for overdue |
| `calendar/DueDatePopup.svelte` | merged | `components/shared/due-date-field.tsx#DueDateField` | - | 1 | 7 |  |
| `calendar/DatePopup.svelte` | shared | `components/shared/date-popup.tsx#DatePopup` | calendar, input | 6 | 7 | opened with showPopup from logic; result { value } |
| `calendar/SimpleDatePopup.svelte` | merged | `components/shared/date-popup.tsx#DatePopup` | - | 4 | 7 | without time and shifts |
| `calendar/RangeDatePopup.svelte` | shared | `components/shared/date-range-popup.tsx#DateRangePopup` | calendar | 2 | 7 | start and end |
| `calendar/DateRangePopup.svelte` | shared | `components/shared/shift-date-popup.tsx#ShiftDatePopup` | calendar, button | 1 | 7 | month with quick shifts |
| `calendar/Shifts.svelte` | merged | `components/shared/shift-date-popup.tsx#ShiftDatePopup` | - | 2 | 7 |  |
| `calendar/DateInputBox.svelte` | shared | `components/shared/date-input.tsx#DateInput` | input | 2 | 7 | date typed in parts; parsing to lib/date-input.ts |
| `calendar/TimeInputBox.svelte` | shared | `components/shared/time-input.tsx#TimeInput` | input | 3 | 7 | hours and minutes; parsing to lib/date-input.ts |
| `calendar/Month.svelte` | primitive | `components/ui/calendar.tsx#Calendar` | calendar | 3 | 7 | mode single; language and week start from deviceOptionsStore |
| `calendar/MonthSquare.svelte` | primitive | `components/ui/calendar.tsx#Calendar` | calendar | 2 | 7 |  |
| `calendar/MonthCalendar.svelte` | shared | `components/shared/month-grid.tsx#MonthGrid` | - | 3 | 7 | large month whose day cells have their own content |
| `calendar/YearCalendar.svelte` | shared | `components/shared/year-grid.tsx#YearGrid` | - | 1 | 7 | twelve MonthGrid |
| `calendar/WeekCalendar.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `calendar/DatePicker.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `calendar/DateRangePicker.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `calendar/SimpleTimePopup.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `calendar/TimePopup.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `TimeShiftPicker.svelte` | shared | `components/shared/time-shift-field.tsx#TimeShiftField` | button, popover, calendar | 1 | 7 |  |
| `TimeShiftPopup.svelte` | merged | `components/shared/time-shift-field.tsx#TimeShiftField` | - | 1 | 7 |  |
| `TimeShiftPresenter.svelte` | shared | `components/shared/time-shift.tsx#TimeShift` | - | 6 | 7 | a duration as text; logic to lib/time-text.ts |
| `TimeSince.svelte` | shared | `components/shared/time-since.tsx#TimeSince` | tooltip | 12 | 7 | relative time from ticker; logic to lib/time-text.ts |
| `TimeLeft.svelte` | shared | `components/shared/time-left.tsx#TimeLeft` | - | 4 | 7 | countdown; onTimeout |

## App shell, loading and progress

Base: `packages/ui/src/components`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `internal/Root.svelte` | app | `app/app.tsx#App` | - | 0 | 8 | in the foundation without the status bar; this package adds app/status-bar.tsx |
| `internal/RootBarExtension.svelte` | merged | `app/status-bar.tsx#StatusBar` | - | 1 | 8 | extensions from rootBarExtensions |
| `internal/Settings.svelte` | merged | `app/settings-menu.tsx#SettingsMenu` | - | 1 | 8 |  |
| `internal/SettingsPopup.svelte` | app | `app/settings-menu.tsx#SettingsMenu` | popover, radio-group | 1 | 8 | theme, font size, emoji, language, first day of the week; writes through lib/theme.ts |
| `internal/ThemeButton.svelte` | merged | `app/settings-menu.tsx#SettingsMenu` | - | 1 | 8 |  |
| `internal/Clock.svelte` | app | `app/clock.tsx#Clock` | popover | 1 | 8 | time in the status bar |
| `internal/ClockPopup.svelte` | merged | `app/clock.tsx#Clock` | - | 1 | 8 |  |
| `internal/ClockFace.svelte` | shared | `components/shared/clock-face.tsx#ClockFace` | - | 1 | 8 | analog clock of one time zone |
| `AppLoading.svelte` | shared | `components/shared/app-loading.tsx#AppLoading` | spinner | 2 | 8 | full page |
| `Loading.svelte` | shared | `components/shared/loading.tsx#Loading` | spinner | 121 | 8 | role status and a translated name |
| `Spinner.svelte` | primitive | `components/ui/spinner.tsx#Spinner` | spinner | 38 | 8 |  |
| `Progress.svelte` | shared | `components/shared/progress-bar.tsx#ProgressBar` | progress, slider | 5 | 8 | editable → slider |
| `ProgressCircle.svelte` | shared | `components/shared/progress-circle.tsx#ProgressCircle` | - | 9 | 8 | svg ring |
| `MultiProgress.svelte` | merged | `components/shared/bar-dashboard.tsx#BarDashboard` | - | 1 | 8 |  |
| `BarDashboard.svelte` | shared | `components/shared/bar-dashboard.tsx#BarDashboard` | - | 1 | 8 | stacked bar with legend |
| `Timeline.svelte` | drop | - | - | 0 | - | no import and no use in any package |

## Icons

Package 1 converts all of them with `scripts/convert-icons.mjs` before the other packages start.

Base: `packages/ui/src/components`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `calendar/icons/DPCalendar.svelte` | icon | `components/icons/icon-dp-calendar.tsx#IconDPCalendar` | - | 4 | 1 | convert-icons.mjs |
| `calendar/icons/DPCalendarOver.svelte` | icon | `components/icons/icon-dp-calendar-over.tsx#IconDPCalendarOver` | - | 3 | 1 | convert-icons.mjs |
| `calendar/icons/DPClock.svelte` | drop | - | - | 0 | - | no import in any package |
| `calendar/icons/DPClockBold.svelte` | drop | - | - | 0 | - | no import in any package |
| `calendar/icons/DPEnd.svelte` | drop | - | - | 0 | - | no import in any package |
| `calendar/icons/DPSetCalendar.svelte` | drop | - | - | 0 | - | no import in any package |
| `calendar/icons/DPStart.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/Activity.svelte` | icon | `components/icons/icon-activity.tsx#IconActivity` | - | 1 | 1 | convert-icons.mjs |
| `icons/ActivityEdit.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/Add.svelte` | icon | `components/icons/icon-add.tsx#IconAdd` | - | 128 | 1 | convert-icons.mjs |
| `icons/ArrowLeft.svelte` | icon | `components/icons/icon-arrow-left.tsx#IconArrowLeft` | - | 11 | 1 | convert-icons.mjs |
| `icons/ArrowRight.svelte` | icon | `components/icons/icon-arrow-right.tsx#IconArrowRight` | - | 16 | 1 | convert-icons.mjs |
| `icons/Attachment.svelte` | icon | `components/icons/icon-attachment.tsx#IconAttachment` | - | 14 | 1 | convert-icons.mjs |
| `icons/Back.svelte` | icon | `components/icons/icon-back.tsx#IconBack` | - | 6 | 1 | convert-icons.mjs |
| `icons/BlueCheck.svelte` | icon | `components/icons/icon-blue-check.tsx#IconBlueCheck` | - | 2 | 1 | convert-icons.mjs |
| `icons/Calendar.svelte` | icon | `components/icons/icon-calendar.tsx#IconCalendar` | - | 3 | 1 | convert-icons.mjs |
| `icons/Check.svelte` | icon | `components/icons/icon-check.tsx#IconCheck` | - | 37 | 1 | convert-icons.mjs |
| `icons/CheckAll.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/CheckCircle.svelte` | icon | `components/icons/icon-check-circle.tsx#IconCheckCircle` | - | 2 | 1 | convert-icons.mjs |
| `icons/Checkmark.svelte` | icon | `components/icons/icon-checkmark.tsx#IconCheckmark` | - | 4 | 1 | convert-icons.mjs |
| `icons/ChevronDown.svelte` | icon | `components/icons/icon-chevron-down.tsx#IconChevronDown` | - | 5 | 1 | convert-icons.mjs |
| `icons/ChevronLeft.svelte` | icon | `components/icons/icon-chevron-left.tsx#IconChevronLeft` | - | 4 | 1 | convert-icons.mjs |
| `icons/ChevronRight.svelte` | icon | `components/icons/icon-chevron-right.tsx#IconChevronRight` | - | 9 | 1 | convert-icons.mjs |
| `icons/CircleAdd.svelte` | icon | `components/icons/icon-circle-add.tsx#IconCircleAdd` | - | 1 | 1 | convert-icons.mjs |
| `icons/Circles.svelte` | icon | `components/icons/icon-circles.tsx#IconCircles` | - | 4 | 1 | convert-icons.mjs |
| `icons/Close.svelte` | icon | `components/icons/icon-close.tsx#IconClose` | - | 72 | 1 | convert-icons.mjs |
| `icons/ColStar.svelte` | icon | `components/icons/icon-col-star.tsx#IconColStar` | - | 1 | 1 | convert-icons.mjs |
| `icons/CollapseArrow.svelte` | icon | `components/icons/icon-collapse-arrow.tsx#IconCollapseArrow` | - | 3 | 1 | convert-icons.mjs |
| `icons/Copy.svelte` | icon | `components/icons/icon-copy.tsx#IconCopy` | - | 8 | 1 | convert-icons.mjs |
| `icons/Delete.svelte` | icon | `components/icons/icon-delete.tsx#IconDelete` | - | 44 | 1 | convert-icons.mjs |
| `icons/Description.svelte` | icon | `components/icons/icon-description.tsx#IconDescription` | - | 4 | 1 | convert-icons.mjs |
| `icons/Details.svelte` | icon | `components/icons/icon-details.tsx#IconDetails` | - | 3 | 1 | convert-icons.mjs |
| `icons/DetailsFilled.svelte` | icon | `components/icons/icon-details-filled.tsx#IconDetailsFilled` | - | 2 | 1 | convert-icons.mjs |
| `icons/Down.svelte` | icon | `components/icons/icon-down.tsx#IconDown` | - | 2 | 1 | convert-icons.mjs |
| `icons/DownOutline.svelte` | icon | `components/icons/icon-down-outline.tsx#IconDownOutline` | - | 11 | 1 | convert-icons.mjs |
| `icons/Dropdown.svelte` | icon | `components/icons/icon-dropdown.tsx#IconDropdown` | - | 9 | 1 | convert-icons.mjs |
| `icons/DropdownDown.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/DropdownRight.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/Edit.svelte` | icon | `components/icons/icon-edit.tsx#IconEdit` | - | 35 | 1 | convert-icons.mjs |
| `icons/Error.svelte` | icon | `components/icons/icon-error.tsx#IconError` | - | 9 | 1 | convert-icons.mjs |
| `icons/Expand.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/File.svelte` | icon | `components/icons/icon-file.tsx#IconFile` | - | 2 | 1 | convert-icons.mjs |
| `icons/Filter.svelte` | icon | `components/icons/icon-filter.tsx#IconFilter` | - | 3 | 1 | convert-icons.mjs |
| `icons/Folder.svelte` | icon | `components/icons/icon-folder.tsx#IconFolder` | - | 5 | 1 | convert-icons.mjs |
| `icons/FolderCollapsed.svelte` | icon | `components/icons/icon-folder-collapsed.tsx#IconFolderCollapsed` | - | 2 | 1 | convert-icons.mjs |
| `icons/FolderExpanded.svelte` | icon | `components/icons/icon-folder-expanded.tsx#IconFolderExpanded` | - | 2 | 1 | convert-icons.mjs |
| `icons/Forward.svelte` | icon | `components/icons/icon-forward.tsx#IconForward` | - | 5 | 1 | convert-icons.mjs |
| `icons/HalfUpDown.svelte` | icon | `components/icons/icon-half-up-down.tsx#IconHalfUpDown` | - | 1 | 1 | convert-icons.mjs |
| `icons/History.svelte` | icon | `components/icons/icon-history.tsx#IconHistory` | - | 1 | 1 | convert-icons.mjs |
| `icons/Info.svelte` | icon | `components/icons/icon-info.tsx#IconInfo` | - | 13 | 1 | convert-icons.mjs |
| `icons/JumpToEnd.svelte` | icon | `components/icons/icon-jump-to-end.tsx#IconJumpToEnd` | - | 1 | 1 | convert-icons.mjs |
| `icons/JumpToStart.svelte` | icon | `components/icons/icon-jump-to-start.tsx#IconJumpToStart` | - | 1 | 1 | convert-icons.mjs |
| `icons/KeyCommand.svelte` | drop | - | - | 1 | - | only used by Hotkey, which uses characters |
| `icons/KeyOption.svelte` | drop | - | - | 1 | - | only used by Hotkey, which uses characters |
| `icons/KeyShift.svelte` | drop | - | - | 1 | - | only used by Hotkey, which uses characters |
| `icons/Left.svelte` | icon | `components/icons/icon-left.tsx#IconLeft` | - | 1 | 1 | convert-icons.mjs |
| `icons/Like.svelte` | drop | - | - | 1 | - | only used by Like, which is unused |
| `icons/Link.svelte` | icon | `components/icons/icon-link.tsx#IconLink` | - | 3 | 1 | convert-icons.mjs |
| `icons/MaxWidth.svelte` | icon | `components/icons/icon-max-width.tsx#IconMaxWidth` | - | 2 | 1 | convert-icons.mjs |
| `icons/Maximize.svelte` | icon | `components/icons/icon-maximize.tsx#IconMaximize` | - | 7 | 1 | convert-icons.mjs |
| `icons/MenuClose.svelte` | icon | `components/icons/icon-menu-close.tsx#IconMenuClose` | - | 3 | 1 | convert-icons.mjs |
| `icons/MenuOpen.svelte` | icon | `components/icons/icon-menu-open.tsx#IconMenuOpen` | - | 3 | 1 | convert-icons.mjs |
| `icons/MinWidth.svelte` | icon | `components/icons/icon-min-width.tsx#IconMinWidth` | - | 1 | 1 | convert-icons.mjs |
| `icons/Minimize.svelte` | icon | `components/icons/icon-minimize.tsx#IconMinimize` | - | 6 | 1 | convert-icons.mjs |
| `icons/Mixin.svelte` | icon | `components/icons/icon-mixin.tsx#IconMixin` | - | 6 | 1 | convert-icons.mjs |
| `icons/MoreH.svelte` | icon | `components/icons/icon-more-h.tsx#IconMoreH` | - | 37 | 1 | convert-icons.mjs |
| `icons/MoreV.svelte` | icon | `components/icons/icon-more-v.tsx#IconMoreV` | - | 27 | 1 | convert-icons.mjs |
| `icons/MoreV2.svelte` | icon | `components/icons/icon-more-v2.tsx#IconMoreV2` | - | 6 | 1 | convert-icons.mjs |
| `icons/NavNext.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/NavPrev.svelte` | icon | `components/icons/icon-nav-prev.tsx#IconNavPrev` | - | 1 | 1 | convert-icons.mjs |
| `icons/Open.svelte` | icon | `components/icons/icon-open.tsx#IconOpen` | - | 1 | 1 | convert-icons.mjs |
| `icons/OpenedArrow.svelte` | icon | `components/icons/icon-opened-arrow.tsx#IconOpenedArrow` | - | 5 | 1 | convert-icons.mjs |
| `icons/Options.svelte` | icon | `components/icons/icon-options.tsx#IconOptions` | - | 3 | 1 | convert-icons.mjs |
| `icons/Redo.svelte` | icon | `components/icons/icon-redo.tsx#IconRedo` | - | 3 | 1 | convert-icons.mjs |
| `icons/Right.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/Scale.svelte` | icon | `components/icons/icon-scale.tsx#IconScale` | - | 2 | 1 | convert-icons.mjs |
| `icons/ScaleFull.svelte` | icon | `components/icons/icon-scale-full.tsx#IconScaleFull` | - | 3 | 1 | convert-icons.mjs |
| `icons/Scribble.svelte` | icon | `components/icons/icon-scribble.tsx#IconScribble` | - | 5 | 1 | convert-icons.mjs |
| `icons/Search.svelte` | icon | `components/icons/icon-search.tsx#IconSearch` | - | 30 | 1 | convert-icons.mjs |
| `icons/Send.svelte` | icon | `components/icons/icon-send.tsx#IconSend` | - | 2 | 1 | convert-icons.mjs |
| `icons/Settings.svelte` | icon | `components/icons/icon-settings.tsx#IconSettings` | - | 14 | 1 | convert-icons.mjs |
| `icons/Share.svelte` | icon | `components/icons/icon-share.tsx#IconShare` | - | 2 | 1 | convert-icons.mjs |
| `icons/SquareExpand.svelte` | icon | `components/icons/icon-square-expand.tsx#IconSquareExpand` | - | 2 | 1 | convert-icons.mjs |
| `icons/SquareSpinner.svelte` | icon | `components/icons/icon-square-spinner.tsx#IconSquareSpinner` | - | 1 | 1 | animated; by hand |
| `icons/Start.svelte` | icon | `components/icons/icon-start.tsx#IconStart` | - | 2 | 1 | convert-icons.mjs |
| `icons/Stop.svelte` | icon | `components/icons/icon-stop.tsx#IconStop` | - | 2 | 1 | convert-icons.mjs |
| `icons/TableOfContents.svelte` | icon | `components/icons/icon-table-of-contents.tsx#IconTableOfContents` | - | 1 | 1 | convert-icons.mjs |
| `icons/Thread.svelte` | icon | `components/icons/icon-thread.tsx#IconThread` | - | 1 | 1 | convert-icons.mjs |
| `icons/ToDetails.svelte` | icon | `components/icons/icon-to-details.tsx#IconToDetails` | - | 2 | 1 | convert-icons.mjs |
| `icons/Undo.svelte` | icon | `components/icons/icon-undo.tsx#IconUndo` | - | 4 | 1 | convert-icons.mjs |
| `icons/Up.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/UpOutline.svelte` | icon | `components/icons/icon-up-outline.tsx#IconUpOutline` | - | 9 | 1 | convert-icons.mjs |
| `internal/icons/CheckCircled.svelte` | icon | `components/icons/icon-check-circled.tsx#IconCheckCircled` | - | 1 | 1 | convert-icons.mjs |
| `internal/icons/Computer.svelte` | drop | - | - | 0 | - | no import in any package |
| `internal/icons/EmojiStyle.svelte` | icon | `components/icons/icon-emoji-style.tsx#IconEmojiStyle` | - | 1 | 1 | convert-icons.mjs |
| `internal/icons/FontSize.svelte` | icon | `components/icons/icon-font-size.tsx#IconFontSize` | - | 2 | 1 | convert-icons.mjs |
| `internal/icons/Language.svelte` | icon | `components/icons/icon-language.tsx#IconLanguage` | - | 2 | 1 | convert-icons.mjs |
| `internal/icons/Phone.svelte` | drop | - | - | 0 | - | no import in any package |
| `internal/icons/Search.svelte` | drop | - | - | 0 | - | no import in any package |
| `internal/icons/Settings.svelte` | icon | `components/icons/icon-settings-bar.tsx#IconSettingsBar` | - | 1 | 1 | convert-icons.mjs |
| `internal/icons/Theme.svelte` | drop | - | - | 0 | - | no import in any package |
| `internal/icons/WiFi.svelte` | drop | - | - | 0 | - | no import in any package |
