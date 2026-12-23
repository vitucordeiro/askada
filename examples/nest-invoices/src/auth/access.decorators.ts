import { createParamDecorator, type ExecutionContext } from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import type { AuthenticatedRequest } from "./auth.guard.ts"
import type { Role } from "./users.ts"

export const Public = Reflector.createDecorator<void, true>({ transform: () => true })

export const Allow = Reflector.createDecorator<Role[]>()

export const AllowWhenVulnerable = Reflector.createDecorator<Role[]>()

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
)
