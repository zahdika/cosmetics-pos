import { db } from '../db';
import { productsTable } from '../db/schema';
import { type Product } from '../schema';
import { eq, gte, and, isNull, not, SQL } from 'drizzle-orm';
import { z } from 'zod';

// Input schema for filtering products
export const getProductsInputSchema = z.object({
  category: z.string().optional(),
  brand: z.string().optional(),
  min_stock: z.number().int().nonnegative().optional(),
  include_out_of_stock: z.boolean().optional()
});

export type GetProductsInput = z.infer<typeof getProductsInputSchema>;

export const getProducts = async (input?: GetProductsInput): Promise<Product[]> => {
  try {
    // Apply defaults manually
    const filters = {
      category: input?.category,
      brand: input?.brand,
      min_stock: input?.min_stock ?? 0,
      include_out_of_stock: input?.include_out_of_stock ?? true
    };
    
    // Build conditions array
    const conditions: SQL<unknown>[] = [];
    
    // Filter by category if provided
    if (filters.category) {
      conditions.push(eq(productsTable.category, filters.category));
    }
    
    // Filter by brand if provided
    if (filters.brand) {
      conditions.push(eq(productsTable.brand, filters.brand));
    }
    
    // Filter by minimum stock if not including out of stock items
    if (!filters.include_out_of_stock) {
      conditions.push(gte(productsTable.stock_quantity, Math.max(1, filters.min_stock)));
    } else if (filters.min_stock > 0) {
      conditions.push(gte(productsTable.stock_quantity, filters.min_stock));
    }
    
    // Build and execute query based on whether we have conditions
    const results = conditions.length > 0
      ? await db.select()
          .from(productsTable)
          .where(conditions.length === 1 ? conditions[0] : and(...conditions))
          .execute()
      : await db.select()
          .from(productsTable)
          .execute();
    
    // Convert numeric fields back to numbers
    return results.map(product => ({
      ...product,
      price: parseFloat(product.price)
    }));
  } catch (error) {
    console.error('Failed to fetch products:', error);
    throw error;
  }
};