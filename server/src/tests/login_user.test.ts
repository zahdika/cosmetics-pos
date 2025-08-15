import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginUserInput } from '../schema';
import { loginUser } from '../handlers/login_user';

// Test users data
const testUser = {
  username: 'testuser',
  email: 'test@example.com',
  password: 'password123',
  role: 'cashier' as const
};

const adminUser = {
  username: 'admin',
  email: 'admin@example.com',
  password: 'adminpass456',
  role: 'admin' as const
};

describe('loginUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should login user with valid credentials', async () => {
    // Create test user with hashed password
    const hashedPassword = await Bun.password.hash(testUser.password);
    await db.insert(usersTable)
      .values({
        username: testUser.username,
        email: testUser.email,
        password_hash: hashedPassword,
        role: testUser.role
      })
      .execute();

    const loginInput: LoginUserInput = {
      username: testUser.username,
      password: testUser.password
    };

    const result = await loginUser(loginInput);

    expect(result).not.toBeNull();
    expect(result!.username).toEqual(testUser.username);
    expect(result!.email).toEqual(testUser.email);
    expect(result!.role).toEqual(testUser.role);
    expect(result!.id).toBeDefined();
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.password_hash).toEqual(hashedPassword);
  });

  it('should login admin user with valid credentials', async () => {
    // Create admin user with hashed password
    const hashedPassword = await Bun.password.hash(adminUser.password);
    await db.insert(usersTable)
      .values({
        username: adminUser.username,
        email: adminUser.email,
        password_hash: hashedPassword,
        role: adminUser.role
      })
      .execute();

    const loginInput: LoginUserInput = {
      username: adminUser.username,
      password: adminUser.password
    };

    const result = await loginUser(loginInput);

    expect(result).not.toBeNull();
    expect(result!.username).toEqual(adminUser.username);
    expect(result!.role).toEqual('admin');
  });

  it('should return null for non-existent user', async () => {
    const loginInput: LoginUserInput = {
      username: 'nonexistent',
      password: 'anypassword'
    };

    const result = await loginUser(loginInput);

    expect(result).toBeNull();
  });

  it('should return null for incorrect password', async () => {
    // Create test user with hashed password
    const hashedPassword = await Bun.password.hash(testUser.password);
    await db.insert(usersTable)
      .values({
        username: testUser.username,
        email: testUser.email,
        password_hash: hashedPassword,
        role: testUser.role
      })
      .execute();

    const loginInput: LoginUserInput = {
      username: testUser.username,
      password: 'wrongpassword'
    };

    const result = await loginUser(loginInput);

    expect(result).toBeNull();
  });

  it('should handle case-sensitive username', async () => {
    // Create test user with hashed password
    const hashedPassword = await Bun.password.hash(testUser.password);
    await db.insert(usersTable)
      .values({
        username: testUser.username,
        email: testUser.email,
        password_hash: hashedPassword,
        role: testUser.role
      })
      .execute();

    const loginInput: LoginUserInput = {
      username: 'TESTUSER', // Different case
      password: testUser.password
    };

    const result = await loginUser(loginInput);

    expect(result).toBeNull(); // Should not find user due to case sensitivity
  });

  it('should handle empty password correctly', async () => {
    // Create test user with hashed password
    const hashedPassword = await Bun.password.hash(testUser.password);
    await db.insert(usersTable)
      .values({
        username: testUser.username,
        email: testUser.email,
        password_hash: hashedPassword,
        role: testUser.role
      })
      .execute();

    const loginInput: LoginUserInput = {
      username: testUser.username,
      password: ''
    };

    const result = await loginUser(loginInput);

    expect(result).toBeNull();
  });

  it('should verify password hash comparison works correctly', async () => {
    // Create user with specific password
    const originalPassword = 'mySecretPassword123!';
    const hashedPassword = await Bun.password.hash(originalPassword);
    
    await db.insert(usersTable)
      .values({
        username: 'passwordtest',
        email: 'passwordtest@example.com',
        password_hash: hashedPassword,
        role: 'cashier'
      })
      .execute();

    // Test correct password
    const correctInput: LoginUserInput = {
      username: 'passwordtest',
      password: originalPassword
    };

    const successResult = await loginUser(correctInput);
    expect(successResult).not.toBeNull();
    expect(successResult!.username).toEqual('passwordtest');

    // Test incorrect password
    const incorrectInput: LoginUserInput = {
      username: 'passwordtest',
      password: 'wrongPassword'
    };

    const failResult = await loginUser(incorrectInput);
    expect(failResult).toBeNull();
  });
});