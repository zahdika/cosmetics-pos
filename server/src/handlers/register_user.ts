import { db } from '../db';
import { usersTable } from '../db/schema';
import { type RegisterUserInput, type User } from '../schema';
import { eq, or } from 'drizzle-orm';

export async function registerUser(input: RegisterUserInput): Promise<User> {
  try {
    // Check if username or email already exists
    const existingUser = await db.select()
      .from(usersTable)
      .where(or(
        eq(usersTable.username, input.username),
        eq(usersTable.email, input.email)
      ))
      .limit(1)
      .execute();

    if (existingUser.length > 0) {
      const user = existingUser[0];
      if (user.username === input.username) {
        throw new Error('Username already exists');
      }
      if (user.email === input.email) {
        throw new Error('Email already exists');
      }
    }

    // Hash the password using Bun's built-in password hashing
    const hashedPassword = await Bun.password.hash(input.password);

    // Insert the new user
    const result = await db.insert(usersTable)
      .values({
        username: input.username,
        email: input.email,
        password_hash: hashedPassword,
        role: input.role
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('User registration failed:', error);
    throw error;
  }
}