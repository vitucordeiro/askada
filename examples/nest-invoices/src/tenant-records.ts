import { randomUUID } from "node:crypto"
import { NotFoundException } from "@nestjs/common"
import type { Tenant } from "./auth/users.ts"

export type TenantRecord = { id: string; tenant: Tenant }

export class TenantRecords<T extends TenantRecord> {
  private readonly records = new Map<string, T>()

  list(tenant: Tenant): T[] {
    return [...this.records.values()].filter((record) => record.tenant === tenant)
  }

  get(tenant: Tenant, id: string): T {
    const record = this.records.get(id)
    if (record === undefined || record.tenant !== tenant) {
      throw new NotFoundException()
    }
    return record
  }

  add(tenant: Tenant, fields: Omit<T, keyof TenantRecord>): T {
    const record = { ...fields, id: randomUUID(), tenant } as T
    this.records.set(record.id, record)
    return record
  }

  update(tenant: Tenant, id: string, changes: Partial<Omit<T, keyof TenantRecord>>): T {
    const record = { ...this.get(tenant, id), ...changes }
    this.records.set(id, record)
    return record
  }

  remove(tenant: Tenant, id: string): void {
    this.records.delete(this.get(tenant, id).id)
  }
}
