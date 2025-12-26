-- Add additional indexes for performance

-- User indexes
CREATE INDEX IF NOT EXISTS "User_emailVerified_idx" ON "User"("emailVerified");
CREATE INDEX IF NOT EXISTS "User_lastLoginAt_idx" ON "User"("lastLoginAt");
CREATE INDEX IF NOT EXISTS "User_isActive_idx" ON "User"("isActive");

-- Challenge indexes
CREATE INDEX IF NOT EXISTS "Challenge_difficulty_category_idx" ON "Challenge"("difficulty", "category");
CREATE INDEX IF NOT EXISTS "Challenge_startDate_endDate_idx" ON "Challenge"("startDate", "endDate");
CREATE INDEX IF NOT EXISTS "Challenge_isPublished_startDate_idx" ON "Challenge"("isPublished", "startDate");

-- Submission indexes
CREATE INDEX IF NOT EXISTS "Submission_userId_challengeId_idx" ON "Submission"("userId", "challengeId");
CREATE INDEX IF NOT EXISTS "Submission_score_status_idx" ON "Submission"("score", "status");
CREATE INDEX IF NOT EXISTS "Submission_createdAt_status_idx" ON "Submission"("createdAt", "status");

-- Payment indexes
CREATE INDEX IF NOT EXISTS "Payment_type_status_idx" ON "Payment"("type", "status");
CREATE INDEX IF NOT EXISTS "Payment_createdAt_status_idx" ON "Payment"("createdAt", "status");

-- Survey indexes
CREATE INDEX IF NOT EXISTS "Survey_category_rating_idx" ON "Survey"("category", "rating");

-- AuditLog indexes
CREATE INDEX IF NOT EXISTS "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");

-- Create function for leaderboard calculation
CREATE OR REPLACE FUNCTION calculate_user_score(user_id UUID)
RETURNS DECIMAL AS $$
DECLARE
    total_score DECIMAL;
BEGIN
    SELECT COALESCE(SUM(score), 0)
    INTO total_score
    FROM "Submission"
    WHERE "userId" = user_id
      AND "score" IS NOT NULL
      AND "isDisqualified" = false;
    
    RETURN total_score;
END;
$$ LANGUAGE plpgsql;

-- Create materialized view for leaderboard (refresh manually)
CREATE MATERIALIZED VIEW IF NOT EXISTS "Leaderboard" AS
SELECT 
    u.id,
    u."animalAlias",
    u."image",
    COUNT(DISTINCT s."challengeId") as "challengesParticipated",
    COUNT(s.id) as "totalSubmissions",
    COALESCE(SUM(s.score), 0) as "totalScore",
    MAX(s.score) as "bestScore",
    COUNT(CASE WHEN s.score >= 90 THEN 1 END) as "excellentSubmissions",
    u."createdAt"
FROM "User" u
LEFT JOIN "Submission" s ON u.id = s."userId" 
    AND s."score" IS NOT NULL 
    AND s."isDisqualified" = false
WHERE u."isBanned" = false
    AND u."isActive" = true
GROUP BY u.id, u."animalAlias", u."image", u."createdAt"
ORDER BY "totalScore" DESC, "excellentSubmissions" DESC, "challengesParticipated" DESC;

CREATE UNIQUE INDEX IF NOT EXISTS "Leaderboard_user_id_idx" ON "Leaderboard"("id");
CREATE INDEX IF NOT EXISTS "Leaderboard_totalScore_idx" ON "Leaderboard"("totalScore" DESC);
CREATE INDEX IF NOT EXISTS "Leaderboard_bestScore_idx" ON "Leaderboard"("bestScore" DESC);

-- Grant permissions
GRANT SELECT ON "Leaderboard" TO postgres;