import { Body, Controller, HttpCode, Inject, Post, UnauthorizedException } from "@nestjs/common"
import { Public } from "./access.decorators.ts"
import { SessionsService } from "./sessions.service.ts"
import { findUser } from "./users.ts"

@Controller("auth")
export class AuthController {
  private readonly sessions: SessionsService

  constructor(@Inject(SessionsService) sessions: SessionsService) {
    this.sessions = sessions
  }

  @Post("login")
  @HttpCode(200)
  @Public()
  login(@Body() body: { email?: unknown } | undefined) {
    const user = findUser(body?.email)
    if (user === undefined) {
      throw new UnauthorizedException()
    }
    return { token: this.sessions.open(user) }
  }
}
