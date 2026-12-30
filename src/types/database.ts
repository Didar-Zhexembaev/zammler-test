// Mirrors supabase/migrations by hand, stricter than `supabase gen types`: check constraints and JSON results
// become unions and objects. Change it together with the migration.
export type UserRole = 'client' | 'dispatcher' | 'courier'
export type OrderStatus = 'new' | 'assigned' | 'in_transit' | 'delivered' | 'failed' | 'returned' | 'cancelled'
export type FailReason = 'no_answer' | 'refused' | 'wrong_address' | 'reschedule' | 'damaged'
export type Slot = '09-12' | '12-15' | '15-18' | '18-21'

export type Profile = {
  id: string
  full_name: string
  phone: string
  role: UserRole
  created_at: string
}
export type Order = {
  id: string
  number: number
  client_id: string
  courier_id: string | null
  status: OrderStatus
  pickup_address: string
  delivery_address: string
  recipient_name: string
  recipient_phone: string
  description: string
  weight_kg: number
  comment: string
  delivery_date: string
  slot: Slot
  created_at: string
}
export type OrderSecret = { order_id: string; track_token: string; code: string; code_tries: number }
export type OrderEvent = {
  id: number
  order_id: string
  status: OrderStatus
  actor_id: string | null
  reason: FailReason | null
  note: string
  created_at: string
}

/** What the public tracking page may see. */
export type TrackedOrder = Pick<
  Order,
  'number' | 'status' | 'recipient_name' | 'delivery_address' | 'delivery_date' | 'slot'
> & {
  code: string | null
  courier_name: string | null
  courier_phone: string | null
  events: Pick<OrderEvent, 'id' | 'status' | 'reason' | 'created_at'>[]
}
export type Report = {
  total: number
  by_status: Partial<Record<OrderStatus, number>>
  first_attempt: number
  reasons: { reason: FailReason; n: number }[]
  couriers: { id: string; full_name: string; delivered: number; failed: number }[]
}

// The browser only reads tables, every write goes through a function.
type ReadOnly<Row> = { Row: Row; Insert: Record<string, never>; Update: Record<string, never>; Relationships: [] }
type Fn<Args, Returns> = { Args: Args; Returns: Returns }

export type Database = {
  public: {
    Tables: {
      profiles: ReadOnly<Profile>
      orders: ReadOnly<Order>
      order_secrets: ReadOnly<OrderSecret>
      order_events: ReadOnly<OrderEvent>
    }
    Views: Record<never, never>
    Functions: {
      create_order: Fn<
        {
          p_pickup_address: string
          p_delivery_address: string
          p_recipient_name: string
          p_recipient_phone: string
          p_description: string
          p_weight_kg: number
          p_comment: string
          p_delivery_date: string
          p_slot: Slot
        },
        string
      >
      assign_courier: Fn<{ p_order: string; p_courier: string; p_delivery_date: string; p_slot: Slot }, undefined>
      pick_up_order: Fn<{ p_order: string }, undefined>
      deliver_order: Fn<{ p_order: string; p_code: string }, boolean>
      fail_order: Fn<{ p_order: string; p_reason: FailReason; p_note?: string }, undefined>
      return_order: Fn<{ p_order: string }, undefined>
      cancel_order: Fn<{ p_order: string }, undefined>
      set_role: Fn<{ p_user: string; p_role: UserRole }, undefined>
      track_order: Fn<{ p_token: string }, TrackedOrder | null>
      report: Fn<{ p_from: string; p_to: string }, Report>
    }
    Enums: { user_role: UserRole; order_status: OrderStatus }
    CompositeTypes: Record<never, never>
  }
}
