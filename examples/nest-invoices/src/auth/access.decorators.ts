import { createParamDecorator, type ExecutionContext } from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import type { AuthenticatedRequest } from "./auth.guard.ts"

export const Public = Reflector.createDecorator<void, true>({ transform: () => true })

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
)
