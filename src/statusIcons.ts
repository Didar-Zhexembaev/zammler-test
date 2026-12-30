import type { Component } from 'vue'
import { Ban, ClipboardList, PackageCheck, PackageX, Truck, Undo2, UserCheck } from '@lucide/vue'
import type { OrderStatus } from './types/database.ts'

export const statusIcons: Record<OrderStatus, Component> = {
  new: ClipboardList,
  assigned: UserCheck,
  in_transit: Truck,
  delivered: PackageCheck,
  failed: PackageX,
  returned: Undo2,
  cancelled: Ban,
}
