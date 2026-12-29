import { BedDouble, Bike, Coffee, type LucideIcon, Package, ShoppingBag, Ticket, UtensilsCrossed } from 'lucide-react'
import type { Category } from '@/core/model'

export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  food: UtensilsCrossed,
  drinks: Coffee,
  transport: Bike,
  stay: BedDouble,
  tickets: Ticket,
  shopping: ShoppingBag,
  other: Package,
}
