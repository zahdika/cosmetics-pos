import { z } from 'zod';

// User role enum
export const userRoleSchema = z.enum(['admin', 'cashier']);
export type UserRole = z.infer<typeof userRoleSchema>;

// Payment method enum
export const paymentMethodSchema = z.enum(['cash', 'card']);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

// Transaction status enum
export const transactionStatusSchema = z.enum(['pending', 'completed', 'cancelled']);
export type TransactionStatus = z.infer<typeof transactionStatusSchema>;

// User schema
export const userSchema = z.object({
  id: z.number(),
  username: z.string(),
  email: z.string().email(),
  password_hash: z.string(),
  role: userRoleSchema,
  created_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Input schema for user registration
export const registerUserInputSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().email(),
  password: z.string().min(6),
  role: userRoleSchema
});

export type RegisterUserInput = z.infer<typeof registerUserInputSchema>;

// Input schema for user login
export const loginUserInputSchema = z.object({
  username: z.string(),
  password: z.string()
});

export type LoginUserInput = z.infer<typeof loginUserInputSchema>;

// Product schema
export const productSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  price: z.number(),
  stock_quantity: z.number().int(),
  category: z.string().nullable(),
  brand: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Product = z.infer<typeof productSchema>;

// Input schema for creating products
export const createProductInputSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().nullable(),
  price: z.number().positive(),
  stock_quantity: z.number().int().nonnegative(),
  category: z.string().nullable(),
  brand: z.string().nullable()
});

export type CreateProductInput = z.infer<typeof createProductInputSchema>;

// Input schema for updating products
export const updateProductInputSchema = z.object({
  id: z.number(),
  name: z.string().min(1).max(255).optional(),
  description: z.string().nullable().optional(),
  price: z.number().positive().optional(),
  stock_quantity: z.number().int().nonnegative().optional(),
  category: z.string().nullable().optional(),
  brand: z.string().nullable().optional()
});

export type UpdateProductInput = z.infer<typeof updateProductInputSchema>;

// Cart item schema
export const cartItemSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  product_id: z.number(),
  quantity: z.number().int().positive(),
  price_at_time: z.number(),
  created_at: z.coerce.date()
});

export type CartItem = z.infer<typeof cartItemSchema>;

// Input schema for adding items to cart
export const addToCartInputSchema = z.object({
  user_id: z.number(),
  product_id: z.number(),
  quantity: z.number().int().positive()
});

export type AddToCartInput = z.infer<typeof addToCartInputSchema>;

// Input schema for updating cart items
export const updateCartItemInputSchema = z.object({
  id: z.number(),
  quantity: z.number().int().positive()
});

export type UpdateCartItemInput = z.infer<typeof updateCartItemInputSchema>;

// Transaction schema
export const transactionSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  cashier_id: z.number(),
  total_amount: z.number(),
  payment_method: paymentMethodSchema,
  status: transactionStatusSchema,
  created_at: z.coerce.date(),
  completed_at: z.coerce.date().nullable()
});

export type Transaction = z.infer<typeof transactionSchema>;

// Transaction item schema
export const transactionItemSchema = z.object({
  id: z.number(),
  transaction_id: z.number(),
  product_id: z.number(),
  quantity: z.number().int().positive(),
  price_at_time: z.number(),
  subtotal: z.number()
});

export type TransactionItem = z.infer<typeof transactionItemSchema>;

// Input schema for processing transactions
export const processTransactionInputSchema = z.object({
  user_id: z.number(),
  cashier_id: z.number(),
  payment_method: paymentMethodSchema,
  cart_items: z.array(z.object({
    product_id: z.number(),
    quantity: z.number().int().positive(),
    price_at_time: z.number()
  })).min(1)
});

export type ProcessTransactionInput = z.infer<typeof processTransactionInputSchema>;

// Cart with product details schema (for responses)
export const cartWithProductSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  product_id: z.number(),
  quantity: z.number().int().positive(),
  price_at_time: z.number(),
  created_at: z.coerce.date(),
  product: productSchema
});

export type CartWithProduct = z.infer<typeof cartWithProductSchema>;

// Transaction with items schema (for responses)
export const transactionWithItemsSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  cashier_id: z.number(),
  total_amount: z.number(),
  payment_method: paymentMethodSchema,
  status: transactionStatusSchema,
  created_at: z.coerce.date(),
  completed_at: z.coerce.date().nullable(),
  items: z.array(z.object({
    id: z.number(),
    product_id: z.number(),
    quantity: z.number().int().positive(),
    price_at_time: z.number(),
    subtotal: z.number(),
    product: productSchema
  }))
});

export type TransactionWithItems = z.infer<typeof transactionWithItemsSchema>;