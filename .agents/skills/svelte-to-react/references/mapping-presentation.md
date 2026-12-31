<!-- SPDX-License-Identifier: EPL-2.0 -->

# Where the other shared components go

Same columns and kinds as [mapping-ui.md](mapping-ui.md).

## Data-aware components

Base: `packages/presentation/src/components`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `ActionContext.svelte` | hook | `hooks/use-action-context.ts#useActionContext` | - | 39 | 9 | the component only sets a context for shortcuts: a hook in the page |
| `AttributeEditor.svelte` | presentation | `components/presentation/attribute-editor.tsx#AttributeEditor` | - | 5 | 9 | editor of a class attribute, found through the model |
| `AttributeBarEditor.svelte` | presentation | `components/presentation/attribute-bar-editor.tsx#AttributeBarEditor` | - | 11 | 9 |  |
| `AttributesBar.svelte` | presentation | `components/presentation/attributes-bar.tsx#AttributesBar` | - | 4 | 9 |  |
| `InlineAttributeBar.svelte` | presentation | `components/presentation/inline-attribute-bar.tsx#InlineAttributeBar` | - | 6 | 9 |  |
| `InlineAttributeBarEditor.svelte` | presentation | `components/presentation/inline-attribute-bar-editor.tsx#InlineAttributeBarEditor` | - | 2 | 9 |  |
| `DocPopup.svelte` | presentation | `components/presentation/doc-popup.tsx#DocPopup` | command | 4 | 9 | choose documents, with create and groups |
| `ObjectPopup.svelte` | presentation | `components/presentation/object-popup.tsx#ObjectPopup` | command | 21 | 9 | live query and DocPopup |
| `ObjectSearchPopup.svelte` | presentation | `components/presentation/object-search-popup.tsx#ObjectSearchPopup` | command | 2 | 9 | full text search by category |
| `SearchResult.svelte` | presentation | `components/presentation/search-result.tsx#SearchResult` | - | 2 | 9 |  |
| `SpaceCreateCard.svelte` | presentation | `components/presentation/space-create-card.tsx#SpaceCreateCard` | - | 3 | 9 | Card with its fields |
| `SpaceInfo.svelte` | presentation | `components/presentation/space-info.tsx#SpaceInfo` | avatar | 2 | 9 |  |
| `SpaceSelect.svelte` | presentation | `components/presentation/space-select.tsx#SpaceSelect` | button, popover | 6 | 9 | live query |
| `SpaceSelector.svelte` | presentation | `components/presentation/space-selector.tsx#SpaceSelector` | - | 29 | 9 | SpaceSelect with the current space |
| `SpacesPopup.svelte` | presentation | `components/presentation/spaces-popup.tsx#SpacesPopup` | command | 1 | 9 | live query and DocPopup |
| `SpacesMultiPopup.svelte` | presentation | `components/presentation/spaces-multi-popup.tsx#SpacesMultiPopup` | command | 1 | 9 |  |
| `SpaceMultiBoxList.svelte` | presentation | `components/presentation/space-multi-box-list.tsx#SpaceMultiBoxList` | button, popover | 1 | 9 |  |
| `NavLink.svelte` | presentation | `components/presentation/nav-link.tsx#NavLink` | - | 12 | 9 | a real <a> that calls navigate; keeps modifier keys |
| `breadcrumbs/Breadcrumbs.svelte` | presentation | `components/presentation/breadcrumbs/state-breadcrumbs.tsx#StateBreadcrumbs` | - | 1 | 9 | coloured steps of a process |
| `breadcrumbs/BreadcrumbsElement.svelte` | presentation | `components/presentation/breadcrumbs/state-breadcrumb.tsx#StateBreadcrumb` | - | 2 | 9 |  |
| `extensions/ComponentExtensions.svelte` | presentation | `components/presentation/extensions/component-extensions.tsx#ComponentExtensions` | - | 19 | 9 | all components of an extension point |
| `extensions/DocCreateExtComponent.svelte` | presentation | `components/presentation/extensions/doc-create-extension.tsx#DocCreateExtension` | - | 3 | 9 |  |
| `Card.svelte` | presentation | `components/presentation/card.tsx#Card` | dialog, button | 133 | 5 | create and edit dialog. okAction → onSubmit; slots → named props; logic stays in card-error.ts |
| `MessageBox.svelte` | presentation | `components/presentation/message-box.tsx#MessageBox` | dialog, button | 62 | 5 | confirmation; opened with showPopup |
| `PluginConfigurationCard.svelte` | presentation | `components/presentation/plugin-configuration-card.tsx#PluginConfigurationCard` | card, switch | 1 | 5 |  |

## Files, drawing and rich text

Base: `packages/presentation/src/components`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `FilePreview.svelte` | presentation | `components/presentation/file-preview.tsx#FilePreview` | - | 6 | 10 |  |
| `FilePreviewPopup.svelte` | presentation | `components/presentation/file-preview-popup.tsx#FilePreviewPopup` | dialog | 6 | 10 |  |
| `FileTypeIcon.svelte` | presentation | `components/presentation/file-type-icon.tsx#FileTypeIcon` | - | 2 | 10 |  |
| `DownloadFileButton.svelte` | presentation | `components/presentation/download-file-button.tsx#DownloadFileButton` | - | 2 | 10 | IconButton |
| `PDFViewer.svelte` | presentation | `components/presentation/pdf-viewer.tsx#PdfViewer` | - | 3 | 10 |  |
| `Image.svelte` | presentation | `components/presentation/blob-image.tsx#BlobImage` | - | 3 | 10 | Image of a stored file with its blurhash |
| `IconWithEmoji.svelte` | presentation | `components/presentation/icon-with-emoji.tsx#IconWithEmoji` | - | 41 | 10 |  |
| `DrawingBoard.svelte` | presentation | `components/presentation/drawing-board.tsx#DrawingBoard` | - | 1 | 10 | canvas; logic stays in drawing.ts |
| `DrawingBoardToolbar.svelte` | presentation | `components/presentation/drawing-board-toolbar.tsx#DrawingBoardToolbar` | button, popover, slider | 2 | 10 |  |
| `DrawingBoardColorSelectorIcon.svelte` | merged | `components/presentation/drawing-board-toolbar.tsx#DrawingBoardToolbar` | - | 1 | 10 |  |
| `DrawingBoardToolbarColorIcon.svelte` | merged | `components/presentation/drawing-board-toolbar.tsx#DrawingBoardToolbar` | - | 1 | 10 |  |
| `MessageViewer.svelte` | presentation | `components/presentation/message-viewer.tsx#MessageViewer` | - | 15 | 10 | read-only rich text |
| `LiteMessageViewer.svelte` | presentation | `components/presentation/lite-message-viewer.tsx#LiteMessageViewer` | - | 4 | 10 | one line |
| `HTMLViewer.svelte` | presentation | `components/presentation/html-viewer.tsx#HtmlViewer` | - | 8 | 10 |  |
| `markup/Node.svelte` | presentation | `components/presentation/markup/node.tsx#Node` | - | 3 | 10 |  |
| `markup/NodeContent.svelte` | presentation | `components/presentation/markup/node-content.tsx#NodeContent` | - | 1 | 10 |  |
| `markup/NodeMarks.svelte` | presentation | `components/presentation/markup/node-marks.tsx#NodeMarks` | - | 3 | 10 |  |
| `markup/Mark.svelte` | presentation | `components/presentation/markup/mark.tsx#Mark` | - | 1 | 10 |  |
| `markup/MarkdownNode.svelte` | presentation | `components/presentation/markup/markdown-node.tsx#MarkdownNode` | - | 1 | 10 |  |
| `markup/CodeBlockNode.svelte` | presentation | `components/presentation/markup/code-block-node.tsx#CodeBlockNode` | - | 1 | 10 |  |
| `markup/ObjectNode.svelte` | presentation | `components/presentation/markup/object-node.tsx#ObjectNode` | - | 3 | 10 |  |
| `markup/ExternalGif.svelte` | presentation | `components/presentation/markup/external-gif.tsx#ExternalGif` | - | 2 | 10 |  |
| `markup/lite/LiteNode.svelte` | presentation | `components/presentation/markup/lite/lite-node.tsx#LiteNode` | - | 2 | 10 |  |
| `markup/lite/LiteNodeContent.svelte` | presentation | `components/presentation/markup/lite/lite-node-content.tsx#LiteNodeContent` | - | 1 | 10 |  |
| `markup/lite/LiteNodes.svelte` | presentation | `components/presentation/markup/lite/lite-nodes.tsx#LiteNodes` | - | 1 | 10 |  |

## Icons of packages/presentation

Base: `packages/presentation/src/components`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `icons/Download.svelte` | icon | `components/icons/icon-download.tsx#IconDownload` | - | 5 | 1 | convert-icons.mjs |
| `icons/Ellipse.svelte` | icon | `components/icons/icon-ellipse.tsx#IconEllipse` | - | 1 | 1 | convert-icons.mjs |
| `icons/Eraser.svelte` | icon | `components/icons/icon-eraser.tsx#IconEraser` | - | 1 | 1 | convert-icons.mjs |
| `icons/ExpandDown.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/ExpandUp.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/Forward.svelte` | icon | `components/icons/icon-forward-small.tsx#IconForwardSmall` | - | 2 | 1 | convert-icons.mjs |
| `icons/Line.svelte` | icon | `components/icons/icon-draw-line.tsx#IconDrawLine` | - | 1 | 1 | convert-icons.mjs |
| `icons/MaximizeH.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/MaximizeO.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/MaximizeV.svelte` | drop | - | - | 0 | - | no import in any package |
| `icons/Move.svelte` | icon | `components/icons/icon-move.tsx#IconMove` | - | 1 | 1 | convert-icons.mjs |
| `icons/Rectangle.svelte` | icon | `components/icons/icon-rectangle.tsx#IconRectangle` | - | 1 | 1 | convert-icons.mjs |
| `icons/Text.svelte` | icon | `components/icons/icon-draw-text.tsx#IconDrawText` | - | 1 | 1 | convert-icons.mjs |

## packages/theme, panel, kanban and hls

Base: `packages`

| Svelte | Kind | React (in apps/web/src) | shadcn | Users | Package | How to replace it |
| --- | --- | --- | --- | --- | --- | --- |
| `theme/src/Theme.svelte` | app | `lib/theme.ts#startTheme` | - | 1 | 8 | in the foundation: functions instead of a component with contexts |
| `theme/src/InvertedTheme.svelte` | drop | - | - | 0 | - | no import and no use in any package |
| `panel/src/components/Panel.svelte` | presentation | `components/presentation/doc-panel.tsx#DocPanel` | - | 25 | 6 | SidePanel for a document |
| `kanban/src/components/Kanban.svelte` | presentation | `components/presentation/kanban/kanban.tsx#Kanban` | - | 3 | 10 | board with drag and drop; the order logic moves to components/presentation/kanban/kanban-order.ts |
| `kanban/src/components/KanbanRow.svelte` | presentation | `components/presentation/kanban/kanban-column.tsx#KanbanColumn` | - | 1 | 10 |  |
| `hls/src/components/HlsVideo.svelte` | presentation | `components/presentation/hls-video.tsx#HlsVideo` | - | 2 | 8 | plyr and hls.js; destroy both in the cleanup |
