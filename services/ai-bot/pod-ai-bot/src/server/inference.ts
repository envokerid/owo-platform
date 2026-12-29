// SPDX-License-Identifier: EPL-2.0

import { isWorkspaceLoginInfo } from '@hcengineering/account-client'
import { type InferenceConfigRequest } from '@hcengineering/ai-bot'
import { AccountRole, type MeasureContext, roleOrder, type WorkspaceUuid } from '@hcengineering/core'
import platform, { PlatformError } from '@hcengineering/platform'
import { getAccountClient, readToken } from '@hcengineering/server-client'
import { type Express, type Request, type RequestHandler, type Response } from 'express'

import { type AIControl } from '../controller'
import { ApiError } from './error'

const deniedStatuses: string[] = [
  platform.status.Forbidden,
  platform.status.Unauthorized,
  platform.status.AccountNotFound,
  platform.status.WorkspaceNotFound,
  platform.status.TokenExpired,
  platform.status.TokenNotActive
]

/** Asks the account service for the caller's current role, because the token does not contain it. */
async function getOwnedWorkspace (req: Request): Promise<WorkspaceUuid> {
  const token = readToken(req.headers)
  if (token === undefined) throw new ApiError(401)

  try {
    const info = await getAccountClient(token).getLoginInfoByToken()
    if (isWorkspaceLoginInfo(info) && roleOrder[info.role] >= roleOrder[AccountRole.Owner]) return info.workspace
  } catch (err: unknown) {
    if (!(err instanceof PlatformError) || !deniedStatuses.includes(err.status.code)) throw err
  }
  throw new ApiError(403, 'Only workspace owners can manage inference settings')
}

const providers = ['server', 'openai', 'vercel', 'custom']

function getConfigRequest (req: Request): InferenceConfigRequest {
  if (!providers.includes(req.body?.provider)) throw new ApiError(400)
  return req.body
}

/** Inference settings of a workspace. Every route is for workspace owners only. */
export function addInferenceRoutes (app: Express, controller: AIControl, ctx: MeasureContext): void {
  const store = controller.inference

  // Without waiting: joining a workspace can take a while
  const joinWorkspace = (workspace: WorkspaceUuid): void => {
    controller.connect(workspace).catch((err) => {
      ctx.error('Failed to connect to workspace', { workspace, err })
    })
  }

  const forOwner =
    (fn: (workspace: WorkspaceUuid, req: Request) => Promise<void>): RequestHandler =>
      (req: Request, res: Response, next) => {
        void (async () => {
          const workspace = await getOwnedWorkspace(req)
          await fn(workspace, req)
          res.status(200).json(await store.getSettings(workspace))
        })().catch(next)
      }

  app.get(
    '/inference',
    forOwner(async () => {})
  )

  app.put(
    '/inference',
    forOwner(async (workspace, req) => {
      await store.save(workspace, getConfigRequest(req))
      joinWorkspace(workspace)
    })
  )

  app.put(
    '/inference/enabled',
    forOwner(async (workspace, req) => {
      if (typeof req.body?.enabled !== 'boolean') throw new ApiError(400)
      await store.setEnabled(workspace, req.body.enabled)
      joinWorkspace(workspace)
    })
  )

  app.delete(
    '/inference/key',
    forOwner(async (workspace) => {
      await store.removeKey(workspace)
    })
  )

  app.post(
    '/inference/test',
    forOwner(async (workspace, req) => {
      await store.test(workspace, getConfigRequest(req))
    })
  )
}
