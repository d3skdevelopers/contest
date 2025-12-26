export interface User {
  id: string;
  githubId?: string;
  email?: string;
  emailVerified?: Date;
  name?: string;
  image?: string;
  animalAlias: string;
  bio?: string;
  location?: string;
  website?: string;
  twitter?: string;
  linkedin?: string;
  
  // Admin flags
  isAdmin: boolean;
  adminLevel?: number;
  permissions?: any;
  
  // Status
  isActive: boolean;
  isBanned: boolean;
  bannedReason?: string;
  hiredAt?: Date;
  hiredBy?: string;
  
  // Consent
  acceptedTermsAt?: Date;
  acceptedPrivacyAt?: Date;
  marketingOptIn: boolean;
  
  // Timestamps
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
  
  // Relationships (optional)
  submissions?: Submission[];
  payments?: Payment[];
  surveys?: Survey[];
}

export interface SessionUser {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  animalAlias: string;
  isAdmin: boolean;
}

export interface CreateUserInput {
  githubId: string;
  email: string;
  name: string;
  image: string;
  animalAlias: string;
}

export interface UpdateUserInput {
  name?: string;
  bio?: string;
  location?: string;
  website?: string;
  twitter?: string;
  linkedin?: string;
  marketingOptIn?: boolean;
}

export interface UserStats {
  totalSubmissions: number;
  successfulSubmissions: number;
  totalScore: number;
  averageScore: number;
  bestScore: number;
  challengesParticipated: number;
  prizesWon: number;
  totalPrizeMoney: number;
}

export interface Payment {
  id: string;
  amount: number;
  currency: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'refunded';
  type: string;
  stripePaymentId?: string;
  stripeCustomerId?: string;
  stripeInvoiceId?: string;
  receiptUrl?: string;
  taxAmount?: number;
  taxId?: string;
  isTaxReported: boolean;
  userId: string;
  challengeId?: string;
  createdAt: Date;
  updatedAt: Date;
  paidAt?: Date;
}

export interface Survey {
  id: string;
  rating: number;
  feedback?: string;
  category: string;
  userId: string;
  challengeId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Submission {
  id: string;
  code: string;
  language: string;
  files?: any[];
  score?: number;
  status: 'pending' | 'running' | 'success' | 'failed' | 'error';
  executionTime?: number;
  memoryUsage?: number;
  testResults?: any;
  errorMessage?: string;
  logs?: string;
  gradedAt?: Date;
  gradedBy?: string;
  isDisqualified: boolean;
  disqualifyReason?: string;
  userId: string;
  challengeId: string;
  createdAt: Date;
  updatedAt: Date;
  
  // Relationships
  user?: User;
  challenge?: Challenge;
}