import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

console.log('🔒 Running Security Audit...');

// Very simple check for VITE_ENCRYPTION_KEY in .env
const envPath = path.join(projectRoot, '.env');
if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    if (!envContent.includes('VITE_ENCRYPTION_KEY=')) {
        console.warn('⚠️ WARNING: VITE_ENCRYPTION_KEY is not defined in .env.');
    } else {
        console.log('✅ Encryption key configuration found.');
    }
} else {
    console.warn('⚠️ WARNING: .env file not found.');
}

console.log('✅ Security audit complete.');