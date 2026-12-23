import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post } from "@nestjs/common"
import { Allow, AllowWhenVulnerable, CurrentUser } from "../auth/access.decorators.ts"
import type { User } from "../auth/users.ts"
import { readFields, readText } from "../input.ts"
import { CustomersService } from "./customers.service.ts"

@Controller("customers")
export class CustomersController {
  private readonly customers: CustomersService

  constructor(@Inject(CustomersService) customers: CustomersService) {
    this.customers = customers
  }

  @Get()
  @Allow(["admin", "editor", "viewer"])
  list(@CurrentUser() user: User) {
    return this.customers.list(user.tenant)
  }

  @Get(":id")
  @Allow(["admin", "editor", "viewer"])
  get(@CurrentUser() user: User, @Param("id") id: string) {
    return this.customers.get(user.tenant, id)
  }

  @Post()
  @Allow(["admin", "editor"])
  create(@CurrentUser() user: User, @Body() body: unknown) {
    return this.customers.create(user.tenant, { name: readText(readFields(body), "name") })
  }

  @Patch(":id")
  @Allow(["admin", "editor"])
  @AllowWhenVulnerable(["viewer"])
  update(@CurrentUser() user: User, @Param("id") id: string, @Body() body: unknown) {
    const fields = readFields(body)
    return this.customers.update(user.tenant, id, {
      ...("name" in fields && { name: readText(fields, "name") }),
    })
  }

  @Delete(":id")
  @HttpCode(204)
  @Allow(["admin"])
  @AllowWhenVulnerable(["editor"])
  remove(@CurrentUser() user: User, @Param("id") id: string) {
    this.customers.remove(user.tenant, id)
  }
}
