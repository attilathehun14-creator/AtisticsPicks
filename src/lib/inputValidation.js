
/**
 * Input validation utilities to prevent XSS and injection attacks
 * These validators provide early rejection of malicious input
 */

/**
 * Validates email address format and checks for malicious patterns
 * @param {string} email - Email address to validate
 * @returns {Object} { isValid: boolean, error: string|null }
 */
export function validateEmail(email) {
  if (!email || typeof email !== 'string') {
    return { isValid: false, error: 'Email is required' };
  }

  const trimmed = email.trim();

  // Check for dangerous patterns
  const dangerousPatterns = [
    /<script/i,
    /<\/script>/i,
    /javascript:/i,
    /on\w+=/i,
    /<iframe/i,
    /<object/i,
    /<embed/i,
    /data:text\/html/i,
    /vbscript:/i
  ];

  for (const pattern of dangerousPatterns) {
    if (pattern.test(trimmed)) {
      return { isValid: false, error: 'Email contains invalid characters' };
    }
  }

  // Standard email validation
  const emailRegex = /^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  
  if (!emailRegex.test(trimmed)) {
    return { isValid: false, error: 'Invalid email format' };
  }

  // Check for suspicious length
  if (trimmed.length > 254) {
    return { isValid: false, error: 'Email is too long' };
  }

  return { isValid: true, error: null };
}

/**
 * Validates username for security and format requirements
 * @param {string} username - Username to validate
 * @returns {Object} { isValid: boolean, error: string|null }
 */
export function validateUsername(username) {
  if (!username || typeof username !== 'string') {
    return { isValid: false, error: 'Username is required' };
  }

  const trimmed = username.trim();

  // Check length
  if (trimmed.length < 2) {
    return { isValid: false, error: 'Username must be at least 2 characters' };
  }

  if (trimmed.length > 50) {
    return { isValid: false, error: 'Username is too long (max 50 characters)' };
  }

  // Check for dangerous patterns
  const dangerousPatterns = [
    /<script/i,
    /<\/script>/i,
    /javascript:/i,
    /on\w+=/i,
    /<iframe/i,
    /<object/i,
    /<embed/i,
    /<img/i,
    /data:text\/html/i,
    /vbscript:/i,
    /&#/i, // HTML entities
    /&lt;/i,
    /&gt;/i
  ];

  for (const pattern of dangerousPatterns) {
    if (pattern.test(trimmed)) {
      return { isValid: false, error: 'Username contains invalid characters' };
    }
  }

  // Allow Unicode letters for real names, along with numbers, spaces, dots,
  // apostrophes, hyphens, and underscores.
  const validCharsRegex = /^[\p{L}\p{N}\s._'-]+$/u;
  if (!validCharsRegex.test(trimmed)) {
    return { isValid: false, error: 'Username can only contain letters, numbers, spaces, dots, hyphens, and underscores' };
  }

  return { isValid: true, error: null };
}

/**
 * Validates general text input for XSS patterns
 * @param {string} text - Text to validate
 * @param {Object} options - Validation options
 * @param {number} options.minLength - Minimum length (default: 1)
 * @param {number} options.maxLength - Maximum length (default: 5000)
 * @param {boolean} options.allowHTML - Whether to allow HTML tags (default: false)
 * @returns {Object} { isValid: boolean, error: string|null }
 */
export function validateText(text, options = {}) {
  const {
    minLength = 1,
    maxLength = 5000,
    allowHTML = false
  } = options;

  if (text === null || text === undefined) {
    return { isValid: false, error: 'Text is required' };
  }

  if (typeof text !== 'string') {
    return { isValid: false, error: 'Invalid text format' };
  }

  const trimmed = text.trim();

  // Check length
  if (trimmed.length < minLength) {
    return { isValid: false, error: `Text must be at least ${minLength} characters` };
  }

  if (trimmed.length > maxLength) {
    return { isValid: false, error: `Text is too long (max ${maxLength} characters)` };
  }

  // If HTML is not allowed, check for HTML/script patterns
  if (!allowHTML) {
    const dangerousPatterns = [
      /<script/i,
      /<\/script>/i,
      /javascript:/i,
      /on\w+\s*=/i,
      /<iframe/i,
      /<object/i,
      /<embed/i,
      /<img[^>]+on\w+/i,
      /data:text\/html/i,
      /vbscript:/i,
      /<svg[^>]*on\w+/i,
      /<style/i,
      /<link/i,
      /<meta/i
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern.test(trimmed)) {
        return { isValid: false, error: 'Text contains invalid or potentially dangerous content' };
      }
    }
  }

  return { isValid: true, error: null };
}

/**
 * Validates password strength and security
 * @param {string} password - Password to validate
 * @returns {Object} { isValid: boolean, error: string|null, strength: string }
 */
export function validatePassword(password) {
  if (!password || typeof password !== 'string') {
    return { isValid: false, error: 'Password is required', strength: 'none' };
  }

  // Minimum length
  if (password.length < 6) {
    return { isValid: false, error: 'Password must be at least 6 characters', strength: 'weak' };
  }

  // Maximum length (prevent DoS attacks)
  if (password.length > 128) {
    return { isValid: false, error: 'Password is too long (max 128 characters)', strength: 'weak' };
  }

  // Check for dangerous patterns (should not contain script tags)
  const dangerousPatterns = [
    /<script/i,
    /<\/script>/i,
    /javascript:/i,
    /<iframe/i
  ];

  for (const pattern of dangerousPatterns) {
    if (pattern.test(password)) {
      return { isValid: false, error: 'Password contains invalid characters', strength: 'weak' };
    }
  }

  // Calculate strength
  let strength = 'weak';
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);

  const criteriaCount = [hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;

  if (password.length >= 12 && criteriaCount >= 3) {
    strength = 'strong';
  } else if (password.length >= 8 && criteriaCount >= 2) {
    strength = 'medium';
  }

  return { isValid: true, error: null, strength };
}

/**
 * Sanitizes input by removing dangerous characters
 * @param {string} input - Input to sanitize
 * @returns {string} Sanitized input
 */
export function sanitizeInput(input) {
  if (!input || typeof input !== 'string') return '';

  return input
    .trim()
    .replace(/<script/gi, '')
    .replace(/<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/data:text\/html/gi, '')
    .replace(/vbscript:/gi, '');
}
