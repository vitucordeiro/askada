import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import { Allow, Public } from "./access.decorators.ts"
import { SessionsService } from "./sessions.service.ts"
import type { User } from "./users.ts"

export type AuthenticatedRequest = { headers: { authorization?: string }; user?: User }

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly reflector: Reflector
  private readonly sessions: SessionsService

  constructor(
    @Inject(Reflector) reflector: Reflector,
    @Inject(SessionsService) sessions: SessionsService,
  ) {
    this.reflector = reflector
    this.sessions = sessions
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
    if (this.reflector.get(Allow, context.getHandler())?.includes(user.role) === false) {
      throw new ForbiddenException()
    }
    request.user = user
    return true
  }
}
