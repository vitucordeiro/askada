import "reflect-metadata"
import type { INestApplication } from "@nestjs/common"
import { NestFactory } from "@nestjs/core"
import { createAppModule } from "./app.module.ts"
import type { SampleMode } from "./mode.ts"

const LOOPBACK = "127.0.0.1"

export async function startServer(mode: SampleMode, port: number): Promise<INestApplication> {
  const app = await NestFactory.create(createAppModule(mode), { logger: ["error", "warn"] })
  await app.listen(port, LOOPBACK)
  return app
}
