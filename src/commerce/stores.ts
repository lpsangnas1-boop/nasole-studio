import { CartStore } from './CartStore'
import { WishlistStore } from './WishlistStore'
import { OrderStore } from './OrderStore'
import { BuildsStore } from './BuildsStore'
import { DropsStore } from './DropsStore'

export const cart = new CartStore()
export const wishlist = new WishlistStore()
export const orders = new OrderStore()
export const builds = new BuildsStore()
export const drops = new DropsStore()
