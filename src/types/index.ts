export * from './user-types';
export * from './challenge-types';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface Stats {
  totalUsers: number;
  activeUsers: number;
  hiredUsers: number;
  totalChallenges: number;
  activeChallenges: number;
  totalSubmissions: number;
  successfulSubmissions: number;
  totalPrizeMoney: number;
  totalPayments: number;
  averageRating: number;
}

export interface LeaderboardEntry {
  animalAlias: string;
  image: string | null;
  challengesParticipated: number;
  totalSubmissions: number;
  totalScore: number;
  bestScore: number;
  excellentSubmissions: number;
  hiredAt: Date | null;
}

export interface AuditLog {
  id: string;
  action: string;
  tableName?: string;
  recordId?: string;
  oldData?: any;
  newData?: any;
  userId?: string;
  user?: {
    animalAlias: string;
  };
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}