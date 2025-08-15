import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { getUsers } from '../handlers/get_users';

describe('getUsers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no users exist', async () => {
    const result = await getUsers();
    
    expect(result).toEqual([]);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should fetch all users from database', async () => {
    // Create test users with simple password hashes
    const hashedPassword1 = '$2a$10$hashedpassword123';
    const hashedPassword2 = '$2a$10$hashedpassword456';
    
    await db.insert(usersTable).values([
      {
        username: 'admin_user',
        email: 'admin@example.com',
        password_hash: hashedPassword1,
        role: 'admin'
      },
      {
        username: 'cashier_user',
        email: 'cashier@example.com',
        password_hash: hashedPassword2,
        role: 'cashier'
      }
    ]).execute();

    const result = await getUsers();

    expect(result).toHaveLength(2);
    expect(result[0].username).toBe('admin_user');
    expect(result[0].email).toBe('admin@example.com');
    expect(result[0].role).toBe('admin');
    expect(result[0].id).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].password_hash).toBe(hashedPassword1);

    expect(result[1].username).toBe('cashier_user');
    expect(result[1].email).toBe('cashier@example.com');
    expect(result[1].role).toBe('cashier');
    expect(result[1].id).toBeDefined();
    expect(result[1].created_at).toBeInstanceOf(Date);
    expect(result[1].password_hash).toBe(hashedPassword2);
  });

  it('should return users in the order they were created', async () => {
    const hashedPassword = '$2a$10$hashedpassword123';
    
    // Create users with slight delay to ensure different timestamps
    await db.insert(usersTable).values({
      username: 'first_user',
      email: 'first@example.com',
      password_hash: hashedPassword,
      role: 'admin'
    }).execute();

    // Small delay to ensure different created_at timestamps
    await new Promise(resolve => setTimeout(resolve, 10));

    await db.insert(usersTable).values({
      username: 'second_user',
      email: 'second@example.com',
      password_hash: hashedPassword,
      role: 'cashier'
    }).execute();

    const result = await getUsers();

    expect(result).toHaveLength(2);
    expect(result[0].username).toBe('first_user');
    expect(result[1].username).toBe('second_user');
    expect(result[0].created_at <= result[1].created_at).toBe(true);
  });

  it('should handle users with different roles correctly', async () => {
    const hashedPassword = '$2a$10$hashedpassword123';
    
    await db.insert(usersTable).values([
      {
        username: 'admin1',
        email: 'admin1@example.com',
        password_hash: hashedPassword,
        role: 'admin'
      },
      {
        username: 'admin2',
        email: 'admin2@example.com',
        password_hash: hashedPassword,
        role: 'admin'
      },
      {
        username: 'cashier1',
        email: 'cashier1@example.com',
        password_hash: hashedPassword,
        role: 'cashier'
      },
      {
        username: 'cashier2',
        email: 'cashier2@example.com',
        password_hash: hashedPassword,
        role: 'cashier'
      }
    ]).execute();

    const result = await getUsers();

    expect(result).toHaveLength(4);
    
    const adminUsers = result.filter(user => user.role === 'admin');
    const cashierUsers = result.filter(user => user.role === 'cashier');
    
    expect(adminUsers).toHaveLength(2);
    expect(cashierUsers).toHaveLength(2);
    
    adminUsers.forEach(user => {
      expect(user.role).toBe('admin');
      expect(user.username.startsWith('admin')).toBe(true);
    });
    
    cashierUsers.forEach(user => {
      expect(user.role).toBe('cashier');
      expect(user.username.startsWith('cashier')).toBe(true);
    });
  });

  it('should return all required user fields', async () => {
    const hashedPassword = '$2a$10$hashedtestpassword';
    
    await db.insert(usersTable).values({
      username: 'test_user',
      email: 'test@example.com',
      password_hash: hashedPassword,
      role: 'admin'
    }).execute();

    const result = await getUsers();

    expect(result).toHaveLength(1);
    const user = result[0];

    // Verify all required fields are present
    expect(typeof user.id).toBe('number');
    expect(typeof user.username).toBe('string');
    expect(typeof user.email).toBe('string');
    expect(typeof user.password_hash).toBe('string');
    expect(typeof user.role).toBe('string');
    expect(user.created_at).toBeInstanceOf(Date);

    // Verify field values
    expect(user.username).toBe('test_user');
    expect(user.email).toBe('test@example.com');
    expect(user.password_hash).toBe(hashedPassword);
    expect(user.role).toBe('admin');
  });
});