-- Allow servers whose password is NOT remembered (supplied per-session instead).
ALTER TABLE "Server" ALTER COLUMN "encryptedPassword" DROP NOT NULL;

-- Track whether the password is persisted (true) or asked for each session (false).
ALTER TABLE "Server" ADD COLUMN "rememberPassword" BOOLEAN NOT NULL DEFAULT true;
