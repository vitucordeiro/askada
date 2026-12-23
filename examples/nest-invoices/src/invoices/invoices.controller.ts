import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post } from "@nestjs/common"
import { Allow, AllowWhenVulnerable, CurrentUser } from "../auth/access.decorators.ts"
import type { User } from "../auth/users.ts"
import { readAmount, readFields, readText } from "../input.ts"
import { InvoicesService } from "./invoices.service.ts"

@Controller("invoices")
export class InvoicesController {
  private readonly invoices: InvoicesService

  constructor(@Inject(InvoicesService) invoices: InvoicesService) {
    this.invoices = invoices
  }

  @Get()
  @Allow(["admin", "editor", "viewer"])
  list(@CurrentUser() user: User) {
    return this.invoices.list(user.tenant)
  }

  @Get(":id")
  @Allow(["admin", "editor", "viewer"])
  get(@CurrentUser() user: User, @Param("id") id: string) {
    return this.invoices.get(user.tenant, id)
  }

  @Get(":id/summary")
  @Allow(["admin", "editor", "viewer"])
  summarize(@CurrentUser() user: User, @Param("id") id: string) {
    return this.invoices.summarize(user.tenant, id)
  }

  @Post()
  @Allow(["admin", "editor"])
  @AllowWhenVulnerable(["viewer"])
  create(@CurrentUser() user: User, @Body() body: unknown) {
    const fields = readFields(body)
    return this.invoices.create(user.tenant, {
      description: readText(fields, "description"),
      amount: readAmount(fields, "amount"),
    })
  }

  @Patch(":id")
  @Allow(["admin", "editor"])
  update(@CurrentUser() user: User, @Param("id") id: string, @Body() body: unknown) {
    const fields = readFields(body)
    return this.invoices.update(user.tenant, id, {
      ...("description" in fields && { description: readText(fields, "description") }),
      ...("amount" in fields && { amount: readAmount(fields, "amount") }),
    })
  }

  @Post(":id/pay")
  @HttpCode(200)
  @Allow(["admin"])
  pay(@CurrentUser() user: User, @Param("id") id: string) {
    return this.invoices.pay(user.tenant, id)
  }

  @Delete(":id")
  @HttpCode(204)
  @Allow(["admin"])
  remove(@CurrentUser() user: User, @Param("id") id: string) {
    this.invoices.remove(user.tenant, id)
  }
}
