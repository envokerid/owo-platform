<!-- SPDX-License-Identifier: EPL-2.0 -->
<script lang="ts">
  import {
    defaultOpenAIModel,
    type InferenceConfigRequest,
    type InferenceProvider,
    type InferenceSettings,
    tokenPassModels
  } from '@hcengineering/ai-bot'
  import {
    getInferenceSettings,
    type InferenceResult,
    removeInferenceKey,
    saveInferenceSettings,
    setInferenceEnabled,
    testInferenceSettings
  } from '@hcengineering/ai-bot-resources'
  import type { IntlString } from '@hcengineering/platform'
  import presentation, { MessageBox } from '@hcengineering/presentation'
  import setting from '@hcengineering/setting'
  import {
    Breadcrumb,
    type DropdownIntlItem,
    DropdownLabelsIntl,
    Header,
    Label,
    Loading,
    ModernButton,
    ModernEditbox,
    Scroller,
    showPopup,
    Toggle
  } from '@hcengineering/ui'
  import { onMount } from 'svelte'
  import SettingsRow from './SettingsRow.svelte'

  const otherModel = 'other'
  const modelItems: DropdownIntlItem[] = [
    ...tokenPassModels.map((model) => ({
      id: model,
      label: setting.string.InferenceModelTokenPass,
      params: { model }
    })),
    { id: otherModel, label: setting.string.InferenceModelOther }
  ]

  let settings: InferenceSettings | undefined
  let loading = true
  let pending: 'save' | 'test' | 'other' | undefined
  let message: { label: IntlString, failed: boolean } | undefined

  let provider: InferenceProvider = 'openai'
  let baseUrl = ''
  let apiKey = ''
  let model = ''
  let selectedModel: string = otherModel

  $: providerItems = [
    ...(settings?.serverDefault === true ? [{ id: 'server', label: setting.string.InferenceProviderServer }] : []),
    { id: 'openai', label: setting.string.InferenceProviderOpenAI },
    { id: 'vercel', label: setting.string.InferenceProviderVercel },
    { id: 'custom', label: setting.string.InferenceProviderCustom }
  ] satisfies DropdownIntlItem[]

  $: isServer = provider === 'server'
  $: sameTarget =
    provider === settings?.provider && (provider !== 'custom' || trimUrl(baseUrl) === trimUrl(settings.baseUrl ?? ''))
  $: hasSavedKey = settings?.hasKey === true && sameTarget
  $: isReady =
    isServer ||
    (model.trim() !== '' && (apiKey.trim() !== '' || hasSavedKey) && (provider !== 'custom' || baseUrl.trim() !== ''))
  $: isChanged = !sameTarget || (!isServer && (apiKey.trim() !== '' || model.trim() !== settings?.model))
  $: canEnable = settings?.provider === 'server' || settings?.hasKey === true

  function trimUrl (url: string): string {
    return url.trim().replace(/\/+$/, '')
  }

  function getDefaultModel (value: InferenceProvider): string {
    if (value === 'openai') return defaultOpenAIModel
    return value === 'vercel' ? tokenPassModels[0] : ''
  }

  function setModel (value: string): void {
    model = value
    selectedModel = tokenPassModels.includes(value) ? value : otherModel
  }

  function applySettings (value: InferenceSettings): void {
    settings = value
    provider = value.provider ?? 'openai'
    baseUrl = value.baseUrl ?? ''
    apiKey = ''
    setModel(value.model ?? getDefaultModel(provider))
  }

  function selectProvider (value: InferenceProvider): void {
    if (value === provider) return
    provider = value
    message = undefined
    // A key typed for one provider must not be sent to another one
    apiKey = ''
    const isSaved = value === settings?.provider
    baseUrl = isSaved ? (settings?.baseUrl ?? '') : ''
    setModel((isSaved ? settings?.model : getDefaultModel(value)) ?? '')
  }

  function selectModel (value: string): void {
    selectedModel = value
    model = value === otherModel ? '' : value
    message = undefined
  }

  function getConfig (): InferenceConfigRequest {
    if (isServer) return { provider }
    return {
      provider,
      baseUrl: provider === 'custom' ? baseUrl.trim() : undefined,
      model: model.trim(),
      apiKey: apiKey.trim() !== '' ? apiKey.trim() : undefined
    }
  }

  async function run (
    kind: 'save' | 'test' | 'other',
    action: () => Promise<InferenceResult>,
    success?: IntlString
  ): Promise<InferenceSettings | undefined> {
    pending = kind
    message = undefined
    const result = await action()
    pending = undefined
    if ('error' in result) {
      message = { label: result.error, failed: true }
      return undefined
    }
    if (success !== undefined) message = { label: success, failed: false }
    return result.settings
  }

  async function save (): Promise<void> {
    const saved = await run('save', async () => await saveInferenceSettings(getConfig()), setting.string.Saved)
    if (saved !== undefined) applySettings(saved)
  }

  async function test (): Promise<void> {
    await run('test', async () => await testInferenceSettings(getConfig()), setting.string.InferenceTestSucceeded)
  }

  async function setEnabled (enabled: boolean): Promise<void> {
    // Keeps what is typed in the form. Assigning also puts the toggle back after an error.
    settings = (await run('other', async () => await setInferenceEnabled(enabled))) ?? settings
  }

  function removeKey (): void {
    showPopup(MessageBox, {
      label: setting.string.InferenceRemoveKey,
      message: setting.string.InferenceRemoveKeyConfirm,
      dangerous: true,
      action: async () => {
        const updated = await run('other', removeInferenceKey)
        if (updated !== undefined) applySettings(updated)
      }
    })
  }

  onMount(async () => {
    const loaded = await run('other', getInferenceSettings)
    if (loaded !== undefined) applySettings(loaded)
    loading = false
  })
</script>

<div class="hulyComponent">
  <Header adaptive="disabled">
    <Breadcrumb icon={setting.icon.Inference} label={setting.string.Inference} size="large" isCurrent />
  </Header>
  <div class="hulyComponent-content__column content">
    {#if loading}
      <div class="w-full h-full flex-col-center justify-center">
        <Loading />
      </div>
    {:else}
      <Scroller align="center" padding="var(--spacing-3)" bottomPadding="var(--spacing-3)">
        <div class="hulyComponent-content form">
          {#if settings !== undefined}
            <div><Label label={setting.string.InferenceDescription} /></div>

            <SettingsRow
              label={setting.string.InferenceEnabled}
              description={setting.string.InferenceEnabledDescription}
              let:labelledBy
            >
              <Toggle
                on={settings.enabled && canEnable}
                disabled={!canEnable || pending !== undefined}
                inputLabelledBy={labelledBy}
                on:change={(e) => {
                  void setEnabled(e.detail)
                }}
              />
            </SettingsRow>

            <SettingsRow
              label={setting.string.InferenceProvider}
              description={setting.string.InferenceProviderDescription}
            >
              <DropdownLabelsIntl
                kind="regular"
                size="large"
                width="20rem"
                justify="left"
                items={providerItems}
                selected={provider}
                disabled={pending !== undefined}
                dataId="inference-provider"
                on:selected={(e) => {
                  selectProvider(e.detail)
                }}
              />
            </SettingsRow>

            {#if isServer}
              <div class="hint"><Label label={setting.string.InferenceServerHint} /></div>
            {:else}
              {#if provider === 'vercel'}
                <div class="hint"><Label label={setting.string.InferenceTokenPassHint} /></div>
              {/if}

              {#if provider === 'custom'}
                <SettingsRow
                  label={setting.string.InferenceBaseUrl}
                  description={setting.string.InferenceBaseUrlDescription}
                >
                  <ModernEditbox
                    label={setting.string.InferenceBaseUrl}
                    size="medium"
                    width="20rem"
                    bind:value={baseUrl}
                    on:input={() => {
                      message = undefined
                    }}
                  />
                </SettingsRow>
              {/if}

              <SettingsRow
                label={setting.string.InferenceApiKey}
                description={setting.string.InferenceApiKeyDescription}
              >
                <div class="control">
                  <ModernEditbox
                    label={hasSavedKey
                      ? setting.string.InferenceApiKeySaved
                      : setting.string.InferenceApiKeyPlaceholder}
                    password
                    size="medium"
                    width="20rem"
                    bind:value={apiKey}
                    on:input={() => {
                      message = undefined
                    }}
                  />
                  {#if hasSavedKey}
                    <ModernButton
                      label={setting.string.InferenceRemoveKey}
                      size="small"
                      disabled={pending !== undefined}
                      on:click={removeKey}
                    />
                  {/if}
                </div>
              </SettingsRow>

              <SettingsRow label={setting.string.InferenceModel} description={setting.string.InferenceModelDescription}>
                <div class="control">
                  {#if provider === 'vercel'}
                    <DropdownLabelsIntl
                      kind="regular"
                      size="large"
                      width="20rem"
                      justify="left"
                      items={modelItems}
                      selected={selectedModel}
                      disabled={pending !== undefined}
                      dataId="inference-model"
                      on:selected={(e) => {
                        selectModel(e.detail)
                      }}
                    />
                  {/if}
                  {#if provider !== 'vercel' || selectedModel === otherModel}
                    <ModernEditbox
                      label={setting.string.InferenceModelPlaceholder}
                      size="medium"
                      width="20rem"
                      bind:value={model}
                      on:input={() => {
                        message = undefined
                      }}
                    />
                  {/if}
                </div>
              </SettingsRow>
            {/if}
          {/if}

          {#if message !== undefined}
            <div class="message" class:failed={message.failed} role="status"><Label label={message.label} /></div>
          {/if}

          {#if settings !== undefined}
            <div class="flex-row-center flex-gap-2 justify-end">
              <ModernButton
                label={setting.string.InferenceTest}
                size="medium"
                loading={pending === 'test'}
                disabled={!isReady || pending !== undefined}
                on:click={test}
              />
              <ModernButton
                label={presentation.string.Save}
                kind="primary"
                size="medium"
                loading={pending === 'save'}
                disabled={!isReady || !isChanged || pending !== undefined}
                on:click={save}
              />
            </div>
          {/if}
        </div>
      </Scroller>
    {/if}
  </div>
</div>

<style lang="scss">
  .form {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }
  .control {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.5rem;
    max-width: 100%;
  }
  .hint {
    padding: 0.75rem 1rem;
    color: var(--theme-content-color);
    background-color: var(--theme-button-default);
    border: 1px solid var(--theme-divider-color);
    border-radius: 0.5rem;
  }
  .message {
    text-align: right;
    color: var(--theme-content-color);

    &.failed {
      color: var(--theme-error-color);
    }
  }
</style>
