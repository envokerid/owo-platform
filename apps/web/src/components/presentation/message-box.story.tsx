// SPDX-License-Identifier: EPL-2.0

import notification from '@hcengineering/notification'
import { getEmbeddedLabel } from '@hcengineering/platform'
import presentation from '@hcengineering/presentation'
import view from '@hcengineering/view'
import { MessageBox } from './message-box'
import { defineStory } from '@/gallery/story'

const longText = 'Import of customer records stops without a message when the uploaded file has more than ten thousand rows'
const texts = {
  label: notification.string.ArchiveFilteredConfirmationTitle,
  labelProps: { count: 5 },
  message: view.string.DeleteObjectConfirm,
  params: { count: 5 }
}

export default defineStory({
  svelte: 'packages/presentation/src/components/MessageBox.svelte',
  component: MessageBox,
  cases: {
    question: { popup: 'center', props: { ...texts } },
    dangerous: { popup: 'top', props: { ...texts, dangerous: true, okLabel: presentation.string.Remove } },
    'only ok': { popup: 'center', props: { ...texts, canSubmit: false } },
    'title text': { popup: 'center', props: { ...texts, labelStr: 'anna.fischer@example.com' } },
    'long text': {
      popup: 'center',
      props: { label: getEmbeddedLabel(longText), message: getEmbeddedLabel(`${longText}. ${longText}.`), okLabel: getEmbeddedLabel('Import the first ten thousand rows') }
    },
    'long word': { popup: 'center', props: { ...texts, message: getEmbeddedLabel('https://example.com/' + 'customer-records-'.repeat(8)) } },
    'rich message': {
      popup: 'center',
      props: { ...texts, message: notification.string.WebpushRemoveConfirm, params: { title: 'Firefox' }, richMessage: true }
    },
    // Press the button: the spinner and the error only appear after that.
    'slow action': {
      click: 'Ok',
      popup: 'center',
      props: { ...texts, action: async () => { await new Promise((resolve) => setTimeout(resolve, 3000)) } }
    },
    'failing action': {
      click: 'Ok',
      popup: 'center',
      props: { ...texts, action: async () => { throw new Error('The server does not answer') } }
    }
  }
})
