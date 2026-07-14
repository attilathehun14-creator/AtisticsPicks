
/**
 * Email Protection Utilities
 * Prevents email address leakage throughout the application
 */

/**
 * Masks email address for display/logging purposes
 * @param {string} email - Email address to mask
 * @returns {string} Masked email (e.g., "u***@example.com")
 */
export function maskEmail(email) {
  if (!email || typeof email !== 'string') return '[REDACTED]';
  
  // Validate email format
  if (!email.includes('@')) return '[REDACTED]';
  
  const [username, domain] = email.split('@');
  
  if (!username || !domain) return '[REDACTED]';
  
  // Show first character + *** + domain
  const maskedUsername = username.length > 1 
    ? username[0] + '***' 
    : '***';
  
  return `${maskedUsername}@${domain}`;
}

/**
 * Removes email field from API responses and nested objects
 * Masks emails instead of removing them for admin users
 * @param {Object|Array} data - Response data to filter
 * @param {boolean} isAdmin - Whether current user is admin
 * @returns {Object|Array} Filtered data with masked email fields
 */
export function filterEmailFromResponse(data, isAdmin = false) {
  if (!data) return data;

  // Handle arrays
  if (Array.isArray(data)) {
    return data.map(item => filterEmailFromResponse(item, isAdmin));
  }

  // Handle objects
  if (typeof data === 'object') {
    const filtered = { ...data };
    
    // Mask email field for non-admins, keep for admins
    if (filtered.email) {
      if (!isAdmin) {
        filtered.email = maskEmail(filtered.email);
      }
      // else keep email as-is for admins
    }
    
    // Recursively filter nested objects
    Object.keys(filtered).forEach(key => {
      if (filtered[key] && typeof filtered[key] === 'object') {
        filtered[key] = filterEmailFromResponse(filtered[key], isAdmin);
      }
    });
    
    return filtered;
  }

  return data;
}

/**
 * Checks if current user can view email address
 * @param {string} targetUserId - ID of user whose email is being accessed
 * @param {string} currentUserId - ID of current authenticated user
 * @param {boolean} isAdmin - Whether current user has admin privileges
 * @returns {boolean} True if user can view email
 */
export function isEmailVisible(targetUserId, currentUserId, isAdmin = false) {
  // Admins can view all emails
  if (isAdmin) return true;
  
  // Users can only view their own email
  if (targetUserId && currentUserId && targetUserId === currentUserId) {
    return true;
  }
  
  return false;
}

/**
 * Sanitizes profile response before returning to frontend
 * Removes sensitive fields including email, password_hash, etc.
 * @param {Object} profile - Profile object from database
 * @param {string} currentUserId - ID of current authenticated user
 * @param {boolean} isAdmin - Whether current user is admin
 * @returns {Object} Sanitized profile object
 */
export function sanitizeProfileResponse(profile, currentUserId = null, isAdmin = false) {
  if (!profile) return null;

  const sanitized = { ...profile };
  
  // Always remove password-related fields
  delete sanitized.password_hash;
  delete sanitized.password;
  delete sanitized.passwordHash;
  
  // Mask email unless viewing own profile or admin
  if (!isEmailVisible(profile.id, currentUserId, isAdmin)) {
    if (sanitized.email) {
      sanitized.email = maskEmail(sanitized.email);
    }
  }
  
  // Remove other sensitive metadata
  delete sanitized.raw_user_meta_data;
  delete sanitized.encrypted_password;
  
  return sanitized;
}

/**
 * Filters email from user metadata objects
 * @param {Object} metadata - User metadata object
 * @param {boolean} isAdmin - Whether current user is admin
 * @returns {Object} Filtered metadata with masked emails
 */
export function filterMetadata(metadata, isAdmin = false) {
  if (!metadata || typeof metadata !== 'object') return metadata;
  
  const filtered = { ...metadata };
  
  if (filtered.email && !isAdmin) {
    filtered.email = maskEmail(filtered.email);
  }
  
  delete filtered.email_verified;
  delete filtered.email_confirmed_at;
  
  return filtered;
}

/**
 * Logs action with user ID only (never email)
 * @param {string} userId - User ID performing action
 * @param {string} action - Action being performed
 * @param {Object} details - Additional details (will be sanitized)
 */
export function logUserActionSafe(userId, action, details = {}) {
  if (import.meta.env.MODE !== 'development') return;
  const sanitizedDetails = filterEmailFromResponse(details, false);
  
  console.log('[USER_ACTION]', {
    user_id: userId,
    action,
    details: sanitizedDetails,
    timestamp: new Date().toISOString()
  });
}
