import { Controller, Get, Module } from "@nestjs/common"

const NAMED = "named"

@Controller()
class RootController {
  @Get()
  root() {}

  @Get("/leading")
  leading() {}
}

@Controller("/slashes/")
class SlashesController {
  @Get()
  empty() {}

  @Get("/")
  slash() {}

  @Get("/nested/:id/")
  nested() {}
}

@Controller({ path: ["first", "/second/"] })
class ListController {
  @Get([NAMED, "deep/er/"])
  list() {}
}

@Module({ controllers: [RootController, SlashesController, ListController] })
export class PathVariationsModule {}
