import { AppDataSource } from '../config/database.js';
import { User, UserRole } from '../entities/User.js';

export const getAgents = async (): Promise<User[]> => {
  const userRepository = AppDataSource.getRepository(User);
  return await userRepository.find({
    where: { role: UserRole.AGENT },
    select: ['id', 'name', 'email', 'role', 'createdAt'],
  });
};

export const getAllUsers = async (): Promise<User[]> => {
  const userRepository = AppDataSource.getRepository(User);
  return await userRepository.find({
    select: ['id', 'name', 'email', 'role', 'createdAt'],
    order: { createdAt: 'DESC' },
  });
};
