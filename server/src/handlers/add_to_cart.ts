import { db } from '../db';
import { cartItemsTable, productsTable, usersTable } from '../db/schema';
import { type AddToCartInput, type CartItem } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function addToCart(input: AddToCartInput): Promise<CartItem> {
  try {
    // First, verify that the user exists
    const userExists = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (userExists.length === 0) {
      throw new Error(`User with id ${input.user_id} not found`);
    }

    // Next, verify that the product exists and get its current price
    const product = await db.select()
      .from(productsTable)
      .where(eq(productsTable.id, input.product_id))
      .execute();

    if (product.length === 0) {
      throw new Error(`Product with id ${input.product_id} not found`);
    }

    // Check if product has sufficient stock
    if (product[0].stock_quantity < input.quantity) {
      throw new Error(`Insufficient stock. Available: ${product[0].stock_quantity}, Requested: ${input.quantity}`);
    }

    const currentPrice = parseFloat(product[0].price);

    // Check if the item already exists in the user's cart
    const existingCartItem = await db.select()
      .from(cartItemsTable)
      .where(
        and(
          eq(cartItemsTable.user_id, input.user_id),
          eq(cartItemsTable.product_id, input.product_id)
        )
      )
      .execute();

    if (existingCartItem.length > 0) {
      // Update existing cart item by adding the new quantity
      const newQuantity = existingCartItem[0].quantity + input.quantity;
      
      // Check if total quantity would exceed available stock
      if (newQuantity > product[0].stock_quantity) {
        throw new Error(`Insufficient stock. Available: ${product[0].stock_quantity}, Requested total: ${newQuantity}`);
      }

      const updatedCartItem = await db.update(cartItemsTable)
        .set({
          quantity: newQuantity,
          price_at_time: currentPrice.toString() // Update price to current price
        })
        .where(eq(cartItemsTable.id, existingCartItem[0].id))
        .returning()
        .execute();

      return {
        ...updatedCartItem[0],
        price_at_time: parseFloat(updatedCartItem[0].price_at_time)
      };
    } else {
      // Create new cart item
      const result = await db.insert(cartItemsTable)
        .values({
          user_id: input.user_id,
          product_id: input.product_id,
          quantity: input.quantity,
          price_at_time: currentPrice.toString()
        })
        .returning()
        .execute();

      return {
        ...result[0],
        price_at_time: parseFloat(result[0].price_at_time)
      };
    }
  } catch (error) {
    console.error('Add to cart failed:', error);
    throw error;
  }
}