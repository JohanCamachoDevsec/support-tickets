import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppDataSource } from '../config/database.js';
import { env, JWT_EXPIRES_IN } from '../config/env.js';
import { User, UserRole } from '../entities/User.js';
import { BusinessRuleError, UnauthorizedError, NotFoundError } from '../errors/AppError.js';

function signToken(user: Pick<User, 'id' | 'email' | 'role'>): string {
  return jwt.sign({ userId: user.id, email: user.email, role: user.role }, env.JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
}

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
  role?: UserRole;
}

export async function register(body: RegisterInput) {
  const userRepository = AppDataSource.getRepository(User);
  const { email, password, name, role } = body;

  const existingUser = await userRepository.findOneBy({ email });
  if (existingUser) {
    throw new BusinessRuleError('El email ya está registrado', 'EMAIL_ALREADY_EXISTS');
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = userRepository.create({
    email,
    name,
    password: hashedPassword,
    role: role || UserRole.CLIENT,
  });

  await userRepository.save(user);

  const token = signToken(user);

  return { user: { id: user.id, name: user.name, email: user.email, role: user.role }, token };
}

export async function login(email: string, password: string) {
  const userRepository = AppDataSource.getRepository(User);
  // Buscamos al usuario incluyendo el campo password (que tiene select: false)
  const user = await userRepository
    .createQueryBuilder('user')
    .addSelect('user.password')
    .where('user.email = :email', { email })
    .getOne();

  if (!user) {
    throw new UnauthorizedError('Credenciales inválidas');
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new UnauthorizedError('Credenciales inválidas');
  }

  const token = signToken(user);

  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    token,
  };
}

export async function getUserById(userId: number) {
  const userRepository = AppDataSource.getRepository(User);
  const user = await userRepository.findOneBy({ id: userId });
  if (!user) {
    throw new NotFoundError('Usuario');
  }
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}
