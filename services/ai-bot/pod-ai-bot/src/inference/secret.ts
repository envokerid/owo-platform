// SPDX-License-Identifier: EPL-2.0

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'crypto'

const ALGORITHM = 'aes-256-gcm'

export interface EncryptedSecret {
  iv: string
  tag: string
  data: string
}

function deriveKey (serverSecret: string): Buffer {
  return Buffer.from(hkdfSync('sha256', serverSecret, '', 'ai-bot/inference-api-key', 32))
}

/** Encrypts a value. It can only be decrypted with the same server secret and the same scope. */
export function encryptSecret (value: string, scope: string, serverSecret: string): EncryptedSecret {
  const iv = randomBytes(12)
  const cipher = createCipheriv(ALGORITHM, deriveKey(serverSecret), iv)
  cipher.setAAD(Buffer.from(scope))
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return { iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') }
}

/** Returns undefined when the server secret or the scope is not the one used to encrypt. */
export function decryptSecret (secret: EncryptedSecret, scope: string, serverSecret: string): string | undefined {
  try {
    const decipher = createDecipheriv(ALGORITHM, deriveKey(serverSecret), Buffer.from(secret.iv, 'base64'), {
      authTagLength: 16
    })
    decipher.setAAD(Buffer.from(scope))
    decipher.setAuthTag(Buffer.from(secret.tag, 'base64'))
    return Buffer.concat([decipher.update(Buffer.from(secret.data, 'base64')), decipher.final()]).toString('utf8')
  } catch {
    return undefined
  }
}
