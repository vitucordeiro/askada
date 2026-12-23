import { Controller, Get, Inject } from "@nestjs/common"
import { CurrentUser } from "../auth/access.decorators.ts"
import type { User } from "../auth/users.ts"
import { CustomersService } from "../customers/customers.service.ts"

@Controller("reports")
export class ReportsController {
  private readonly customers: CustomersService

  constructor(@Inject(CustomersService) customers: CustomersService) {
    this.customers = customers
  }

  @Get("export")
  export(@CurrentUser() user: User) {
    return { tenant: user.tenant, customers: this.customers.list(user.tenant) }
  }
}
