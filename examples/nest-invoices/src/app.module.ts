import { type DynamicModule, Module } from "@nestjs/common"
import { APP_GUARD } from "@nestjs/core"
import { AuthController } from "./auth/auth.controller.ts"
import { AuthGuard } from "./auth/auth.guard.ts"
import { SessionsService } from "./auth/sessions.service.ts"
import { HealthController } from "./health/health.controller.ts"
import { SAMPLE_MODE, type SampleMode } from "./mode.ts"

@Module({})
class AppModule {}

export function createAppModule(mode: SampleMode): DynamicModule {
  return {
    module: AppModule,
    controllers: [HealthController, AuthController],
    providers: [
      { provide: SAMPLE_MODE, useValue: mode },
      { provide: APP_GUARD, useClass: AuthGuard },
      SessionsService,
    ],
  }
}
