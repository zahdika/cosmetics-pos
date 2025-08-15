import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type RegisterUserInput } from '../schema';
import { registerUser } from '../handlers/register_user';
import { eq, or } from 'drizzle-orm';

// Test input for admin user
const testAdminInput: RegisterUserInput = {
  username: 'testadmin',
  email: 'admin@test.com',
  password: 'securePassword123',
  role: 'admin'
};

// Test input for cashier user
const testCashierInput: RegisterUserInput = {
  username: 'testcashier',
  email: 'cashier@test.com',
  password: 'anotherSecurePass456',
  role: 'cashier'
};

describe('registerUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should register a new admin user', async () => {
    const result = await registerUser(testAdminInput);

    // Basic field validation
    expect(result.username).toEqual('testadmin');
    expect(result.email).toEqual('admin@test.com');
    expect(result.role).toEqual('admin');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    
    // Password should be hashed, not plain text
    expect(result.password_hash).not.toEqual('securePassword123');
    expect(result.password_hash).toBeDefined();
    expect(result.password_hash.length).toBeGreaterThan(0);
  });

  it('should register a new cashier user', async () => {
    const result = await registerUser(testCashierInput);

    expect(result.username).toEqual('testcashier');
    expect(result.email).toEqual('cashier@test.com');
    expect(result.role).toEqual('cashier');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.password_hash).not.toEqual('anotherSecurePass456');
  });

  it('should save user to database with hashed password', async () => {
    const result = await registerUser(testAdminInput);

    // Query the database to verify user was saved
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.id))
      .execute();

    expect(users).toHaveLength(1);
    expect(users[0].username).toEqual('testadmin');
    expect(users[0].email).toEqual('admin@test.com');
    expect(users[0].role).toEqual('admin');
    expect(users[0].created_at).toBeInstanceOf(Date);
    
    // Verify password is properly hashed
    expect(users[0].password_hash).not.toEqual('securePassword123');
    expect(users[0].password_hash).toBeDefined();
    
    // Verify password can be verified using Bun's password verification
    const isValidPassword = await Bun.password.verify('securePassword123', users[0].password_hash);
    expect(isValidPassword).toBe(true);
  });

  it('should throw error when username already exists', async () => {
    // Register first user
    await registerUser(testAdminInput);

    // Try to register another user with same username but different email
    const duplicateUsernameInput: RegisterUserInput = {
      username: 'testadmin', // Same username
      email: 'different@email.com', // Different email
      password: 'differentPassword',
      role: 'cashier'
    };

    await expect(registerUser(duplicateUsernameInput)).rejects.toThrow(/username already exists/i);
  });

  it('should throw error when email already exists', async () => {
    // Register first user
    await registerUser(testCashierInput);

    // Try to register another user with same email but different username
    const duplicateEmailInput: RegisterUserInput = {
      username: 'differentuser', // Different username
      email: 'cashier@test.com', // Same email
      password: 'differentPassword',
      role: 'admin'
    };

    await expect(registerUser(duplicateEmailInput)).rejects.toThrow(/email already exists/i);
  });

  it('should allow multiple users with unique credentials', async () => {
    // Register admin user
    const adminResult = await registerUser(testAdminInput);
    
    // Register cashier user
    const cashierResult = await registerUser(testCashierInput);

    // Both should be successfully registered
    expect(adminResult.id).not.toEqual(cashierResult.id);
    expect(adminResult.username).toEqual('testadmin');
    expect(cashierResult.username).toEqual('testcashier');
    
    // Verify both users exist in database
    const allUsers = await db.select()
      .from(usersTable)
      .where(or(
        eq(usersTable.id, adminResult.id),
        eq(usersTable.id, cashierResult.id)
      ))
      .execute();

    expect(allUsers).toHaveLength(2);
    
    // Verify role assignment
    const adminUser = allUsers.find(u => u.role === 'admin');
    const cashierUser = allUsers.find(u => u.role === 'cashier');
    
    expect(adminUser).toBeDefined();
    expect(cashierUser).toBeDefined();
    expect(adminUser!.username).toEqual('testadmin');
    expect(cashierUser!.username).toEqual('testcashier');
  });

  it('should hash different passwords differently', async () => {
    const user1Input: RegisterUserInput = {
      username: 'user1',
      email: 'user1@test.com',
      password: 'password1',
      role: 'admin'
    };

    const user2Input: RegisterUserInput = {
      username: 'user2',
      email: 'user2@test.com',
      password: 'password2',
      role: 'cashier'
    };

    const result1 = await registerUser(user1Input);
    const result2 = await registerUser(user2Input);

    // Different passwords should result in different hashes
    expect(result1.password_hash).not.toEqual(result2.password_hash);
    
    // Each password should verify correctly against its own hash
    const isValid1 = await Bun.password.verify('password1', result1.password_hash);
    const isValid2 = await Bun.password.verify('password2', result2.password_hash);
    
    expect(isValid1).toBe(true);
    expect(isValid2).toBe(true);
    
    // Wrong password should not verify
    const isInvalid = await Bun.password.verify('password1', result2.password_hash);
    expect(isInvalid).toBe(false);
  });
});