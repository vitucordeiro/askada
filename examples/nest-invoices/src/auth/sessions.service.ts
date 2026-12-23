import { randomUUID } from "node:crypto"
import { Injectable } from "@nestjs/common"
import type { User } from "./users.ts"

@Injectable()
export class SessionsService {
  private readonly sessions = new Map<string, User>()

  open(user: User): string {
    const token = randomUUID()
    this.sessions.set(token, user)
    return token
  }

  find(token: string): User | undefined {
    return this.sessions.get(token)
  }
}
