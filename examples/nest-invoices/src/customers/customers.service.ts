import { Injectable } from "@nestjs/common"
import { TENANTS, type Tenant } from "../auth/users.ts"
import { type TenantRecord, TenantRecords } from "../tenant-records.ts"

export type CustomerFields = { name: string }
export type Customer = TenantRecord & CustomerFields

@Injectable()
export class CustomersService {
  private readonly customers = new TenantRecords<Customer>()

  constructor() {
    for (const tenant of TENANTS) {
      this.create(tenant, { name: `First customer of tenant ${tenant}` })
    }
  }

  list(tenant: Tenant): Customer[] {
    return this.customers.list(tenant)
  }

  get(tenant: Tenant, id: string): Customer {
    return this.customers.get(tenant, id)
  }

  create(tenant: Tenant, fields: CustomerFields): Customer {
    return this.customers.add(tenant, fields)
  }

  update(tenant: Tenant, id: string, changes: Partial<CustomerFields>): Customer {
    return this.customers.update(tenant, id, changes)
  }

  remove(tenant: Tenant, id: string): void {
    this.customers.remove(tenant, id)
  }
}
