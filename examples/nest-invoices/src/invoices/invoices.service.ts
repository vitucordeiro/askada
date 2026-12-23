import { Inject, Injectable } from "@nestjs/common"
import { TENANTS, type Tenant } from "../auth/users.ts"
import { SAMPLE_MODE, type SampleMode } from "../mode.ts"
import { type Scope, type TenantRecord, TenantRecords } from "../tenant-records.ts"

export type InvoiceFields = { description: string; amount: number }
export type Invoice = TenantRecord & InvoiceFields & { status: "open" | "paid" }

@Injectable()
export class InvoicesService {
  private readonly invoices = new TenantRecords<Invoice>()
  private readonly mode: SampleMode

  constructor(@Inject(SAMPLE_MODE) mode: SampleMode) {
    this.mode = mode
    for (const tenant of TENANTS) {
      this.create(tenant, { description: `First invoice of tenant ${tenant}`, amount: 100 })
    }
  }

  list(tenant: Tenant): Invoice[] {
    return this.invoices.list(this.flawedScope(tenant))
  }

  get(tenant: Tenant, id: string): Invoice {
    return this.invoices.get(this.flawedScope(tenant), id)
  }

  summarize(tenant: Tenant, id: string): Pick<Invoice, "id" | "description" | "status"> {
    const { description, status } = this.invoices.get(tenant, id)
    return { id, description, status }
  }

  create(tenant: Tenant, fields: InvoiceFields): Invoice {
    return this.invoices.add(tenant, { ...fields, status: "open" })
  }

  update(tenant: Tenant, id: string, changes: Partial<InvoiceFields>): Invoice {
    return this.invoices.update(this.flawedScope(tenant), id, changes)
  }

  pay(tenant: Tenant, id: string): Invoice {
    return this.invoices.update(tenant, id, { status: "paid" })
  }

  remove(tenant: Tenant, id: string): void {
    this.invoices.remove(this.flawedScope(tenant), id)
  }

  private flawedScope(tenant: Tenant): Scope {
    return this.mode === "vulnerable" ? "all" : tenant
  }
}
