export interface Challenge {
  id: string;
  title: string;
  description: string;
  problemStatement: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  category: string;
  
  // Prize information
  prizeAmount: number;
  prizeCurrency: string;
  maxParticipants?: number;
  isPrizeDistributed: boolean;
  
  // Dates
  startDate: Date;
  endDate: Date;
  publishedAt?: Date;
  isPublished: boolean;
  
  // Grading configuration
  gradingType: 'automatic' | 'manual' | 'hybrid';
  testCases?: any;
  solutionTemplate?: string;
  languages: string[];
  timeLimit: number;
  memoryLimit: number;
  
  // Metadata
  slug: string;
  tags: string[];
  views: number;
  likes: number;
  
  // Timestamps
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  
  // Relationships
  submissions?: Submission[];
  
  // Computed fields
  _count?: {
    submissions: number;
  };
}

export interface CreateChallengeInput {
  title: string;
  description: string;
  problemStatement: string;
  difficulty: string;
  category: string;
  prizeAmount: number;
  startDate: Date;
  endDate: Date;
  slug: string;
  tags: string[];
  languages: string[];
  testCases: any;
  solutionTemplate?: string;
  timeLimit?: number;
  memoryLimit?: number;
}

export interface UpdateChallengeInput {
  title?: string;
  description?: string;
  problemStatement?: string;
  difficulty?: string;
  category?: string;
  prizeAmount?: number;
  startDate?: Date;
  endDate?: Date;
  slug?: string;
  tags?: string[];
  languages?: string[];
  testCases?: any;
  solutionTemplate?: string;
  timeLimit?: number;
  memoryLimit?: number;
  isPublished?: boolean;
}

export interface TestCase {
  input: any;
  expected: any;
  description?: string;
  hidden?: boolean;
  timeout?: number;
}

export interface GradingConfig {
  language: string;
  testCases: TestCase[];
  timeLimit: number;
  memoryLimit: number;
  scoringMethod: 'binary' | 'weighted' | 'custom';
  weights?: Record<string, number>;
}

export interface ChallengeStats {
  totalSubmissions: number;
  successfulSubmissions: number;
  averageScore: number;
  uniqueParticipants: number;
  prizeDistributed: boolean;
  topSubmission?: Submission;
}