import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import { SAMPLE_MODE, type SampleMode } from "../mode.ts"
import { Allow, AllowWhenVulnerable, Public } from "./access.decorators.ts"
import { SessionsService } from "./sessions.service.ts"
import type { Role, User } from "./users.ts"

export type AuthenticatedRequest = { headers: { authorization?: string }; user?: User }

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly reflector: Reflector
  private readonly sessions: SessionsService
  private readonly mode: SampleMode

  constructor(
    @Inject(Reflector) reflector: Reflector,
    @Inject(SessionsService) sessions: SessionsService,
    @Inject(SAMPLE_MODE) mode: SampleMode,
  ) {
    this.reflector = reflector
    this.sessions = sessions
    this.mode = mode
  }

  canActivate(context: ExecutionContext): boolean {
    if (this.reflector.get(Public, context.getHandler())) {
      return true
    }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const token = request.headers.authorization?.match(/^Bearer (\S+)$/)?.[1]
    const user = token === undefined ? undefined : this.sessions.find(token)

    if (user === undefined) {
      throw new UnauthorizedException()
    }
    if (!this.isAllowed(user.role, context)) {
      throw new ForbiddenException()
    }
    request.user = user
    return true
  }

  private isAllowed(role: Role, context: ExecutionContext): boolean {
    const allowed = this.reflector.get(Allow, context.getHandler())
    const planted = this.reflector.get(AllowWhenVulnerable, context.getHandler())

    return (
      allowed === undefined ||
      allowed.includes(role) ||
      (this.mode === "vulnerable" && planted?.includes(role) === true)
    )
  }
}
