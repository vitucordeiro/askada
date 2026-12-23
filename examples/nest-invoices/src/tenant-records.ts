import { randomUUID } from "node:crypto"
import { NotFoundException } from "@nestjs/common"
import type { Tenant } from "./auth/users.ts"

export type Scope = Tenant | "all"
export type TenantRecord = { id: string; tenant: Tenant }

export class TenantRecords<T extends TenantRecord> {
  private readonly records = new Map<string, T>()

  list(scope: Scope): T[] {
    return [...this.records.values()].filter((record) => isInScope(record, scope))
  }

  get(scope: Scope, id: string): T {
    const record = this.records.get(id)
    if (record === undefined || !isInScope(record, scope)) {
      throw new NotFoundException()
    }
    return record
  }

  add(tenant: Tenant, fields: Omit<T, keyof TenantRecord>): T {
    const record = { ...fields, id: randomUUID(), tenant } as T
    this.records.set(record.id, record)
    return record
  }

  update(scope: Scope, id: string, changes: Partial<Omit<T, keyof TenantRecord>>): T {
    const record = { ...this.get(scope, id), ...changes }
    this.records.set(id, record)
    return record
  }

  remove(scope: Scope, id: string): void {
    this.records.delete(this.get(scope, id).id)
  }
}

function isInScope(record: TenantRecord, scope: Scope): boolean {
  return scope === "all" || record.tenant === scope
}
