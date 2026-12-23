import { Injectable } from "@nestjs/common"
import { TENANTS, type Tenant } from "../auth/users.ts"
import { type TenantRecord, TenantRecords } from "../tenant-records.ts"

export type InvoiceFields = { description: string; amount: number }
export type Invoice = TenantRecord & InvoiceFields & { status: "open" | "paid" }

@Injectable()
export class InvoicesService {
  private readonly invoices = new TenantRecords<Invoice>()

  constructor() {
    for (const tenant of TENANTS) {
      this.create(tenant, { description: `First invoice of tenant ${tenant}`, amount: 100 })
    }
  }

  list(tenant: Tenant): Invoice[] {
    return this.invoices.list(tenant)
  }

  get(tenant: Tenant, id: string): Invoice {
    return this.invoices.get(tenant, id)
  }

  summarize(tenant: Tenant, id: string): Pick<Invoice, "id" | "description" | "status"> {
    const { description, status } = this.invoices.get(tenant, id)
    return { id, description, status }
  }

  create(tenant: Tenant, fields: InvoiceFields): Invoice {
    return this.invoices.add(tenant, { ...fields, status: "open" })
  }

  update(tenant: Tenant, id: string, changes: Partial<InvoiceFields>): Invoice {
    return this.invoices.update(tenant, id, changes)
  }

  pay(tenant: Tenant, id: string): Invoice {
    return this.invoices.update(tenant, id, { status: "paid" })
  }

  remove(tenant: Tenant, id: string): void {
    this.invoices.remove(tenant, id)
  }
}
