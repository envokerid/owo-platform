<!-- SPDX-License-Identifier: EPL-2.0 -->

<script lang="ts">
  import { Analytics } from '@hcengineering/analytics'
  import { Card } from '@hcengineering/card'
  import { Poll } from '@hcengineering/communication'
  import { permissionsStore } from '@hcengineering/contact-resources'
  import { getMetadata } from '@hcengineering/platform'
  import { getClient } from '@hcengineering/presentation'
  import { Button, showPopup } from '@hcengineering/ui'
  import { canChangeDoc } from '@hcengineering/view-resources'

  import communication from '../../plugin'
  import { addPollToCard, getEmptyPollConfig, PollConfig } from '../../poll'
  import CreatePoll from './CreatePoll.svelte'

  export let card: Card

  const client = getClient()
  const applet = client.getModel().findAllSync(communication.class.Applet, { _id: communication.ids.PollApplet })[0]

  let adding = false

  $: poll = client.getHierarchy().isDerived(card._class, communication.type.Poll) ? (card as Poll) : undefined
  $: canAdd =
    poll !== undefined &&
    poll.messageId == null &&
    poll.readonly !== true &&
    applet !== undefined &&
    getMetadata(communication.metadata.Enabled) === true &&
    canChangeDoc(poll._class, poll.space, $permissionsStore)

  function addPoll(): void {
    if (poll === undefined) return
    const { _id, title } = poll

    showPopup(
      CreatePoll,
      { applet, params: { ...getEmptyPollConfig(), question: title } },
      'center',
      async (params?: PollConfig) => {
        if (params == null) return
        adding = true
        try {
          await addPollToCard(_id, applet, params)
        } catch (err: any) {
          Analytics.handleError(err)
        } finally {
          adding = false
        }
      }
    )
  }
</script>

{#if canAdd}
  <Button kind="primary" label={communication.string.CreatePoll} loading={adding} on:click={addPoll} />
{/if}
